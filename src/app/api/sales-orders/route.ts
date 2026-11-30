import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadSalesOrders, createSalesOrder } from '@/lib/sales-orders';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission } from '@/lib/api-auth';
import { cleanText, textError, emailError, intError, moneyError, priceError } from '@/lib/validation';

const CURRENCIES = ['AUD', 'USD', 'EUR', 'GBP', 'NZD'];
const INCOTERMS = ['EXW', 'FCA', 'FAS', 'FOB', 'CFR', 'CIF', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP'];
const DAY = 86_400_000;

/** Real calendar date (YYYY-MM-DD or ISO) within [now - pastDays, now + futureDays]. */
function dateError(v: unknown, label: string, pastDays: number, futureDays: number): string | null {
  const s = String(v ?? '').trim();
  const ymd = s.slice(0, 10);
  const day = new Date(`${ymd}T00:00:00Z`);
  const t = new Date(s).getTime();
  if (!/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.test(s) || isNaN(t) || isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== ymd) return `${label} must be a valid date.`;
  if (t < Date.now() - pastDays * DAY) return pastDays <= 1 ? `${label} cannot be in the past.` : `${label} cannot be more than ${pastDays} days ago.`;
  if (t > Date.now() + futureDays * DAY) return futureDays <= 1 ? `${label} cannot be in the future.` : `${label} cannot be more than ${futureDays} days ahead.`;
  return null;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!guardPermission(user, 'SALES_ORDERS', 'READ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  let records = await loadSalesOrders();
  if (status && status !== 'ALL') records = records.filter((r) => r.status === status);
  return NextResponse.json({ salesOrders: records });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'SALES_ORDERS', 'CREATE')) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  if (!Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: 'At least one line item is required.' }, { status: 400 });
  }
  if (body.lines.length > 200) return NextResponse.json({ error: 'A sales order can have at most 200 lines.' }, { status: 400 });

  const customerName = cleanText(body.customerName);
  const customerEmail = cleanText(body.customerEmail);
  const customerPoReference = cleanText(body.customerPoReference);
  const deliveryLocation = cleanText(body.deliveryLocation);
  const paymentTerms = cleanText(body.paymentTerms);
  const incoterms = cleanText(body.incoterms).toUpperCase();
  const currency = (cleanText(body.currency) || 'AUD').toUpperCase();
  const requestedDeliveryDate = cleanText(body.requestedDeliveryDate);
  const internalNotes = String(body.internalNotes ?? '').trim();
  const fieldError =
    textError(customerName, 'Customer name', { max: 200 }) ||
    emailError(customerEmail, { required: false }) ||
    textError(customerPoReference, 'Customer PO / reference', { required: false, max: 60 }) ||
    textError(deliveryLocation, 'Delivery location', { min: 5, max: 300 }) ||
    (requestedDeliveryDate ? dateError(requestedDeliveryDate, 'Requested delivery date', 1, 730) : null) ||
    textError(paymentTerms, 'Payment terms', { max: 50 }) ||
    (incoterms && !INCOTERMS.includes(incoterms) ? 'Select a valid Incoterm.' : null) ||
    (!CURRENCIES.includes(currency) ? 'Select a valid currency.' : null) ||
    textError(internalNotes, 'Internal notes', { required: false, max: 2000 }) ||
    body.lines.map((l: any, i: number) => {
      const n = `Line ${i + 1}`;
      return (!l || typeof l !== 'object' ? `${n} is invalid.` : null) ||
        textError(cleanText(l.itemCode), `${n} item`, { max: 60 }) ||
        textError(cleanText(l.itemName || l.description), `${n} item name`, { required: false, max: 200 }) ||
        intError(l.quantity, `${n} quantity`, 1, 100_000) ||
        priceError(l.sellingPrice, `${n} selling price`, 0, 1_000_000) ||
        (l.taxPercent !== undefined ? moneyError(l.taxPercent, `${n} tax %`, 0, 100) : null);
    }).find(Boolean);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const lines = body.lines.map((l: any, i: number) => {
    const itemCode = cleanText(l.itemCode);
    const itemName = cleanText(l.itemName || l.description || itemCode);
    const description = cleanText(l.description || l.itemName || itemCode);
    const quantity = Number(l.quantity);
    const sellingPrice = Number(l.sellingPrice);
    const taxPercent = l.taxPercent !== undefined ? Number(l.taxPercent) : 10;
    const subtotal = quantity * sellingPrice;
    const lineTotal = Math.round(subtotal * (1 + taxPercent / 100) * 100) / 100;
    return {
      id: `sol_${Date.now()}_${i}`,
      itemCode,
      itemName,
      description,
      quantity,
      sellingPrice,
      taxPercent,
      lineTotal,
    };
  });

  const subtotal = lines.reduce((s: number, l: any) => s + l.quantity * l.sellingPrice, 0);
  const taxTotal = Math.round((lines.reduce((s: number, l: any) => s + l.quantity * l.sellingPrice * (l.taxPercent / 100), 0)) * 100) / 100;
  const totalValue = Math.round((subtotal + taxTotal) * 100) / 100;

  const rec = await createSalesOrder({
    customerName,
    customerEmail: customerEmail || undefined,
    customerPoReference: customerPoReference || undefined,
    deliveryLocation,
    requestedDeliveryDate: requestedDeliveryDate || undefined,
    paymentTerms,
    incoterms: incoterms || undefined,
    currency,
    lines,
    subtotal,
    taxTotal,
    totalValue,
    internalNotes: internalNotes || undefined,
    createdBy: user.email || 'owner@logiqon.com',
    status: 'DRAFT',
  });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'SALES_ORDER_CREATED',
    module: 'GOVERNANCE',
    targetId: rec.id,
    payloadJson: {
      salesOrderNumber: rec.salesOrderNumber,
      customerName: rec.customerName,
      customerPoReference: rec.customerPoReference,
      deliveryLocation: rec.deliveryLocation,
      requestedDeliveryDate: rec.requestedDeliveryDate,
      paymentTerms: rec.paymentTerms,
      totalValue: rec.totalValue,
      lineCount: rec.lines.length,
    },
  }).catch(() => {});

  return NextResponse.json({ success: true, salesOrder: rec });
}
