import { NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getPublishedProductBySku } from '@/lib/store-catalog';
import { currentFreightExGst } from '@/lib/freight';
import { checkoutAddress, checkoutErrors, cleanCartLines, cleanCheckoutForm } from '@/lib/checkout-validation';

const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  // Same rules as the checkout page (src/lib/checkout-validation.ts) — this is the real gate.
  const form = cleanCheckoutForm(body);
  const errors = checkoutErrors(form);
  const firstError = Object.values(errors)[0];
  if (firstError) return NextResponse.json({ error: firstError, fields: errors }, { status: 400 });
  const { customerName, customerEmail, customerPhone } = form;
  const deliveryAddress = checkoutAddress(form);

  const cart = cleanCartLines(body.lines);
  if ('error' in cart) return NextResponse.json({ error: cart.error }, { status: 400 });

  // Re-resolve every price server-side — never trust client-submitted amounts.
  const lineItems: { price_data: any; quantity: number }[] = [];
  const resolvedLines: { sku: string; itemName: string; manufacturerCode?: string; supplierItemCode?: string; quantity: number; unitPrice: number; taxPercent: number }[] = [];

  for (const { sku, quantity } of cart.lines) {
    const product = await getPublishedProductBySku(sku);
    if (!product) {
      return NextResponse.json({ error: `"${sku}" is no longer available in the store.` }, { status: 400 });
    }

    // Price in Stripe is in cents (integer). Include GST (10%) in the unit amount.
    const unitPriceExGst = product.sellingPrice;
    const unitPriceIncGst = Math.round(unitPriceExGst * 1.1 * 100); // cents

    lineItems.push({
      price_data: {
        currency: 'aud',
        product_data: {
          name: product.itemName,
          description: product.storeDescription?.slice(0, 500) || undefined,
          images: (product.storeImages || [])
            .filter((u) => /^https?:\/\/.+/.test(u))
            .slice(0, 1),
          metadata: { sku },
        },
        unit_amount: unitPriceIncGst,
      },
      quantity,
    });

    resolvedLines.push({
      sku,
      itemName: product.itemName,
      quantity,
      unitPrice: unitPriceExGst,
      taxPercent: 10,
    });
  }

  // Flat freight per order (ex GST in settings; Stripe charges inc GST).
  const freight = await currentFreightExGst();
  if (freight.amountExGst > 0) {
    lineItems.push({
      price_data: {
        currency: 'aud',
        product_data: { name: 'Freight', metadata: { sku: 'FREIGHT' } },
        unit_amount: Math.round(freight.amountExGst * 1.1 * 100),
      },
      quantity: 1,
    });
  }

  // Pass customer info as metadata so the webhook can reconstruct the order
  // without a round-trip to our DB (keeps the webhook handler simple + idempotent).
  let session: Awaited<ReturnType<typeof stripe.checkout.sessions.create>>;
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      customer_email: customerEmail,
      metadata: {
        customerName,
        customerPhone,
        deliveryAddress,
        freightExGst: String(freight.amountExGst),
        freightWaived: freight.waived ? 'true' : 'false',
        // Stripe caps each metadata value at 500 chars, so the lines JSON is split across
        // linesJson, linesJson_1, linesJson_2… (the webhook joins them back).
        ...chunkMetadata(
          'linesJson',
          JSON.stringify(
            resolvedLines.map((l) => ({
              sku: l.sku,
              itemName: l.itemName,
              qty: l.quantity,
              unitPrice: l.unitPrice,
              taxPercent: l.taxPercent,
            }))
          )
        ),
      },
      payment_intent_data: {
        metadata: { customerName, customerEmail },
      },
      billing_address_collection: 'auto',
      success_url: `${APP_URL}/products/shop/confirmation?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${APP_URL}/products/shop/checkout`,
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    });
  } catch (err: unknown) {
    console.error('[stripe-session] Stripe error:', err);
    const message = err instanceof Error ? err.message : 'Payment provider error.';
    return NextResponse.json({ error: message }, { status: 502 });
  }

  return NextResponse.json({ url: session.url });
}

function chunkMetadata(key: string, value: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i * 500 < value.length; i++) out[i === 0 ? key : `${key}_${i}`] = value.slice(i * 500, (i + 1) * 500);
  return out;
}
