import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadDispatchNotes, createDispatchNote } from '@/lib/dispatch-notes';
import { updateSalesOrder, loadSalesOrders, computeDispatchFulfillmentStatus } from '@/lib/sales-orders';
import { canTransition } from '@/lib/lifecycle';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission } from '@/lib/api-auth';
import { cleanText, textError, intError } from '@/lib/validation';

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
  if (!guardPermission(user, 'DISPATCH', 'READ')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const warehouseCode = searchParams.get('warehouseCode');
  const status = searchParams.get('status');

  let records = await loadDispatchNotes();
  if (warehouseCode) records = records.filter((r) => r.warehouseCode === warehouseCode);
  if (status && status !== 'ALL') records = records.filter((r) => r.status === status);

  return NextResponse.json({ dispatchNotes: records });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'DISPATCH', 'CREATE')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const required = ['salesOrderNumber', 'customerName', 'customerAddress', 'warehouseCode', 'lines'];
  for (const k of required) {
    if (body[k] === undefined || body[k] === null || body[k] === '') {
      return NextResponse.json({ error: `Field '${k}' is required.` }, { status: 400 });
    }
  }

  if (!Array.isArray(body.lines) || body.lines.length === 0) {
    return NextResponse.json({ error: 'At least one line is required.' }, { status: 400 });
  }
  if (body.lines.length > 200) return NextResponse.json({ error: 'A dispatch note can have at most 200 lines.' }, { status: 400 });

  const salesOrderNumber = cleanText(body.salesOrderNumber);
  const customerName = cleanText(body.customerName);
  const customerAddress = cleanText(body.customerAddress);
  const warehouseCode = cleanText(body.warehouseCode);
  const warehouseName = cleanText(body.warehouseName);
  const expectedDeliveryDate = cleanText(body.expectedDeliveryDate);
  const comments = String(body.comments ?? '').trim();
  const status = body.status === undefined || body.status === null || body.status === '' ? 'ALLOCATED' : body.status;
  const qtyError = (v: unknown, label: string, max: number) =>
    v === undefined || v === null || v === '' ? null : intError(v, label, 0, max);
  const fieldError =
    textError(salesOrderNumber, 'Sales order number', { max: 50 }) ||
    (body.salesOrderId !== undefined && body.salesOrderId !== null && (typeof body.salesOrderId !== 'string' || body.salesOrderId.length > 100) ? 'Invalid sales order id.' : null) ||
    textError(customerName, 'Customer name', { max: 200 }) ||
    textError(customerAddress, 'Customer address', { min: 3, max: 300 }) ||
    textError(warehouseCode, 'Warehouse', { max: 30 }) ||
    textError(warehouseName, 'Warehouse name', { required: false, max: 100 }) ||
    (expectedDeliveryDate ? dateError(expectedDeliveryDate, 'Expected delivery date', 1, 365) : null) ||
    textError(comments, 'Comments', { required: false, max: 1000 }) ||
    (!['PENDING', 'ALLOCATED'].includes(status) ? 'A new dispatch note must start as Pending or Allocated.' : null) ||
    body.lines.map((l: any, i: number) => {
      const n = `Line ${i + 1}`;
      if (!l || typeof l !== 'object') return `${n} is invalid.`;
      const ordered = Number(l.orderedQty);
      return textError(cleanText(l.itemCode), `${n} item`, { max: 60 }) ||
        textError(cleanText(l.itemName), `${n} item name`, { required: false, max: 200 }) ||
        intError(l.orderedQty, `${n} ordered qty`, 1, 100_000) ||
        qtyError(l.dispatchQty, `${n} dispatch qty`, ordered) ||
        qtyError(l.pickedQty, `${n} picked qty`, ordered) ||
        qtyError(l.deliveredQty, `${n} delivered qty`, ordered);
    }).find(Boolean);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  try {
    // Whitelisted fields only — the client must not be able to set e.g. a later status,
    // delivery dates, POD or attachment on creation.
    const rec = await createDispatchNote({
      salesOrderNumber,
      salesOrderId: body.salesOrderId || undefined,
      customerName,
      customerAddress,
      warehouseCode,
      warehouseName: warehouseName || undefined,
      expectedDeliveryDate: expectedDeliveryDate || undefined,
      comments: comments || undefined,
      status,
      lines: body.lines.map((l: any) => ({
        itemCode: cleanText(l.itemCode),
        itemName: cleanText(l.itemName),
        orderedQty: Number(l.orderedQty),
        pickedQty: Number(l.pickedQty) || 0,
        dispatchQty: Number(l.dispatchQty) || 0,
        deliveredQty: Number(l.deliveredQty) || 0,
      })) as any,
    });

    if (rec.salesOrderNumber) {
      try {
        const allSOs = await loadSalesOrders();
        const targetSo = allSOs.find(s => s.salesOrderNumber === rec.salesOrderNumber);
        if (targetSo) {
          // A line's allocation can span multiple warehouses, each shipping on its own
          // dispatch note — so creating ONE note must never jump the order straight to
          // "ready for dispatch" if another warehouse's share still has no note at all.
          const dnsForOrder = (await loadDispatchNotes()).filter((d) => d.salesOrderNumber === targetSo.salesOrderNumber);
          const nextStatus = computeDispatchFulfillmentStatus(targetSo, dnsForOrder);
          if (nextStatus && nextStatus !== targetSo.status && canTransition('SALES_ORDER', targetSo.status, nextStatus)) {
            await updateSalesOrder(targetSo.id, { status: nextStatus });
          }
        }
      } catch (automationErr) {
        console.error('Failed to auto-update Sales Order status:', automationErr);
      }
    }


    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: 'DISPATCH_NOTE_CREATED',
      module: 'GOVERNANCE',
      targetId: rec.id,
      payloadJson: { dispatchNumber: rec.dispatchNumber, warehouseCode: rec.warehouseCode },
    }).catch(() => {});

    return NextResponse.json({ success: true, dispatchNote: rec });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
