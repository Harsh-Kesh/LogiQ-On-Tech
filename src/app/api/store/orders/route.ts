export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getPublishedProductBySku } from '@/lib/store-catalog';
import { createSalesOrder } from '@/lib/sales-orders';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { logAuditEvent } from '@/lib/audit';
import { loadCustomerMasterData, createCustomerMasterRecord } from '@/lib/customer-master';
import { auPhoneError, cleanText, emailError, intError, textError } from '@/lib/validation';

const PAYMENT_TERMS = ['Net 7', 'Net 14', 'Net 30', 'Net 45', 'Net 60', 'Prepaid', 'CIA (Cash in Advance)', 'COD'];
const MAX_LINES = 100;
const MAX_QTY = 9999; // matches the cart page

// Public, unauthenticated storefront checkout (FR-STORE). A guest visitor places an
// order directly — no account, no login. Prices are always re-resolved server-side
// from the published catalogue; a client-submitted price is never trusted.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const customerName = cleanText(body.customerName);
  const customerEmail = cleanText(body.customerEmail);
  const customerPhone = cleanText(body.customerPhone) || undefined;
  const deliveryLocation = cleanText(body.deliveryLocation);
  const paymentTerms = cleanText(body.paymentTerms);

  if (!customerName) return NextResponse.json({ error: 'Your name is required.' }, { status: 400 });
  const fieldError =
    textError(customerName, 'Name', { min: 2, max: 100 }) ||
    emailError(customerEmail) ||
    auPhoneError(customerPhone || '') ||
    (deliveryLocation ? textError(deliveryLocation, 'Delivery address', { min: 5, max: 300 }) : 'A delivery address is required.');
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
  if (!PAYMENT_TERMS.includes(paymentTerms)) {
    return NextResponse.json({ error: 'Please select a valid payment terms option.' }, { status: 400 });
  }
  if (!Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
  }
  if (body.lines.length > MAX_LINES) {
    return NextResponse.json({ error: `An order can have at most ${MAX_LINES} lines.` }, { status: 400 });
  }

  const lines = [];
  for (let i = 0; i < body.lines.length; i++) {
    const raw = body.lines[i];
    const sku = cleanText(raw?.sku);
    const quantity = Number(raw?.quantity);
    if (!sku || sku.length > 100 || intError(raw?.quantity, 'Quantity', 1, MAX_QTY)) {
      return NextResponse.json({ error: `Each cart line needs a valid item and a quantity between 1 and ${MAX_QTY}.` }, { status: 400 });
    }
    // Always re-resolve from the live published catalogue — this is the only place
    // price, name, and availability are trusted from.
    const product = await getPublishedProductBySku(sku);
    if (!product) {
      return NextResponse.json({ error: `"${sku}" is no longer available in the store. Please remove it from your cart.` }, { status: 400 });
    }
    const taxPercent = 10;
    const subtotal = quantity * product.sellingPrice;
    const lineTotal = Math.round(subtotal * (1 + taxPercent / 100) * 100) / 100;
    lines.push({
      id: `sol_${Date.now()}_${i}`,
      itemCode: product.sku,
      itemName: product.itemName,
      description: product.storeDescription,
      quantity,
      sellingPrice: product.sellingPrice,
      taxPercent,
      lineTotal,
    });
  }

  const subtotal = lines.reduce((s, l) => s + l.quantity * l.sellingPrice, 0);
  const taxTotal = Math.round(lines.reduce((s, l) => s + l.quantity * l.sellingPrice * (l.taxPercent / 100), 0) * 100) / 100;
  const totalValue = Math.round((subtotal + taxTotal) * 100) / 100;

  const rec = await createSalesOrder({
    customerName,
    customerEmail,
    customerPhone,
    deliveryLocation,
    paymentTerms,
    currency: 'AUD',
    lines,
    subtotal,
    taxTotal,
    totalValue,
    source: 'ONLINE_STORE',
    createdBy: customerEmail,
    status: 'DRAFT',
  });

  // FR-STORE — record each purchased item against this customer in Customer Master so
  // the owner has a searchable record of what online-store customers have ordered.
  // Only fills in a record where one doesn't already exist for this customer+item — an
  // existing row may hold a real negotiated rate, and a one-off retail price must never
  // silently overwrite that.
  try {
    const existing = await loadCustomerMasterData();
    const existingKey = (name: string, itemCode: string) => `${name.trim().toLowerCase()}::${itemCode.trim().toLowerCase()}`;
    const existingKeys = new Set(existing.map((r) => existingKey(r.customerName, r.itemCode)));
    for (const line of rec.lines) {
      if (existingKeys.has(existingKey(customerName, line.itemCode))) continue;
      await createCustomerMasterRecord({
        customerName,
        itemCode: line.itemCode,
        itemDescription: line.itemName,
        sellingPrice: line.sellingPrice,
        currency: rec.currency,
        moq: 1,
        paymentTerms,
        incoterms: 'EXW',
        leadTimeDays: 7,
      });
      existingKeys.add(existingKey(customerName, line.itemCode));
    }
  } catch (e) {
    console.warn('Customer Master record creation warning (order still succeeded):', e);
  }

  await logAuditEvent({
    action: 'SALES_ORDER_CREATED_ONLINE_STORE',
    module: 'GOVERNANCE',
    targetId: rec.id,
    payloadJson: {
      salesOrderNumber: rec.salesOrderNumber,
      customerName: rec.customerName,
      customerEmail: rec.customerEmail,
      totalValue: rec.totalValue,
      lineCount: rec.lines.length,
    },
  }).catch(() => {});

  await sendOrderConfirmationEmail(customerEmail, customerName, rec.salesOrderNumber, rec.lines, rec.totalValue, rec.currency).catch(() => {});

  return NextResponse.json({ success: true, salesOrderNumber: rec.salesOrderNumber, totalValue: rec.totalValue, currency: rec.currency });
}
