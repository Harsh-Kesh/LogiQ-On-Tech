import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadVendorInvoices, createVendorInvoice, updateVendorInvoice, recordVendorPayment } from '@/lib/vendor-invoices';
import { loadPurchaseOrders, cascadePurchaseOrderByNumber } from '@/lib/purchase-orders';
import { hasPendingTransportCost } from '@/lib/transport-costs';
import { logAuditEvent } from '@/lib/audit';
import { FINANCE_ROLES, guardPermission, vendorOwnsRecord, isVendorApproved, resolveVendorIdForUser } from '@/lib/api-auth';
import { prisma } from '@/lib/prisma';
import { findTransitionPath, getAllowedTransitions } from '@/lib/lifecycle';
import { cleanText, textError, moneyError } from '@/lib/validation';

const PAYMENT_METHODS = ['EFT', 'Cheque', 'BPAY', 'Wire Transfer', 'Credit Card'];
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

// Same types the upload inputs accept (.pdf,.png,.jpg,.jpeg,.doc,.docx).
const ATTACHMENT_DATA_URL = /^data:(application\/pdf|image\/png|image\/jpeg|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,([A-Za-z0-9+/]+={0,2})$/;
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** Uploaded file object ({ fileName, fileUrl }) — fileUrl must be a base64 data URL of an allowed type, ≤5MB decoded. */
function attachmentError(a: any, label: string): string | null {
  if (a === undefined || a === null) return null;
  if (typeof a !== 'object') return `${label} is invalid.`;
  const nameErr = textError(cleanText(a.fileName), `${label} file name`, { max: 255 });
  if (nameErr) return nameErr;
  if (typeof a.fileUrl !== 'string') return `${label} file is missing.`;
  if (a.fileUrl.length > 8_000_000) return `${label} must be 5MB or smaller.`;
  const m = ATTACHMENT_DATA_URL.exec(a.fileUrl);
  if (!m) return `${label} must be a PDF, PNG, JPG, DOC or DOCX file.`;
  const decodedBytes = Math.floor((m[2].length * 3) / 4) - (m[2].endsWith('==') ? 2 : m[2].endsWith('=') ? 1 : 0);
  if (decodedBytes > MAX_ATTACHMENT_BYTES) return `${label} must be 5MB or smaller.`;
  return null;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!guardPermission(user, 'VENDOR_INVOICING', 'READ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');
  let records = await loadVendorInvoices();
  if (status && status !== 'ALL') records = records.filter((r) => r.status === status);
  // VENDOR role: only see their own invoices
  if (user.role === 'VENDOR') {
    const sessionVendorId = await resolveVendorIdForUser(user);
    records = records.filter((r) => vendorOwnsRecord(user, r, sessionVendorId));
  }
  return NextResponse.json({ vendorInvoices: records });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'VENDOR_INVOICING', 'CREATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  if (!(await isVendorApproved(user))) {
    return NextResponse.json({ error: 'Your vendor registration must be approved by the Platform Owner before you can submit invoices.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  for (const k of ['vendorInvoiceNumber', 'linkedPoNumber', 'vendorName', 'invoiceDate', 'dueDate', 'currency']) {
    body[k] = cleanText(body[k]);
  }
  const required = ['vendorInvoiceNumber', 'linkedPoNumber', 'vendorName', 'invoiceAmount', 'dueDate'];
  for (const k of required) {
    if (!body[k]) return NextResponse.json({ error: `Field '${k}' is required.` }, { status: 400 });
  }
  body.currency = (body.currency || 'AUD').toUpperCase();
  const fieldError =
    textError(body.vendorInvoiceNumber, 'Vendor invoice number', { max: 50 }) ||
    textError(body.linkedPoNumber, 'Linked PO number', { max: 50 }) ||
    textError(body.vendorName, 'Vendor name', { max: 200 }) ||
    moneyError(body.invoiceAmount, 'Invoice amount', 0.01, 100_000_000) ||
    (body.invoiceDate ? dateError(body.invoiceDate, 'Invoice date', 730, 1) : null) ||
    dateError(body.dueDate, 'Due date', 365, 365) ||
    (body.invoiceDate && new Date(body.dueDate) < new Date(body.invoiceDate) ? 'Due date cannot be before the invoice date.' : null) ||
    (!CURRENCIES.includes(body.currency) ? 'Select a valid currency.' : null) ||
    (body.varianceVsPo !== undefined && body.varianceVsPo !== null && body.varianceVsPo !== '' && !Number.isFinite(Number(body.varianceVsPo)) ? 'Variance must be a number.' : null) ||
    (body.vendorId !== undefined && body.vendorId !== null && (typeof body.vendorId !== 'string' || body.vendorId.length > 100) ? 'Invalid vendor id.' : null) ||
    attachmentError(body.attachment, 'Invoice attachment');
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const existing = await loadVendorInvoices();
  // Invoice numbers are unique per supplier, not across suppliers: two suppliers can both send INV-001.
  const norm = (x: unknown) => String(x ?? '').trim().toLowerCase();
  const sameSupplier = (v: { vendorId?: string | null; vendorName?: string }) =>
    body.vendorId && v.vendorId ? v.vendorId === body.vendorId : norm(v.vendorName) === norm(body.vendorName);
  if (existing.some((v) => norm(v.vendorInvoiceNumber) === norm(body.vendorInvoiceNumber) && sameSupplier(v))) {
    return NextResponse.json({ error: `Vendor invoice '${body.vendorInvoiceNumber}' already exists. Duplicate submissions are not allowed.` }, { status: 409 });
  }

  // A transport cost claim still awaiting owner approval would change this PO's total
  // out from under an invoice raised against it right now — block until it's resolved.
  if (await hasPendingTransportCost(body.linkedPoNumber)) {
    return NextResponse.json({
      error: `Purchase order '${body.linkedPoNumber}' has a transport cost claim awaiting owner approval. Wait for it to be approved (it will be added to the PO total) before invoicing.`,
    }, { status: 400 });
  }

  const linkedPo = (await loadPurchaseOrders()).find((p) => p.poNumber === body.linkedPoNumber);
  // A PO's items can ship across more than one warehouse on separate dispatches — the
  // PO isn't done, and its real transport cost isn't fully known, until every one of
  // them has actually gone out (status auto-tracks this from dispatch completion).
  const NOT_YET_FULLY_SUPPLIED = ['DRAFT', 'APPROVED', 'SENT_TO_VENDOR', 'VENDOR_CONFIRMED', 'PARTIALLY_SUPPLIED'];
  if (linkedPo && NOT_YET_FULLY_SUPPLIED.includes(linkedPo.status)) {
    return NextResponse.json({
      error: `Purchase order '${body.linkedPoNumber}' is not fully supplied yet (status: ${linkedPo.status.replace(/_/g, ' ')}) — some of its items haven't been dispatched. Invoicing has to wait until everything on this PO has actually shipped.`,
    }, { status: 400 });
  }

  const invoiceAmount = Number(body.invoiceAmount);
  let varianceVsPo: number | undefined = body.varianceVsPo ? Number(body.varianceVsPo) : undefined;
  if (varianceVsPo === undefined && linkedPo) {
    varianceVsPo = invoiceAmount - linkedPo.totalValue;
  }

  // Never trust a client-supplied vendorId for who's submitting — resolve the vendor's
  // own id from their session the same way GET does. A vendor never sends vendorId at
  // all today, so without this the row was created with vendorId=null and could never
  // match the vendor's own "my invoices" list (vendorOwnsRecord has no way to match a
  // null vendorId). The Platform Owner registering one on a vendor's behalf doesn't have
  // a vendor session to resolve from, so fall back to matching the vendor name they typed
  // against a real Vendor record.
  let resolvedVendorId: string | null = null;
  if (user.role === 'VENDOR') {
    resolvedVendorId = await resolveVendorIdForUser(user);
  } else if (body.vendorId) {
    resolvedVendorId = body.vendorId;
  } else if (body.vendorName) {
    const matchedVendor = await prisma.vendor.findFirst({ where: { companyName: { equals: body.vendorName, mode: 'insensitive' } } });
    resolvedVendorId = matchedVendor?.id || null;
  }

  const rec = await createVendorInvoice({
    vendorInvoiceNumber: body.vendorInvoiceNumber,
    linkedPoNumber: body.linkedPoNumber,
    vendorName: body.vendorName,
    vendorId: resolvedVendorId || undefined,
    invoiceDate: body.invoiceDate || new Date().toISOString(),
    dueDate: body.dueDate,
    currency: (body.currency || 'AUD').toUpperCase(),
    invoiceAmount,
    varianceVsPo,
    attachment: body.attachment,
    createdBy: user.email || 'owner@logiqon.com',
    status: 'SUBMITTED',
  });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'VENDOR_INVOICE_REGISTERED',
    module: 'GOVERNANCE',
    targetId: rec.id,
    payloadJson: { vendorInvoiceNumber: rec.vendorInvoiceNumber, linkedPoNumber: rec.linkedPoNumber, invoiceAmount: rec.invoiceAmount },
  }).catch(() => {});

  // Registering the vendor's invoice against a PO is the real-world trigger for that
  // PO reaching "Vendor Invoice Received" — cascade it forward so the owner doesn't
  // have to separately click through the same status change by hand.
  const cascadedPo = await cascadePurchaseOrderByNumber(rec.linkedPoNumber, 'VENDOR_INVOICE_RECEIVED');
  if (cascadedPo) {
    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'PURCHASE_ORDER_STATUS_CASCADED',
      module: 'GOVERNANCE',
      targetId: cascadedPo.id,
      payloadJson: { poNumber: cascadedPo.poNumber, status: cascadedPo.status, reason: `Vendor invoice ${rec.vendorInvoiceNumber} registered` },
    }).catch(() => {});
  }

  return NextResponse.json({ success: true, vendorInvoice: rec });
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'VENDOR_INVOICING', 'UPDATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== 'string' || !body.id) return NextResponse.json({ error: 'Invoice id required.' }, { status: 400 });

  // Support both status update and payment recording in one route.
  if (body.recordPayment) {
    if (!guardPermission(user, 'VENDOR_PAYMENTS', 'CREATE')) {
      return NextResponse.json({ error: 'Only Finance/Owner roles can record vendor payments.' }, { status: 403 });
    }
    if (!body.amountPaid || !body.paymentDate || !body.paymentMethod) {
      return NextResponse.json({ error: 'amountPaid, paymentDate, paymentMethod are required.' }, { status: 400 });
    }
    body.bankReferenceNumber = cleanText(body.bankReferenceNumber);
    body.comments = String(body.comments ?? '').trim();
    const payError =
      moneyError(body.amountPaid, 'Amount paid', 0.01, 100_000_000) ||
      dateError(body.paymentDate, 'Payment date', 3650, 1) ||
      (!PAYMENT_METHODS.includes(body.paymentMethod) ? 'Select a valid payment method.' : null) ||
      textError(body.bankReferenceNumber, 'Bank reference', { required: false, max: 100 }) ||
      textError(body.comments, 'Comments', { required: false, max: 1000 }) ||
      attachmentError(body.receiptAttachment, 'Payment receipt');
    if (payError) return NextResponse.json({ error: payError }, { status: 400 });
    // recordVendorPayment returns null for these too — say why instead of a generic 404.
    const target = (await loadVendorInvoices()).find((v) => v.id === body.id);
    if (!target) return NextResponse.json({ error: 'Vendor invoice not found.' }, { status: 404 });
    if (!['APPROVED', 'PARTIALLY_PAID', 'OVERDUE'].includes(target.status)) {
      return NextResponse.json({ error: `Payments can only be recorded against an approved invoice (this one is ${target.status.replace(/_/g, ' ')}).` }, { status: 400 });
    }
    const outstanding = Math.round((target.invoiceAmount - (target.amountPaid || 0)) * 100) / 100;
    if (Number(body.amountPaid) > outstanding) {
      return NextResponse.json({ error: `Amount exceeds the outstanding balance of ${target.currency} ${outstanding.toFixed(2)}.` }, { status: 400 });
    }
    const rec = await recordVendorPayment(body.id, {
      paymentDate: body.paymentDate,
      amountPaid: Number(body.amountPaid),
      paymentMethod: body.paymentMethod,
      bankReferenceNumber: body.bankReferenceNumber,
      comments: body.comments || undefined,
      receiptAttachment: body.receiptAttachment || undefined,
      createdBy: user.email || 'owner@logiqon.com',
    });
    if (!rec) return NextResponse.json({ error: 'Vendor invoice not found.' }, { status: 404 });

    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'VENDOR_PAYMENT_RECORDED',
      module: 'GOVERNANCE',
      targetId: body.id,
      payloadJson: { amountPaid: body.amountPaid, method: body.paymentMethod, ref: body.bankReferenceNumber },
    }).catch(() => {});

    // A vendor payment settles the payable — cascade the linked PO to mirror the
    // invoice's new payment state, walking it through PAYMENT_PENDING first if it
    // hasn't reached that state yet. Once the invoice is fully PAID (not just
    // partially), the PO's own lifecycle is done — walk it one hop further, straight
    // through PAID to CLOSED, rather than leaving it sitting at PAID for the owner to
    // close by hand.
    if (rec.status === 'PARTIALLY_PAID' || rec.status === 'PAID') {
      const cascadeTarget = rec.status === 'PAID' ? 'CLOSED' : rec.status;
      const cascadedPo = await cascadePurchaseOrderByNumber(rec.linkedPoNumber, cascadeTarget);
      if (cascadedPo) {
        await logAuditEvent({
          userId: user.id,
          role: user.role,
          action: 'PURCHASE_ORDER_STATUS_CASCADED',
          module: 'GOVERNANCE',
          targetId: cascadedPo.id,
          payloadJson: { poNumber: cascadedPo.poNumber, status: cascadedPo.status, reason: `Vendor payment recorded on ${rec.vendorInvoiceNumber}` },
        }).catch(() => {});
      }
    }

    return NextResponse.json({ success: true, vendorInvoice: rec });
  }

  if (body.status !== undefined && (typeof body.status !== 'string' || !/^[A-Z_]{2,40}$/.test(body.status))) {
    return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
  }
  const updateError =
    (body.dueDate ? dateError(body.dueDate, 'Due date', 3650, 365) : null) ||
    (body.varianceVsPo !== undefined && body.varianceVsPo !== null && !Number.isFinite(Number(body.varianceVsPo)) ? 'Variance must be a number.' : null) ||
    attachmentError(body.attachment, 'Invoice attachment');
  if (updateError) return NextResponse.json({ error: updateError }, { status: 400 });

  const patch: any = {};
  if (body.status) {
    const current = (await loadVendorInvoices()).find((r) => r.id === body.id);
    if (!current) return NextResponse.json({ error: 'Vendor invoice not found.' }, { status: 404 });
    // The owner's Approve/Hold actions are offered as single buttons regardless of
    // whether the invoice is already at UNDER_REVIEW or still at SUBMITTED — walk any
    // intermediate lifecycle hop (e.g. SUBMITTED -> UNDER_REVIEW -> APPROVED) rather
    // than loosening the state machine to allow a direct jump.
    const path = findTransitionPath('VENDOR_INVOICE', current.status, body.status);
    if (!path) {
      return NextResponse.json({
        error: `Cannot transition from ${current.status} to ${body.status}. Allowed: ${getAllowedTransitions('VENDOR_INVOICE', current.status).join(', ')}`,
      }, { status: 400 });
    }
    for (const hop of path.slice(0, -1)) {
      await updateVendorInvoice(current.id, { status: hop as any });
    }
    patch.status = body.status;
  }
  ['dueDate', 'attachment', 'varianceVsPo'].forEach((k) => {
    if (body[k] !== undefined) patch[k] = body[k];
  });
  const rec = await updateVendorInvoice(body.id, patch);
  if (!rec) return NextResponse.json({ error: 'Vendor invoice not found.' }, { status: 404 });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'VENDOR_INVOICE_UPDATED',
    module: 'GOVERNANCE',
    targetId: body.id,
    payloadJson: patch,
  }).catch(() => {});

  return NextResponse.json({ success: true, vendorInvoice: rec });
}
