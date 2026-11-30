import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadCustomerPayments, recordCustomerPayment, reverseCustomerPayment } from '@/lib/customer-payments';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission } from '@/lib/api-auth';
import { loadCustomerInvoices } from '@/lib/customer-invoices';
import { cleanText, textError, moneyError } from '@/lib/validation';

const PAYMENT_METHODS = ['EFT', 'Wire Transfer', 'Credit Card', 'BPAY', 'Direct Debit', 'Cheque'];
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

/** Uploaded file object ({ fileName, fileData|fileUrl, fileType }) — base64 of a ≤5MB file. */
function attachmentError(a: any, label: string): string | null {
  if (a === undefined || a === null) return null;
  if (typeof a !== 'object') return `${label} is invalid.`;
  const data = a.fileData ?? a.fileUrl;
  return textError(cleanText(a.fileName), `${label} file name`, { max: 255 }) ||
    (data !== undefined && (typeof data !== 'string' || data.length > 7_000_000) ? `${label} must be 5MB or smaller.` : null) ||
    (a.fileType !== undefined && (typeof a.fileType !== 'string' || a.fileType.length > 100) ? `${label} file type is invalid.` : null);
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!guardPermission(user, 'CUSTOMER_PAYMENTS', 'READ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const invoiceId = searchParams.get('invoiceId');
  let records = await loadCustomerPayments();
  if (invoiceId) records = records.filter((r) => r.customerInvoiceId === invoiceId);
  return NextResponse.json({ customerPayments: records });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'CUSTOMER_PAYMENTS', 'CREATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });

  if (body.reverse && body.paymentId) {
    body.reason = String(body.reason ?? '').trim();
    const reverseError =
      (typeof body.paymentId !== 'string' || body.paymentId.length > 100 ? 'Invalid payment id.' : null) ||
      textError(body.reason, 'Reason', { required: false, max: 500 });
    if (reverseError) return NextResponse.json({ error: reverseError }, { status: 400 });
    const result = await reverseCustomerPayment(body.paymentId, body.reason || 'No reason provided');
    if (!result) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'CUSTOMER_PAYMENT_REVERSED',
      module: 'GOVERNANCE',
      targetId: body.paymentId,
      payloadJson: { reason: body.reason, amount: result.payment.amount },
    }).catch(() => {});

    return NextResponse.json({ success: true, ...result });
  }

  const required = ['customerInvoiceId', 'paymentDate', 'amount', 'paymentMethod'];
  for (const k of required) {
    if (!body[k]) return NextResponse.json({ error: `Field '${k}' is required.` }, { status: 400 });
  }
  const bankReference = cleanText(body.bankReference);
  const notes = String(body.notes ?? '').trim();
  const receiptFileName = cleanText(body.receiptFileName);
  const currency = cleanText(body.currency).toUpperCase();
  const fieldError =
    (typeof body.customerInvoiceId !== 'string' || body.customerInvoiceId.length > 100 ? 'Invalid invoice id.' : null) ||
    dateError(body.paymentDate, 'Payment date', 3650, 1) ||
    moneyError(body.amount, 'Amount', 0.01, 100_000_000) ||
    (!PAYMENT_METHODS.includes(body.paymentMethod) ? 'Select a valid payment method.' : null) ||
    textError(bankReference, 'Bank reference', { required: false, max: 100 }) ||
    textError(notes, 'Notes', { required: false, max: 1000 }) ||
    (currency && !CURRENCIES.includes(currency) ? 'Select a valid currency.' : null) ||
    textError(receiptFileName, 'Receipt file name', { required: false, max: 255 }) ||
    attachmentError(body.receiptAttachment, 'Receipt');
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  // recordCustomerPayment returns null for these too — say why instead of a generic 404.
  const invoice = (await loadCustomerInvoices()).find((i) => i.id === body.customerInvoiceId);
  if (!invoice) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
  if (!['SENT', 'VIEWED', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status)) {
    return NextResponse.json({ error: `Payments can't be recorded against an invoice in "${invoice.status.replace(/_/g, ' ')}" status.` }, { status: 400 });
  }
  const outstanding = Math.round((invoice.totalValue - (invoice.amountPaid || 0)) * 100) / 100;
  if (Number(body.amount) > outstanding) {
    return NextResponse.json({ error: `Amount exceeds the outstanding balance of ${invoice.currency} ${outstanding.toFixed(2)}.` }, { status: 400 });
  }

  const result = await recordCustomerPayment({
    customerInvoiceId: body.customerInvoiceId,
    paymentDate: body.paymentDate,
    amount: Number(body.amount),
    paymentMethod: body.paymentMethod,
    bankReference,
    currency: currency || undefined,
    notes: notes || undefined,
    receiptFileName: receiptFileName || undefined,
    receiptAttachment: body.receiptAttachment,
    createdBy: user.email || 'system',
  });

  if (!result) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'CUSTOMER_PAYMENT_RECORDED',
    module: 'GOVERNANCE',
    targetId: result.payment.id,
    payloadJson: { paymentNumber: result.payment.paymentNumber, amount: result.payment.amount, invoiceNumber: result.payment.invoiceNumber },
  }).catch(() => {});

  return NextResponse.json({ success: true, ...result });
}
