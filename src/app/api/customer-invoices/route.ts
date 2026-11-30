import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadCustomerInvoices, createCustomerInvoice, updateCustomerInvoice } from '@/lib/customer-invoices';
import { loadSalesOrders, updateSalesOrder } from '@/lib/sales-orders';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission } from '@/lib/api-auth';
import { canTransition, getAllowedTransitions } from '@/lib/lifecycle';
import { cleanText, textError, emailError, intError, moneyError, priceError } from '@/lib/validation';

const INVOICEABLE_SO_STATUSES = ['DELIVERED', 'INVOICED', 'PARTIALLY_PAID', 'PAID'];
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

/** Comma-separated list of emails (the send route stores recipients this way). */
function emailListError(value: string): string | null {
  const parts = value.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length > 20) return 'At most 20 email addresses.';
  return parts.map((p) => emailError(p)).find(Boolean) || null;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!guardPermission(user, 'CUSTOMER_INVOICING', 'READ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  let records = await loadCustomerInvoices();

  // Automated overdue evaluation
  const now = new Date();
  for (const r of records) {
    if (['SENT', 'VIEWED', 'PARTIALLY_PAID'].includes(r.status)) {
      if (r.dueDate && new Date(r.dueDate) < now && (r.amountPaid || 0) < r.totalValue) {
        r.status = 'OVERDUE';
        await updateCustomerInvoice(r.id, { status: 'OVERDUE' });
      }
    }
  }

  if (status && status !== 'ALL') records = records.filter((r) => r.status === status);
  return NextResponse.json({ customerInvoices: records });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'CUSTOMER_INVOICING', 'CREATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || !cleanText(body.salesOrderNumber) || !cleanText(body.customerName) || !Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: 'Sales order, customer, and lines are required.' }, { status: 400 });
  }
  if (body.lines.length > 200) return NextResponse.json({ error: 'An invoice can have at most 200 lines.' }, { status: 400 });
  for (const k of ['salesOrderNumber', 'dispatchNumber', 'customerName', 'customerEmail', 'billingAddress', 'issueDate', 'dueDate', 'currency']) {
    body[k] = cleanText(body[k]);
  }
  body.currency = (body.currency || 'AUD').toUpperCase();
  const fieldError =
    textError(body.salesOrderNumber, 'Sales order number', { max: 50 }) ||
    textError(body.dispatchNumber, 'Dispatch number', { required: false, max: 50 }) ||
    textError(body.customerName, 'Customer name', { max: 200 }) ||
    emailError(body.customerEmail, { required: false }) ||
    textError(body.billingAddress, 'Billing address', { required: false, max: 300 }) ||
    (body.issueDate ? dateError(body.issueDate, 'Issue date', 365, 1) : null) ||
    (body.dueDate ? dateError(body.dueDate, 'Due date', 1, 365) : null) ||
    (body.issueDate && body.dueDate && new Date(body.dueDate) < new Date(body.issueDate) ? 'Due date cannot be before the issue date.' : null) ||
    (!CURRENCIES.includes(body.currency) ? 'Select a valid currency.' : null) ||
    body.lines.map((l: any, i: number) => {
      const n = `Line ${i + 1}`;
      return (!l || typeof l !== 'object' ? `${n} is invalid.` : null) ||
        textError(cleanText(l.itemCode), `${n} item`, { max: 60 }) ||
        textError(cleanText(l.itemName), `${n} item name`, { required: false, max: 200 }) ||
        intError(l.quantity, `${n} quantity`, 1, 100_000) ||
        priceError(l.unitPrice, `${n} unit price`, 0, 1_000_000) ||
        (l.taxPercent !== undefined ? moneyError(l.taxPercent, `${n} tax %`, 0, 100) : null);
    }).find(Boolean);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const allSOs = await loadSalesOrders();
  const linkedSo = allSOs.find((s) => s.salesOrderNumber === body.salesOrderNumber);
  if (!linkedSo) {
    return NextResponse.json({ error: `Sales order ${body.salesOrderNumber} not found.` }, { status: 404 });
  }
  if (!INVOICEABLE_SO_STATUSES.includes(linkedSo.status)) {
    return NextResponse.json({
      error: `Cannot create invoice — Sales Order is in "${linkedSo.status.replace(/_/g, ' ')}" status. Delivery must be confirmed first.`,
    }, { status: 400 });
  }

  const existingInvoices = (await loadCustomerInvoices()).filter(
    (inv) => inv.salesOrderNumber === body.salesOrderNumber && inv.status !== 'VOID'
  );
  if (existingInvoices.length > 0 && !body.allowSupplementary) {
    return NextResponse.json({
      error: `An invoice (${existingInvoices[0].invoiceNumber}) already exists for ${body.salesOrderNumber}. Void it first or pass allowSupplementary to create an additional invoice.`,
    }, { status: 409 });
  }

  const lines = body.lines.map((l: any) => {
    const quantity = Number(l.quantity);
    const unitPrice = Number(l.unitPrice);
    // Default to 10% only when omitted — a GST-free line (0%) must stay 0%.
    const taxPercent = l.taxPercent !== undefined ? Number(l.taxPercent) : 10;
    const lineTotal = Math.round(quantity * unitPrice * (1 + taxPercent / 100) * 100) / 100;
    return {
      itemCode: cleanText(l.itemCode),
      itemName: cleanText(l.itemName),
      quantity,
      unitPrice,
      taxPercent,
      lineTotal,
    };
  });

  const subtotal = lines.reduce((s: number, l: any) => s + l.quantity * l.unitPrice, 0);
  const taxTotal = Math.round((lines.reduce((s: number, l: any) => s + l.quantity * l.unitPrice * (l.taxPercent / 100), 0)) * 100) / 100;
  const totalValue = Math.round((subtotal + taxTotal) * 100) / 100;

  const rec = await createCustomerInvoice({
    salesOrderNumber: body.salesOrderNumber,
    dispatchNumber: body.dispatchNumber,
    customerName: String(body.customerName).trim(),
    customerEmail: body.customerEmail,
    billingAddress: body.billingAddress,
    issueDate: body.issueDate || new Date().toISOString(),
    dueDate: body.dueDate || new Date(Date.now() + 30 * 86400000).toISOString(),
    currency: (body.currency || 'AUD').toUpperCase(),
    lines,
    subtotal,
    taxTotal,
    totalValue,
    createdBy: user.email || 'owner@logiqon.com',
    status: 'DRAFT',
  });

  if (linkedSo.status === 'DELIVERED' && canTransition('SALES_ORDER', linkedSo.status, 'INVOICED')) {
    await updateSalesOrder(linkedSo.id, { status: 'INVOICED' });
  }

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'CUSTOMER_INVOICE_CREATED',
    module: 'GOVERNANCE',
    targetId: rec.id,
    payloadJson: { invoiceNumber: rec.invoiceNumber, salesOrderNumber: body.salesOrderNumber, totalValue: rec.totalValue },
  }).catch(() => {});

  return NextResponse.json({ success: true, customerInvoice: rec });
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'CUSTOMER_INVOICING', 'UPDATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== 'string' || !body.id) return NextResponse.json({ error: 'Invoice id required.' }, { status: 400 });
  if (body.status !== undefined && (typeof body.status !== 'string' || !/^[A-Z_]{2,40}$/.test(body.status))) {
    return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
  }
  if (body.customerEmail !== undefined) body.customerEmail = cleanText(body.customerEmail);
  const fieldError =
    Object.entries({ sentAt: 'Sent date', viewedAt: 'Viewed date', paidAt: 'Paid date' }).map(([k, label]) => (body[k] ? dateError(body[k], label, 3650, 1) : null)).find(Boolean) ||
    (body.dueDate ? dateError(body.dueDate, 'Due date', 3650, 365) : null) ||
    (body.customerEmail ? emailListError(body.customerEmail) : null);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
  const patch: any = {};
  if (body.status) {
    const current = (await loadCustomerInvoices()).find((r) => r.id === body.id);
    if (!current) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    if (!canTransition('CUSTOMER_INVOICE', current.status, body.status)) {
      return NextResponse.json({
        error: `Cannot transition from ${current.status} to ${body.status}. Allowed: ${getAllowedTransitions('CUSTOMER_INVOICE', current.status).join(', ')}`,
      }, { status: 400 });
    }
    patch.status = body.status;
  }
  ['sentAt', 'viewedAt', 'paidAt', 'dueDate', 'customerEmail'].forEach((k) => {
    if (body[k] !== undefined) patch[k] = body[k];
  });
  const rec = await updateCustomerInvoice(body.id, patch);
  if (!rec) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'CUSTOMER_INVOICE_UPDATED',
    module: 'GOVERNANCE',
    targetId: body.id,
    payloadJson: patch,
  }).catch(() => {});

  return NextResponse.json({ success: true, customerInvoice: rec });
}
