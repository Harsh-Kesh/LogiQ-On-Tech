import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPurchaseOrders, createPurchaseOrder } from '@/lib/purchase-orders';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission } from '@/lib/api-auth';
import { cleanText, textError, intError, moneyError, priceError } from '@/lib/validation';

const CURRENCIES = ['AUD', 'USD', 'EUR', 'GBP', 'NZD'];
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
  if (!guardPermission(user, 'PURCHASE_ORDERS', 'READ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  let records = await loadPurchaseOrders();
  if (status && status !== 'ALL') records = records.filter((r) => r.status === status);
  // VENDOR role: only see POs addressed to their company
  if (user.role === 'VENDOR' && user.companyName) {
    records = records.filter((r) => r.vendorName === user.companyName);
  }
  return NextResponse.json({ purchaseOrders: records });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'PURCHASE_ORDERS', 'CREATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || !cleanText(body.vendorName) || !Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: 'Vendor and at least one line item are required.' }, { status: 400 });
  }
  if (body.lines.length > 200) return NextResponse.json({ error: 'A purchase order can have at most 200 lines.' }, { status: 400 });

  const vendorName = cleanText(body.vendorName);
  const paymentTerms = cleanText(body.paymentTerms) || 'Net 30';
  const currency = (cleanText(body.currency) || 'AUD').toUpperCase();
  const requestedDeliveryDate = cleanText(body.requestedDeliveryDate);
  const linkedSalesOrderNumber = cleanText(body.linkedSalesOrderNumber);
  const notes = String(body.notes ?? '').trim();
  const hasLeadTime = body.leadTimeDays !== undefined && body.leadTimeDays !== null && body.leadTimeDays !== '';
  const fieldError =
    textError(vendorName, 'Vendor name', { max: 200 }) ||
    (body.vendorId !== undefined && body.vendorId !== null && (typeof body.vendorId !== 'string' || body.vendorId.length > 100) ? 'Invalid vendor id.' : null) ||
    textError(linkedSalesOrderNumber, 'Linked sales order', { required: false, max: 50 }) ||
    (requestedDeliveryDate ? dateError(requestedDeliveryDate, 'Requested delivery date', 1, 730) : null) ||
    textError(paymentTerms, 'Payment terms', { max: 50 }) ||
    (!CURRENCIES.includes(currency) ? 'Select a valid currency.' : null) ||
    (hasLeadTime ? intError(body.leadTimeDays, 'Lead time (days)', 0, 365) : null) ||
    textError(notes, 'Notes', { required: false, max: 2000 }) ||
    body.lines.map((l: any, i: number) => {
      const n = `Line ${i + 1}`;
      return (!l || typeof l !== 'object' ? `${n} is invalid.` : null) ||
        textError(cleanText(l.itemCode), `${n} item`, { max: 60 }) ||
        textError(cleanText(l.itemName), `${n} item name`, { required: false, max: 200 }) ||
        intError(l.quantity, `${n} quantity`, 1, 100_000) ||
        priceError(l.unitCost, `${n} unit cost`, 0, 1_000_000) ||
        (l.taxPercent !== undefined ? moneyError(l.taxPercent, `${n} tax %`, 0, 100) : null);
    }).find(Boolean);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const lines = body.lines.map((l: any, i: number) => {
    const quantity = Number(l.quantity);
    const unitCost = Number(l.unitCost);
    // Default to 10% only when omitted — a GST-free line (0%) must stay 0%.
    const taxPercent = l.taxPercent !== undefined ? Number(l.taxPercent) : 10;
    const subtotal = quantity * unitCost;
    const lineTotal = Math.round(subtotal * (1 + taxPercent / 100) * 100) / 100;
    return {
      id: `pol_${Date.now()}_${i}`,
      itemCode: cleanText(l.itemCode),
      itemName: cleanText(l.itemName),
      quantity,
      unitCost,
      taxPercent,
      lineTotal,
    };
  });

  const subtotal = lines.reduce((s: number, l: any) => s + l.quantity * l.unitCost, 0);
  const taxTotal = Math.round((lines.reduce((s: number, l: any) => s + l.quantity * l.unitCost * (l.taxPercent / 100), 0)) * 100) / 100;
  const totalValue = Math.round((subtotal + taxTotal) * 100) / 100;

  const rec = await createPurchaseOrder({
    vendorName,
    vendorId: body.vendorId,
    linkedSalesOrderNumber: linkedSalesOrderNumber || undefined,
    requestedDeliveryDate: requestedDeliveryDate || undefined,
    paymentTerms,
    currency,
    lines,
    subtotal,
    taxTotal,
    totalValue,
    leadTimeDays: hasLeadTime ? Number(body.leadTimeDays) : undefined,
    notes: notes || undefined,
    createdBy: user.email || 'owner@logiqon.com',
    status: 'DRAFT',
  });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'PURCHASE_ORDER_CREATED',
    module: 'GOVERNANCE',
    targetId: rec.id,
    payloadJson: { poNumber: rec.poNumber, totalValue: rec.totalValue },
  }).catch(() => {});

  return NextResponse.json({ success: true, purchaseOrder: rec });
}
