import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadDispatchNotes, updateDispatchNote } from '@/lib/dispatch-notes';
import { loadSalesOrders, updateSalesOrder, computeDispatchFulfillmentStatus } from '@/lib/sales-orders';
import { loadPurchaseOrders, cascadePurchaseOrderByNumber } from '@/lib/purchase-orders';
import { addStockLedgerEntry, DEFAULT_BIN } from '@/lib/stock';
import { prisma } from '@/lib/prisma';
import { loadPersistentProducts } from '@/lib/products';
import { logAuditEvent } from '@/lib/audit';
import { guardPermission, isVendorApproved } from '@/lib/api-auth';
import { canTransition, getAllowedTransitions, findTransitionPath } from '@/lib/lifecycle';
import { cleanText, textError, personNameError, intError } from '@/lib/validation';

const DELIVERED_STATUSES = ['DELIVERED', 'PARTIALLY_DELIVERED'];
const DISPATCH_STATUSES = [
  'PENDING', 'ALLOCATED', 'PICKING', 'PICKED', 'PACKING', 'PACKED', 'READY_FOR_DISPATCH', 'DISPATCHED',
  'IN_TRANSIT', 'PARTIALLY_DELIVERED', 'DELIVERED', 'DELIVERY_EXCEPTION', 'ON_HOLD', 'RETURNED', 'CANCELLED',
];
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

/** POD file object ({ fileName, fileData (base64 data URL), fileType }) of a ≤5MB file; null clears it. */
function attachmentError(a: any): string | null {
  if (a === undefined || a === null) return null;
  if (typeof a !== 'object') return 'Attachment is invalid.';
  return textError(cleanText(a.fileName), 'Attachment file name', { max: 255 }) ||
    (a.fileData !== undefined && a.fileData !== null && (typeof a.fileData !== 'string' || a.fileData.length > 7_000_000) ? 'Attachment must be 5MB or smaller.' : null) ||
    (a.fileType !== undefined && a.fileType !== null && (typeof a.fileType !== 'string' || a.fileType.length > 100) ? 'Attachment file type is invalid.' : null);
}
const DISPATCHED_STATUSES = ['DISPATCHED', 'IN_TRANSIT', ...DELIVERED_STATUSES];

// Picking, packing, and the physical dispatch handover are warehouse-floor actions the
// vendor performs (they're the ones physically holding and shipping the stock) — the
// owner creates the dispatch note, but never these downstream operational steps.
const VENDOR_ONLY_STATUSES = ['PICKING', 'PICKED', 'PACKING', 'PACKED', 'DISPATCHED', 'IN_TRANSIT'];

async function cascadeToSalesOrder(salesOrderNumber: string) {
  const allSOs = await loadSalesOrders();
  const so = allSOs.find((s) => s.salesOrderNumber === salesOrderNumber);
  if (!so) return;

  // A line's allocation can span multiple warehouses, each on its own dispatch note —
  // one note reaching DISPATCHED/DELIVERED must never carry the whole order forward if
  // another warehouse's note is still sitting earlier in its own lifecycle (or hasn't
  // been created at all). This aggregates actual dispatched/delivered quantity across
  // every note for the order before deciding whether the order itself has moved on.
  const allDns = (await loadDispatchNotes()).filter((d) => d.salesOrderNumber === salesOrderNumber);
  const targetSoStatus = computeDispatchFulfillmentStatus(so, allDns);

  if (!targetSoStatus || targetSoStatus === so.status) return;

  if (canTransition('SALES_ORDER', so.status, targetSoStatus)) {
    await updateSalesOrder(so.id, { status: targetSoStatus as any });
  }
}

