import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPersistentProducts } from '@/lib/products';
import { addStockLedgerEntry, loadPersistentWarehouses } from '@/lib/stock';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, intError } from '@/lib/validation';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || (user.role !== 'PLATFORM_OWNER' && user.role !== 'VENDOR')) {
    return NextResponse.json({ error: 'Unauthorized: Admin or Warehouse operator access required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const itemMasterId = cleanText(body?.itemMasterId);
  const warehouseCode = cleanText(body?.warehouseCode);
  const binLocation = cleanText(body?.binLocation);
  const poReference = cleanText(body?.poReference);
  const vendorId = cleanText(body?.vendorId);
  const quantityReceived = body?.quantityReceived;

  if (!itemMasterId || !warehouseCode || !binLocation || quantityReceived === undefined || quantityReceived === null || quantityReceived === '') {
    return NextResponse.json({ error: 'Item Master, Warehouse, Bin Location, and a positive Quantity Received are required.' }, { status: 400 });
  }
  const fieldError =
    textError(itemMasterId, 'Item Master', { max: 100 }) ||
    textError(warehouseCode, 'Warehouse', { max: 50 }) ||
    textError(binLocation, 'Bin Location', { max: 30 }) ||
    (/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(binLocation) ? null : 'Bin Location can only contain letters, numbers and dashes.') ||
    intError(quantityReceived, 'Quantity Received', 1, 1_000_000) ||
    textError(poReference, 'PO Reference', { required: false, max: 50 }) ||
    textError(vendorId, 'Vendor', { required: false, max: 100 });
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
  const qty = Number(quantityReceived);

  // Load Item Master details
  const persistentProducts = await loadPersistentProducts();
  let item = persistentProducts[itemMasterId] || Object.values(persistentProducts).find((p) => p.id === itemMasterId || p.sku === itemMasterId);

  if (!item) {
    return NextResponse.json({ error: `Item Master record '${itemMasterId}' not found.` }, { status: 404 });
  }

  // Load Warehouse Location
  const persistentWarehouses = await loadPersistentWarehouses();
  const wh = persistentWarehouses[warehouseCode.trim().toUpperCase()] || Object.values(persistentWarehouses).find((w) => w.code === warehouseCode || w.id === warehouseCode);

  if (!wh) {
    return NextResponse.json({ error: `Warehouse Location '${warehouseCode}' not found.` }, { status: 404 });
  }

  // Generate GRN Reference Number
  const grnRef = `GRN-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

  // Determine supplier entity (Vendor-Supplied vs Internal Stock)
  const resolvedVendorId = vendorId || item.vendorId || null;
  const resolvedVendorName = item.vendorId
    ? (item.vendorName || 'Apex Hardware & Logistics Ltd')
    : (vendorId ? 'Vendor Supplier' : 'LogiQ-On Internal Stock');

  // Append IMMUTABLE Stock Ledger RECEIPT row
  const ledgerRow = await addStockLedgerEntry({
    warehouseId: wh.id,
    warehouseCode: wh.code,
    warehouseName: wh.name,
    itemMasterId: item.id,
    sku: item.sku,
    barcode: item.barcode,
    itemName: item.itemName,
    vendorId: resolvedVendorId,
    vendorName: resolvedVendorName,
    binLocation: binLocation.trim().toUpperCase(),
    movementType: 'RECEIPT',
    quantityDelta: qty,
    referenceNumber: poReference ? poReference.toUpperCase() : grnRef,
    reasonCode: resolvedVendorId ? `Vendor Delivery GRN (${resolvedVendorName})` : 'Direct Platform Purchase / Internal Stock',
    createdById: user.id,
    createdByEmail: user.email,
  });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'INBOUND_STOCK_RECEIVED',
    module: 'WAREHOUSE_OPERATIONS',
    targetId: ledgerRow.id,
    payloadJson: {
      grnRef: ledgerRow.referenceNumber,
      sku: item.sku,
      itemName: item.itemName,
      warehouseCode: wh.code,
      binLocation: ledgerRow.binLocation,
      quantityReceived: qty,
      supplier: resolvedVendorName,
    },
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: `Successfully received ${qty} units of ${item.itemName} (${item.sku}) at ${wh.code} / ${ledgerRow.binLocation}. GRN Ref: ${ledgerRow.referenceNumber}`,
    ledgerEntry: ledgerRow,
  });
}
