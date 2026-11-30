import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPurchaseOrders, updatePurchaseOrder } from '@/lib/purchase-orders';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission, isVendorApproved } from '@/lib/api-auth';
import { canTransition, getAllowedTransitions } from '@/lib/lifecycle';
import { cleanText, textError } from '@/lib/validation';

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

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'PURCHASE_ORDERS', 'UPDATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  if (!(await isVendorApproved(user))) {
    return NextResponse.json({ error: 'Your vendor registration must be approved by the Platform Owner before you can act on purchase orders.' }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  if (body.status !== undefined && (typeof body.status !== 'string' || !/^[A-Z_]{2,40}$/.test(body.status))) {
    return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
  }
  if (body.notes !== undefined) body.notes = String(body.notes ?? '').trim();
  if (body.paymentTerms !== undefined) body.paymentTerms = cleanText(body.paymentTerms);
  if (body.requestedDeliveryDate !== undefined) body.requestedDeliveryDate = cleanText(body.requestedDeliveryDate);
  let fieldError =
    (body.notes !== undefined ? textError(body.notes, 'Notes', { required: false, max: 2000 }) : null) ||
    (body.paymentTerms !== undefined ? textError(body.paymentTerms, 'Payment terms', { max: 50 }) : null);
  if (!fieldError && body.requestedDeliveryDate) {
    // Re-saving an existing (possibly already past) date is fine; a newly set date must be upcoming.
    const existing = (await loadPurchaseOrders()).find((r) => r.id === params.id);
    if (String(existing?.requestedDeliveryDate || '').slice(0, 10) !== body.requestedDeliveryDate.slice(0, 10)) {
      fieldError = dateError(body.requestedDeliveryDate, 'Requested delivery date', 1, 730);
    }
  }
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
  const patch: any = {};
  if (body.status) {
    const current = (await loadPurchaseOrders()).find((r) => r.id === params.id);
    if (!current) return NextResponse.json({ error: 'PO not found.' }, { status: 404 });
    // Supply progress (Partially Supplied / Fully Supplied) is derived automatically from
    // dispatch activity against the linked sales order, not self-declared — a vendor's
    // stock already sits in the warehouse, so no one "receives" it per PO.
    if (user.role === 'VENDOR' && ['PARTIALLY_SUPPLIED', 'FULLY_SUPPLIED'].includes(body.status)) {
      return NextResponse.json({ error: 'Supply status updates automatically once the linked sales order is dispatched. It cannot be set manually.' }, { status: 403 });
    }
    if (!canTransition('PURCHASE_ORDER', current.status, body.status)) {
      return NextResponse.json({
        error: `Cannot transition from ${current.status} to ${body.status}. Allowed: ${getAllowedTransitions('PURCHASE_ORDER', current.status).join(', ')}`,
      }, { status: 400 });
    }
    patch.status = body.status;
  }
  ['notes', 'requestedDeliveryDate', 'paymentTerms'].forEach((k) => {
    if (body[k] !== undefined) patch[k] = body[k];
  });

  const rec = await updatePurchaseOrder(params.id, patch);
  if (!rec) return NextResponse.json({ error: 'PO not found.' }, { status: 404 });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'PURCHASE_ORDER_UPDATED',
    module: 'GOVERNANCE',
    targetId: params.id,
    payloadJson: patch,
  }).catch(() => {});

  return NextResponse.json({ success: true, purchaseOrder: rec });
}