// The vendor's stock already sits in the warehouse before any PO exists — a PO's
// "supply" is fulfilled the moment the linked Sales Order's goods leave the warehouse
// for the customer, not by any separate goods-receipt event. So a PO's PARTIALLY_SUPPLIED
// / FULLY_SUPPLIED status is derived here from cumulative dispatched quantity per item,
// never set by hand. Runs whenever a dispatch note reaches a "left the warehouse" status.
async function cascadePOsFromDispatch(salesOrderNumber: string): Promise<Array<{ poNumber: string; status: string }>> {
  const allDns = (await loadDispatchNotes()).filter((d) => d.salesOrderNumber === salesOrderNumber);
  const dispatchedQtyByItem = new Map<string, number>();
  for (const dn of allDns) {
    if (!DISPATCHED_STATUSES.includes(dn.status)) continue;
    for (const line of dn.lines || []) {
      const qty = Math.abs(line.dispatchQty || 0);
      dispatchedQtyByItem.set(line.itemCode, (dispatchedQtyByItem.get(line.itemCode) || 0) + qty);
    }
  }

  const linkedPos = (await loadPurchaseOrders()).filter((p) => p.linkedSalesOrderNumber === salesOrderNumber);
  const cascaded: Array<{ poNumber: string; status: string }> = [];
  for (const po of linkedPos) {
    let allFull = true;
    let anyDispatched = false;
    for (const line of po.lines || []) {
      const dispatched = dispatchedQtyByItem.get(line.itemCode) || 0;
      if (dispatched > 0) anyDispatched = true;
      if (dispatched < line.quantity) allFull = false;
    }
    const targetStatus = allFull ? 'FULLY_SUPPLIED' : anyDispatched ? 'PARTIALLY_SUPPLIED' : null;
    if (!targetStatus) continue;
    const updated = await cascadePurchaseOrderByNumber(po.poNumber, targetStatus as any);
    if (updated) cascaded.push({ poNumber: updated.poNumber, status: updated.status });
  }
  return cascaded;
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (!guardPermission(user, 'DISPATCH', 'UPDATE')) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  if (!(await isVendorApproved(user))) {
    return NextResponse.json({ error: 'Your vendor registration must be approved by the Platform Owner before you can act on dispatches.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const patch: any = {};
  let currentDn: any = null;

  // ---- Field validation (everything is checked before any status hop is written) ----
  if (body.status !== undefined && body.status !== '' && !DISPATCH_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: 'Invalid dispatch status.' }, { status: 400 });
  }
  for (const k of ['carrier', 'podReference', 'receiverName']) {
    if (body[k] !== undefined && body[k] !== null) body[k] = cleanText(body[k]);
  }
  for (const k of ['comments', 'rejectionReason']) {
    if (body[k] !== undefined && body[k] !== null) body[k] = String(body[k]).trim();
  }
  const isDelivery = body.status === 'DELIVERED' || body.status === 'PARTIALLY_DELIVERED';
  const fieldError =
    (body.carrier !== undefined ? textError(body.carrier || '', 'Carrier', { required: body.status === 'DISPATCHED', max: 60 }) : body.status === 'DISPATCHED' && !(await loadDispatchNotes()).find((r) => r.id === params.id)?.carrier ? 'Carrier is required.' : null) ||
    (body.dispatchDate ? dateError(body.dispatchDate, 'Dispatch date', 365, 1) : null) ||
    (body.expectedDeliveryDate ? dateError(body.expectedDeliveryDate, 'Expected delivery date', 1, 365) : null) ||
    (body.actualDeliveryDate ? dateError(body.actualDeliveryDate, 'Delivery date', 365, 1) : null) ||
    (isDelivery || body.receiverName ? personNameError(body.receiverName || '', 'Receiver name') : null) ||
    textError(body.podReference || '', 'POD reference', { required: false, max: 100 }) ||
    textError(body.comments || '', 'Comments', { required: false, max: 1000 }) ||
    (body.status === 'DELIVERY_EXCEPTION' && !body.rejectionReason ? 'A reason is required to reject/report an exception on a dispatched order.' : null) ||
    (body.rejectionReason ? textError(body.rejectionReason, 'Reason', { min: 5, max: 500 }) : null) ||
    attachmentError(body.attachment) ||
    (body.dispatchQty !== undefined && body.dispatchQty !== null && body.dispatchQty !== '' ? intError(body.dispatchQty, 'Dispatch qty', 0, 100_000) : null) ||
    (body.lines !== undefined && (!Array.isArray(body.lines) || body.lines.length > 200) ? 'Invalid lines.' : null);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  if (body.status || body.lines !== undefined) {
    currentDn = (await loadDispatchNotes()).find((r) => r.id === params.id);
    if (!currentDn) return NextResponse.json({ error: 'Dispatch note not found.' }, { status: 404 });
  }
  if (Array.isArray(body.lines)) {
    // Line rows are updated by id, so every id must belong to THIS note, and the
    // quantities must stay within what was ordered.
    const ownLines = new Map<string, any>((currentDn.lines || []).map((l: any) => [l.id, l]));
    const qty = (v: unknown, label: string, max: number) =>
      v === undefined || v === null || v === '' ? null : intError(v, label, 0, max);
    const lineError = body.lines.map((l: any, i: number) => {
      const own = l && typeof l === 'object' ? ownLines.get(l.id) : undefined;
      if (!own) return `Line ${i + 1} does not belong to this dispatch note.`;
      const n = own.itemCode || `Line ${i + 1}`;
      const ordered = Number(own.orderedQty) || 0;
      return qty(l.pickedQty, `${n} picked qty`, ordered) ||
        qty(l.dispatchQty, `${n} dispatch qty`, ordered) ||
        qty(l.deliveredQty, `${n} delivered qty`, ordered) ||
        qty(l.damagedQty, `${n} damaged qty`, ordered) ||
        (Number(l.damagedQty) > Number(l.deliveredQty ?? own.deliveredQty) ? `${n} damaged qty cannot exceed the delivered qty.` : null);
    }).find(Boolean);
    if (lineError) return NextResponse.json({ error: lineError }, { status: 400 });
    // Pass on only the quantity fields the store writes.
    const toQty = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v));
    body.lines = body.lines.map((l: any) => ({
      id: l.id,
      pickedQty: toQty(l.pickedQty),
      dispatchQty: toQty(l.dispatchQty),
      deliveredQty: toQty(l.deliveredQty),
      damagedQty: toQty(l.damagedQty),
    }));
  }

  // True when this update moves the note through DISPATCHED (as the target or a hop on
  // the way): that is when stock leaves the warehouse and linked POs move on.
  let passesDispatch = false;
  if (body.status) {
    // "Confirm Picking" and "Dispatch" are each a single user action, but the state
    // machine still has PICKING/PACKING/PACKED/READY_FOR_DISPATCH as real intermediate
    // hops — walk them rather than skipping the state machine.
    const path = findTransitionPath('DISPATCH_NOTE', currentDn.status, body.status);
    if (!path) {
      return NextResponse.json({
        error: `Cannot transition from ${currentDn.status} to ${body.status}. Allowed: ${getAllowedTransitions('DISPATCH_NOTE', currentDn.status).join(', ')}`,
      }, { status: 400 });
    }
    // Check every hop, not just the target: a jump to DELIVERED walks through DISPATCHED.
    if (path.some((s) => VENDOR_ONLY_STATUSES.includes(s)) && user.role !== 'VENDOR') {
      return NextResponse.json({ error: 'Picking, packing, and dispatch are performed by the vendor/warehouse, not the Platform Owner.' }, { status: 403 });
    }
    // Validate before writing any hop, so a rejected request changes nothing.
    if (body.status === 'DELIVERY_EXCEPTION' && !body.rejectionReason?.trim()) {
      return NextResponse.json({ error: 'A reason is required to reject/report an exception on a dispatched order.' }, { status: 400 });
    }
    for (const hop of path.slice(0, -1)) {
      await updateDispatchNote(params.id, { status: hop as any });
    }
    patch.status = body.status;
    passesDispatch = currentDn.status !== 'DISPATCHED' && path.includes('DISPATCHED');

    if (body.status === 'DELIVERED' || body.status === 'PARTIALLY_DELIVERED') {
      patch.actualDeliveryDate = body.actualDeliveryDate || new Date().toISOString();
    }
  }

  ['carrier', 'expectedDeliveryDate', 'actualDeliveryDate', 'comments', 'attachment', 'podReference', 'receiverName', 'rejectionReason', 'lines'].forEach((k) => {
    if (body[k] !== undefined) patch[k] = body[k];
  });
  if (body.dispatchQty !== undefined) patch.dispatchQty = Number(body.dispatchQty);
  if (body.dispatchDate !== undefined) patch.dispatchDate = body.dispatchDate;

  const rec = await updateDispatchNote(params.id, patch);
  if (!rec) return NextResponse.json({ error: 'Dispatch note not found.' }, { status: 404 });

  // PHYSICAL STOCK DECREMENT TRIGGER: When status transitions to DISPATCHED, append ISSUE rows to Stock Ledger
  // Skipped if this note already has ledger rows, so a retry never issues stock twice.
  const alreadyIssued = passesDispatch && (await prisma.stockLedger.count({ where: { referenceNumber: rec.dispatchNumber, movementType: 'ISSUE' } })) > 0;
  if (passesDispatch && !alreadyIssued) {
    try {
      const products = await loadPersistentProducts();
      for (const line of rec.lines || []) {
        const qtyToIssue = Math.abs(line.dispatchQty || line.orderedQty || 0);
        if (qtyToIssue > 0) {
          // Vendor tagging is required here so the vendor's own (filtered) Stock
          // Activity Log picks up their dispatches — without it, ISSUE rows from
          // dispatch are invisible to the vendor even though the row itself exists.
          const product = Object.values(products).find((p) => p.sku === line.itemCode || p.id === (line as any).itemMasterId);
          await addStockLedgerEntry({
            warehouseId: (rec.warehouseCode || 'WH-SYD-01').toLowerCase().replace(/-/g, '_'),
            warehouseCode: rec.warehouseCode || 'WH-SYD-01',
            warehouseName: rec.warehouseName || rec.warehouseCode || 'Warehouse Facility',
            itemMasterId: (line as any).itemMasterId || product?.id || line.itemCode,
            sku: line.itemCode,
            barcode: (line as any).barcode || product?.barcode || '9312345001015',
            itemName: line.itemName || line.itemCode,
            vendorId: product?.vendorId || null,
            vendorName: product?.vendorName,
            binLocation: (line as any).binLocation || DEFAULT_BIN.code, // receipts land in MAIN; issuing from a bin that never held stock skews bin balances
            movementType: 'ISSUE',
            quantityDelta: -qtyToIssue,
            referenceNumber: rec.dispatchNumber,
            reasonCode: `Sales Order Outbound Dispatch (${rec.salesOrderNumber})`,
            createdById: user.id || 'usr_wh_operator',
            createdByEmail: user.email || 'warehouse@logiqon.tech',
          });
        }
      }
    } catch (stockErr) {
      console.error('[STOCK_DECREMENT_ERROR] Failed to append ledger rows on dispatch:', stockErr);
    }
  }

  if (patch.status) {
    await cascadeToSalesOrder(rec.salesOrderNumber);
  }

  if (passesDispatch) {
    const cascadedPos = await cascadePOsFromDispatch(rec.salesOrderNumber);
    for (const cp of cascadedPos) {
      await logAuditEvent({
        userId: user.id,
        role: user.role,
        action: 'PURCHASE_ORDER_STATUS_CASCADED',
        module: 'GOVERNANCE',
        targetId: cp.poNumber,
        payloadJson: { poNumber: cp.poNumber, status: cp.status, reason: `Dispatch note ${rec.dispatchNumber} dispatched for ${rec.salesOrderNumber}` },
      }).catch(() => {});
    }
  }

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'DISPATCH_NOTE_UPDATED',
    module: 'WAREHOUSE_OPERATIONS',
    targetId: params.id,
    payloadJson: patch,
  }).catch(() => {});

  return NextResponse.json({ success: true, dispatchNote: rec });
}
