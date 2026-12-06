// Manual retry: create MYOB PO for a StorefrontOrder stuck at SO_CREATED or PAID.
// For PAID orders the SalesOrder + MYOB SO are created first if missing.

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createMyobPurchaseOrder, createMyobSalesOrder } from '@/lib/myob';
import { nextDocumentNumber } from '@/lib/document-sequences';
import { sendTransactionalEmail, renderEmailShell, emailInfoTable, emailItemsTable } from '@/lib/email';
import { createSalesOrder } from '@/lib/sales-orders';
import { escapeHtml } from '@/lib/mail-helpers';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as any)?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const storefrontOrderId = body?.storefrontOrderId;
  if (!storefrontOrderId || typeof storefrontOrderId !== 'string' || storefrontOrderId.length > 100) {
    return NextResponse.json({ error: 'storefrontOrderId required' }, { status: 400 });
  }

  const sfOrder = await prisma.storefrontOrder.findUnique({
    where: { id: storefrontOrderId },
    include: { items: true },
  });
  if (!sfOrder) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

  if (sfOrder.status !== 'SO_CREATED' && sfOrder.status !== 'PAID') {
    return NextResponse.json(
      { error: `Order must be SO_CREATED or PAID to create PO (current: ${sfOrder.status})` },
      { status: 422 }
    );
  }

  // For PAID orders: create SalesOrder + MYOB SO first if they don't exist
  if (sfOrder.status === 'PAID' && !sfOrder.salesOrderId) {
    try {
      const soLines = sfOrder.items.map((l, i) => ({
        id: `sol_retry_${sfOrder.id}_${i}`,
        itemCode: l.itemCode,
        itemName: l.itemName,
        quantity: l.quantity,
        sellingPrice: Number(l.unitPrice),
        taxPercent: Number(l.taxPercent ?? 10),
        lineTotal: Number(l.lineTotal),
      }));
      const subtotal = soLines.reduce((s, l) => s + l.quantity * l.sellingPrice, 0);
      const taxTotal = soLines.reduce((s, l) => s + l.quantity * l.sellingPrice * (l.taxPercent / 100), 0);
      const so = await createSalesOrder({
        customerName: sfOrder.customerName,
        customerEmail: sfOrder.customerEmail,
        deliveryLocation: sfOrder.deliveryAddress || '',
        paymentTerms: 'Prepaid',
        currency: 'AUD',
        lines: soLines,
        subtotal,
        taxTotal,
        totalValue: subtotal + taxTotal,
        source: 'ONLINE_STORE',
        createdBy: 'admin-retry',
        status: 'DRAFT',
        // Reuse the order number the customer already has (from checkout) instead of
        // minting a second, different-looking one for the same order.
        salesOrderNumber: sfOrder.orderNumber,
      });
      const myobSo = await createMyobSalesOrder({
        customerContactId: 'DEMO-CUSTOMER',
        soNumber: so.salesOrderNumber,
        orderDate: new Date().toISOString().split('T')[0],
        deliveryAddress: sfOrder.deliveryAddress || '',
        lines: sfOrder.items.map((l) => ({ itemCode: l.itemCode, description: l.itemName, quantity: l.quantity, unitPrice: Number(l.unitPrice), taxCode: 'GST' })),
        memo: `Retry SO for ${sfOrder.orderNumber}`,
      });
      await prisma.storefrontOrder.update({
        where: { id: storefrontOrderId },
        data: { salesOrderId: so.id, myobSoGuid: myobSo.guid, myobSoNumber: myobSo.soNumber, status: 'SO_CREATED' },
      });
    } catch (err) {
      console.error('[myob/po] SO creation for PAID order failed:', err);
    }
  }

  // Find vendor from first line item
  const firstItem = sfOrder.items[0];
  const itemMaster = firstItem
    ? await prisma.itemMaster.findFirst({
        where: { sku: firstItem.itemCode },
        include: { vendor: true },
      })
    : null;
  const vendor = itemMaster?.vendor;

  // The supplier PO is at OUR cost price, never the customer's selling price.
  const allMasters = await prisma.itemMaster.findMany({ where: { sku: { in: sfOrder.items.map((i) => i.itemCode) } } });
  const costBySku = new Map(allMasters.map((m) => [m.sku, Number(m.costPrice)]));
  const supplierCodeBySku = new Map(allMasters.map((m) => [m.sku, m.supplierItemCode]));
  const costOf = (sku: string, fallback: number) => costBySku.get(sku) ?? fallback;

  const poNumber = sfOrder.myobPoNumber || (await nextDocumentNumber('PO'));

  // A retry after a failed email must not raise a second MYOB PO.
  let myobPoGuid = sfOrder.myobPoGuid;
  if (!myobPoGuid) {
    const myobResult = await createMyobPurchaseOrder({
      supplierContactId: vendor?.myobContactId || 'UNKNOWN',
      poNumber,
      deliveryAddress: sfOrder.deliveryAddress || '',
      currency: 'AUD',
      lines: sfOrder.items.map((item) => ({
        itemCode: item.itemCode,
        description: item.itemName,
        quantity: item.quantity,
        unitPrice: costOf(item.itemCode, Number(item.unitPrice)),
        taxCode: 'GST',
      })),
      memo: `Storefront order ${sfOrder.orderNumber} — ${sfOrder.customerName}`,
    });
    myobPoGuid = myobResult.guid;
    await prisma.storefrontOrder.update({
      where: { id: storefrontOrderId },
      data: { myobPoGuid: myobResult.guid, myobPoNumber: myobResult.poNumber },
    });
  }

  const supplierEmail = vendor?.poEmail || itemMaster?.supplierEmail;
  if (!supplierEmail) {
    return NextResponse.json(
      { error: `PO ${poNumber} is recorded but was not emailed: the supplier has no PO email. Add it in Suppliers, then retry.` },
      { status: 422 }
    );
  }

  const accountsEmail = process.env.MS_INVOICE_MAILBOX || process.env.IMAP_USER || 'accounts@logiqon.com';
  const html = renderEmailShell({
    eyebrow: 'Purchase Order',
    heading: `Purchase Order ${poNumber}`,
    subheading: `Dear ${escapeHtml(vendor?.companyName || 'Supplier')}`,
    bodyHtml: `
      ${sfOrder.deliveryAddress ? emailInfoTable([{ label: 'Deliver To', value: escapeHtml(sfOrder.deliveryAddress) }]) : ''}
      ${emailItemsTable(
        sfOrder.items.map((i) => {
          const supplierCode = supplierCodeBySku.get(i.itemCode);
          const unit = costOf(i.itemCode, Number(i.unitPrice));
          return {
            label: i.itemName,
            sublabel: supplierCode ? `Item code: ${supplierCode}` : 'Item code not configured',
            qty: i.quantity,
            unitPrice: unit,
            lineTotal: i.quantity * unit,
          };
        }),
        'AUD'
      )}
      <p style="margin:0;font-size:13px;color:#64748b">Please send your invoice to <a href="mailto:${accountsEmail}" style="color:#6B0DD6">${accountsEmail}</a> quoting PO number <strong>${poNumber}</strong>.</p>`,
  });
  const sent = await sendTransactionalEmail({
    to: supplierEmail,
    subject: `Purchase Order ${poNumber} — LogiQ-On Tech`,
    html,
    orderId: sfOrder.id,
  }).catch((err) => {
    console.warn('PO retry email failed:', err);
    return { success: false };
  });
  if (!sent.success) {
    return NextResponse.json({ error: `PO ${poNumber} is recorded but the email to ${supplierEmail} failed. Try again shortly.` }, { status: 502 });
  }

  // Only now is the PO actually with the supplier.
  await prisma.storefrontOrder.update({
    where: { id: storefrontOrderId },
    data: { status: 'PO_SENT', poEmailSentAt: new Date(), poEmailSentTo: supplierEmail },
  });

  return NextResponse.json({ success: true, poNumber, myobPoGuid });
}
