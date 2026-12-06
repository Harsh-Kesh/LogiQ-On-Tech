import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

import Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { prisma } from '@/lib/prisma';
import { nextDocumentNumber } from '@/lib/document-sequences';
import { createSalesOrder } from '@/lib/sales-orders';
import { sendTransactionalEmail, renderEmailShell, emailInfoTable, emailItemsTable } from '@/lib/email';
import { logAuditEvent } from '@/lib/audit';
import { saveFreightSetting } from '@/lib/freight';
import { createMyobPurchaseOrder, createMyobSalesOrder, createMyobSupplierCard } from '@/lib/myob';
import { escapeHtml } from '@/lib/mail-helpers';

// Stripe requires the raw body for signature verification — Next.js App Router
// provides it via req.arrayBuffer() as long as we do NOT call req.json() first.
export async function POST(req: Request) {
  const rawBody = await req.arrayBuffer();
  const rawBodyBuffer = Buffer.from(rawBody);
  const sig = headers().get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    return NextResponse.json({ error: 'Missing stripe signature or webhook secret.' }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBodyBuffer, sig, webhookSecret);
  } catch (err: any) {
    console.error('Stripe webhook signature verification failed:', err.message);
    return NextResponse.json({ error: `Webhook error: ${err.message}` }, { status: 400 });
  }

  // Delayed payment methods (e.g. BECS direct debit) complete checkout before the money arrives:
  // the order is created on async_payment_succeeded instead, never for an unpaid session.
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
    return NextResponse.json({ received: true });
  }
  const paymentStatus = (event.data.object as Stripe.Checkout.Session).payment_status;
  if (paymentStatus !== 'paid' && paymentStatus !== 'no_payment_required') {
    return NextResponse.json({ received: true, ignored: `payment ${paymentStatus}` });
  }

  try {
    return await handleCheckoutCompleted(event);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[stripe-webhook] Unhandled error:', message, err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleCheckoutCompleted(event: Stripe.Event) {
  const session = event.data.object as Stripe.Checkout.Session;
  const sessionId = session.id;

  // Dev, pre-production and production share one Stripe account, so every environment's
  // webhook receives every checkout. Only handle sessions this environment created.
  const appUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  if (session.success_url && !session.success_url.startsWith(`${appUrl}/`)) {
    return NextResponse.json({ received: true, ignored: 'other environment' });
  }

  // Idempotency guard — if we already processed this session, skip
  const existing = await prisma.storefrontOrder.findUnique({ where: { stripeSessionId: sessionId } });
  if (existing) {
    return NextResponse.json({ received: true, alreadyProcessed: true });
  }

  // Pull metadata we packed into the session at creation time
  const meta = session.metadata || {};
  const customerName = meta.customerName || 'Online Customer';
  const customerEmail = session.customer_email || meta.customerEmail || '';
  const customerPhone = meta.customerPhone || '';
  const deliveryAddress = meta.deliveryAddress || '';

  let resolvedLines: { sku: string; itemName: string; qty: number; unitPrice: number; taxPercent: number }[] = [];
  try {
    // linesJson may be split across linesJson, linesJson_1, … (Stripe 500-char metadata limit).
    let linesJson = meta.linesJson || '[]';
    for (let i = 1; meta[`linesJson_${i}`]; i++) linesJson += meta[`linesJson_${i}`];
    resolvedLines = JSON.parse(linesJson);
  } catch {
    console.error('Stripe webhook: failed to parse linesJson metadata for session', sessionId);
    return NextResponse.json({ error: 'Invalid line metadata.' }, { status: 400 });
  }

  const subtotal = resolvedLines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const goodsTax = resolvedLines.reduce((s, l) => s + l.qty * l.unitPrice * (l.taxPercent / 100), 0);
  // Freight (ex GST) is charged as its own Stripe line; kept out of subtotal, GST on it goes into taxTotal.
  const freight = Number(meta.freightExGst) || 0;
  // Store exactly what Stripe charged (it rounds each unit price inc GST to the cent);
  // GST is whatever sits between that and the ex-GST goods + freight.
  const computedTotal = subtotal + freight + goodsTax + freight * 0.1;
  const totalAmount = typeof session.amount_total === 'number' ? session.amount_total / 100 : Math.round(computedTotal * 100) / 100;
  const taxTotal = Math.round((totalAmount - subtotal - freight) * 10000) / 10000;

  // Generate one number for this order and use it everywhere — as the Sales Order
  // number internally/in MYOB, and as the order number the customer sees. There's no
  // value to the customer or the owner in two different-looking identifiers for the
  // same order, so the storefront no longer mints its own separate "SFO-..." sequence.
  const orderNumber = await nextDocumentNumber('SO');

  // Create StorefrontOrder + its items in a transaction
  const storefrontOrder = await prisma.$transaction(async (tx) => {
    const sfOrder = await tx.storefrontOrder.create({
      data: {
        orderNumber,
        customerName,
        customerEmail,
        deliveryAddress,
        currency: 'AUD',
        subtotal,
        taxTotal,
        totalAmount,
        freight,
        status: 'PAID',
        stripeSessionId: sessionId,
        stripePaymentId: typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent as any)?.id ?? null,
        paidAt: new Date(),
        items: {
          create: resolvedLines.map((l) => ({
            itemCode: l.sku,
            itemName: l.itemName,
            quantity: l.qty,
            unitPrice: l.unitPrice,
            taxPercent: l.taxPercent,
            lineTotal: Math.round(l.qty * l.unitPrice * (1 + l.taxPercent / 100) * 10000) / 10000,
          })),
        },
      },
    });
    return sfOrder;
  });

  // A one-order freight waiver is used up once that order is paid.
  if (meta.freightWaived === 'true') {
    await saveFreightSetting({ waiveNextOrder: false }).catch((err) => console.warn('Stripe webhook: could not reset freight waiver:', err));
  }

  // Create a linked SalesOrder (standard fulfilment pipeline entry)
  let salesOrder: Awaited<ReturnType<typeof createSalesOrder>> | null = null;
  try {
    const soLines = resolvedLines.map((l, i) => ({
      id: `sol_sfo_${storefrontOrder.id}_${i}`,
      itemCode: l.sku,
      itemName: l.itemName,
      quantity: l.qty,
      sellingPrice: l.unitPrice,
      taxPercent: l.taxPercent,
      lineTotal: Math.round(l.qty * l.unitPrice * (1 + l.taxPercent / 100) * 100) / 100,
    }));

    salesOrder = await createSalesOrder({
      customerName,
      customerEmail,
      customerPhone: customerPhone || undefined,
      deliveryLocation: deliveryAddress,
      paymentTerms: 'Prepaid',
      currency: 'AUD',
      lines: soLines,
      subtotal,
      taxTotal: goodsTax,
      totalValue: subtotal + goodsTax,
      source: 'ONLINE_STORE',
      createdBy: customerEmail,
      status: 'DRAFT',
      salesOrderNumber: orderNumber,
    });

    // Link the SO back to the StorefrontOrder and advance status
    await prisma.storefrontOrder.update({
      where: { id: storefrontOrder.id },
      data: {
        salesOrderId: salesOrder.id,
        status: 'SO_CREATED',
      },
    });
  } catch (err) {
    console.error('Stripe webhook: SalesOrder creation failed for storefront order', storefrontOrder.id, err);
    // StorefrontOrder is still created and paid — don't fail the webhook response.
    // An admin can manually link / re-trigger the SO creation.
  }

  // Create MYOB Sales Order (goods paid but not yet shipped — SO stays open until delivery)
  if (salesOrder) {
    try {
      const soResult = await createMyobSalesOrder({
        customerContactId: 'DEMO-CUSTOMER',
        soNumber: salesOrder.salesOrderNumber,
        orderDate: new Date().toISOString().split('T')[0],
        deliveryAddress,
        lines: resolvedLines.map((l) => ({
          itemCode: l.sku,
          description: l.itemName,
          quantity: l.qty,
          unitPrice: l.unitPrice,
          taxCode: 'GST',
        })).concat(freight > 0 ? [{ itemCode: 'FREIGHT', description: 'Freight', quantity: 1, unitPrice: freight, taxCode: 'GST' }] : []),
        memo: `Sales Order ${orderNumber} — ${customerName} — prepaid online`,
      });
      await prisma.storefrontOrder.update({
        where: { id: storefrontOrder.id },
        data: { myobSoGuid: soResult.guid, myobSoNumber: soResult.soNumber },
      }).catch(() => {});
    } catch (err) {
      console.warn('MYOB Sales Order creation failed (non-fatal):', err);
    }
  }

  // Confirmation goes out whether or not the internal SO step worked: the customer has paid.
  {
    const html = renderEmailShell({
      eyebrow: 'Order Confirmation',
      heading: `Thanks for your order, ${escapeHtml(customerName)}`,
      subheading: "We've received your payment and it's now being processed",
      tone: 'success',
      bodyHtml: `
        ${emailInfoTable([
          { label: 'Order #', value: orderNumber, accent: true },
          { label: 'Deliver To', value: escapeHtml(deliveryAddress) },
        ])}
        ${emailItemsTable(
          resolvedLines
            .map((l) => ({ label: l.itemName, qty: l.qty, unitPrice: l.unitPrice * 1.1, lineTotal: l.qty * l.unitPrice * 1.1 }))
            .concat(freight > 0 ? [{ label: 'Freight', qty: 1, unitPrice: freight * 1.1, lineTotal: freight * 1.1 }] : []),
          'AUD',
          { totals: [{ label: 'Total Paid', value: `AUD ${totalAmount.toFixed(2)}`, strong: true }] }
        )}
        <p style="margin:0;font-size:13px;color:#64748b">Questions? Just reply to this email and reference your order number above.</p>`,
    });

    await sendTransactionalEmail({
      to: customerEmail,
      orderId: storefrontOrder.id,
      subject: `Order Confirmed — ${orderNumber}`,
      html,
    }).catch((err) => console.warn('Stripe webhook: confirmation email failed:', err));
  }

  // Phase 3 — Create MYOB Purchase Order + email PO to supplier
  if (salesOrder) {
    try {
      // Find the vendor for this order (all items assumed same vendor via ItemMaster)
      const firstSku = resolvedLines[0]?.sku;
      const itemMaster = firstSku
        ? await prisma.itemMaster.findFirst({
            where: { sku: firstSku },
            include: { vendor: true },
          })
        : null;

      const vendor = itemMaster?.vendor;
      const poNumber = await nextDocumentNumber('PO');

      // Look up all item masters for this order so we can include supplier codes AND
      // supplier cost prices on the PO — a purchase order states what WE pay THEM,
      // never the customer's selling price.
      const allSkus = resolvedLines.map((l) => l.sku);
      const allItemMasters = await prisma.itemMaster.findMany({ where: { sku: { in: allSkus } } });
      const supplierCodeBySku = new Map(allItemMasters.map((im) => [im.sku, im.supplierItemCode]));
      const costPriceBySku = new Map(allItemMasters.map((im) => [im.sku, Number(im.costPrice)]));
      const costOf = (sku: string, fallback: number) => costPriceBySku.get(sku) ?? fallback;

      const poSubtotal = resolvedLines.reduce((s, l) => s + l.qty * costOf(l.sku, l.unitPrice), 0);
      const poTaxTotal = resolvedLines.reduce((s, l) => s + l.qty * costOf(l.sku, l.unitPrice) * (l.taxPercent / 100), 0);
      const poTotal = poSubtotal + poTaxTotal;

      // Resolve (or lazily create) this supplier's MYOB contact card. This card lives in
      // LogiQ-On's own MYOB company file purely so the PO is recorded against a named
      // supplier in our books — it is not a connection to the supplier's own MYOB account.
      let supplierMyobId = vendor?.myobContactId || null;
      if (!supplierMyobId && vendor) {
        try {
          const card = await createMyobSupplierCard({ companyName: vendor.companyName, email: vendor.poEmail || undefined });
          supplierMyobId = card.guid;
          await prisma.vendor.update({ where: { id: vendor.id }, data: { myobContactId: card.guid } });
        } catch (err) {
          console.warn('MYOB supplier card auto-create failed (non-fatal):', err);
        }
      }

      if (supplierMyobId) {
        const myobResult = await createMyobPurchaseOrder({
          supplierContactId: supplierMyobId,
          poNumber,
          deliveryAddress,
          currency: 'AUD',
          lines: resolvedLines.map((l) => ({
            itemCode: l.sku,
            description: l.itemName,
            quantity: l.qty,
            unitPrice: costOf(l.sku, l.unitPrice),
            taxCode: 'GST',
          })),
          memo: `PO for Order ${orderNumber} — ${customerName}`,
        });

        await prisma.storefrontOrder.update({
          where: { id: storefrontOrder.id },
          data: { myobPoGuid: myobResult.guid, myobPoNumber: myobResult.poNumber },
        });
      } else {
        // No vendor linked to this item, or card creation failed — still record an
        // internal PO number so the order can proceed through the pipeline.
        await prisma.storefrontOrder.update({
          where: { id: storefrontOrder.id },
          data: { myobPoNumber: poNumber },
        });
      }

      // Email PO to supplier
      const supplierEmail = vendor?.poEmail || itemMaster?.supplierEmail;
      if (!supplierEmail) {
        // Order stays at SO_CREATED: the owner sees "PO not sent" and uses Retry PO once the email is set.
        console.warn(`[stripe-webhook] No supplier email for PO ${poNumber} (order ${orderNumber}). Set vendor.poEmail or itemMaster.supplierEmail to enable PO emails.`);
      } else {
        const accountsEmail = process.env.MS_INVOICE_MAILBOX || process.env.IMAP_USER || 'accounts@logiqon.com';
        const poHtml = renderEmailShell({
          eyebrow: 'Purchase Order',
          heading: `Purchase Order ${poNumber}`,
          subheading: `Dear ${escapeHtml(vendor?.companyName || 'Supplier')}`,
          bodyHtml: `
            ${emailInfoTable([{ label: 'Deliver To', value: escapeHtml(deliveryAddress) }])}
            ${emailItemsTable(
              resolvedLines.map((l) => {
                const supplierCode = supplierCodeBySku.get(l.sku);
                return {
                  label: l.itemName,
                  sublabel: supplierCode ? `Item code: ${supplierCode}` : 'Item code not configured',
                  qty: l.qty,
                  unitPrice: costOf(l.sku, l.unitPrice),
                  lineTotal: l.qty * costOf(l.sku, l.unitPrice),
                };
              }),
              'AUD',
              {
                totals: [
                  { label: 'Subtotal (ex GST)', value: `AUD ${poSubtotal.toFixed(2)}` },
                  { label: 'GST', value: `AUD ${poTaxTotal.toFixed(2)}` },
                  { label: 'Total (inc GST)', value: `AUD ${poTotal.toFixed(2)}`, strong: true },
                ],
              }
            )}
            <p style="margin:0;font-size:13px;color:#64748b">Please send your invoice to <a href="mailto:${accountsEmail}" style="color:#6B0DD6">${accountsEmail}</a> quoting PO number <strong>${poNumber}</strong>.</p>`,
        });
        const sent = await sendTransactionalEmail({
          to: supplierEmail,
          orderId: storefrontOrder.id,
          subject: `Purchase Order ${poNumber} — LogiQ-On Tech`,
          html: poHtml,
        }).catch((err) => {
          console.warn('PO email failed:', err);
          return { success: false };
        });
        if (sent.success) {
          await prisma.storefrontOrder.update({
            where: { id: storefrontOrder.id },
            data: { status: 'PO_SENT', poEmailSentTo: supplierEmail, poEmailSentAt: new Date() },
          });
        }
      }
    } catch (err) {
      console.error('Phase 3: MYOB PO creation failed for storefront order', storefrontOrder.id, err);
      // Non-fatal — order is still paid, admin can retry from pipeline view
    }
  }

  await logAuditEvent({
    action: 'STOREFRONT_ORDER_PAID',
    module: 'GOVERNANCE',
    targetId: storefrontOrder.id,
    payloadJson: {
      orderNumber,
      customerEmail,
      totalAmount,
      stripeSessionId: sessionId,
      salesOrderNumber: salesOrder?.salesOrderNumber,
    },
  }).catch(() => {});

  return NextResponse.json({ received: true, orderNumber });
}
