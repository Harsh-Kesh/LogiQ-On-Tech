import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPersistentWarehouses, createWarehouse, addStockLedgerEntry } from '@/lib/stock';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, emailError, intError } from '@/lib/validation';

const WAREHOUSE_CODE_RE = /^[A-Z0-9][A-Z0-9-]{1,19}$/;

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const persistentWarehouses = await loadPersistentWarehouses();
  return NextResponse.json({ warehouses: Object.values(persistentWarehouses) });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || (user.role !== 'PLATFORM_OWNER' && user.role !== 'VENDOR')) {
    return NextResponse.json({ error: 'Unauthorized: Platform Owner or Vendor role required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const { items } = body || {};
  const [code, name, address, contactPerson, contactEmail, managerName, managerEmail] =
    ['code', 'name', 'address', 'contactPerson', 'contactEmail', 'managerName', 'managerEmail'].map((k) => cleanText(body?.[k]));

  if (!code) {
    return NextResponse.json({ error: 'Warehouse Code is required.' }, { status: 400 });
  }

  const cleanCode = code.toUpperCase();
  const fieldError =
    (WAREHOUSE_CODE_RE.test(cleanCode) ? null : 'Warehouse Code must be 2-20 letters, numbers or dashes, e.g. WH-ADL-05.') ||
    textError(name, 'Warehouse Name', { required: false, min: 2, max: 100 }) ||
    textError(address, 'Warehouse Address', { required: false, min: 5, max: 300 }) ||
    textError(contactPerson, 'Contact Person', { required: false, max: 100 }) ||
    textError(managerName, 'Manager Name', { required: false, max: 100 }) ||
    (contactEmail ? emailError(contactEmail) : null) ||
    (managerEmail ? emailError(managerEmail) : null);
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  if (items !== undefined && items !== null) {
    if (!Array.isArray(items) || items.length > 500) {
      return NextResponse.json({ error: 'Items must be a list of up to 500 entries.' }, { status: 400 });
    }
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const err =
        (!it || typeof it !== 'object' ? 'Invalid item entry.' : null) ||
        textError(cleanText(it?.itemMasterId), 'Item', { max: 100 }) ||
        intError(it?.initialQty ?? 0, 'Initial Quantity', 0, 1_000_000) ||
        textError(cleanText(it?.sku), 'SKU', { required: false, max: 100 }) ||
        textError(cleanText(it?.itemName), 'Item Name', { required: false, max: 200 });
      if (err) return NextResponse.json({ error: `Item ${i + 1}: ${err}` }, { status: 400 });
    }
  }
  const persistentWarehouses = await loadPersistentWarehouses();
  let targetWh = persistentWarehouses[cleanCode];

  if (!targetWh) {
    if (!name || !address) {
      return NextResponse.json({ error: 'Warehouse Name and Address are required for new location.' }, { status: 400 });
    }

    const assignedManagerName = managerName || contactPerson || 'Jack Taylor (Warehouse Lead)';
    const assignedManagerEmail = managerEmail || contactEmail || 'sydney.manager@logiqon.com';

    targetWh = await createWarehouse({
      code: cleanCode,
      name,
      address,
      contactPerson: assignedManagerName,
      contactEmail: assignedManagerEmail,
      managerEmail: assignedManagerEmail,
    });
  }

  // A1: seed initial stock ledger entries for items selected from Master Data
  let seededItems = 0;
  if (Array.isArray(items) && items.length > 0) {
    for (const it of items) {
      const qty = Number(it.initialQty ?? 0);
      const binLocation = targetWh.bins[0]?.code || 'MAIN';
      if (qty > 0) {
        await addStockLedgerEntry({
          warehouseId: targetWh.id,
          warehouseCode: targetWh.code,
          warehouseName: targetWh.name,
          itemMasterId: cleanText(it.itemMasterId),
          sku: cleanText(it.sku) || 'UNKNOWN',
          barcode: '',
          itemName: cleanText(it.itemName) || 'Unknown Item',
          binLocation,
          movementType: 'RECEIPT',
          quantityDelta: qty,
          referenceNumber: `WH-OPEN-${cleanCode}-${Date.now()}`,
          reasonCode: 'Warehouse commissioning — initial stock from Master Data',
          createdById: user.id,
          createdByEmail: user.email || 'owner@logiqon.com',
        });
      }
      seededItems++;
    }
  }

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'WAREHOUSE_LOCATION_CONFIGURED',
    module: 'WAREHOUSE_OPERATIONS',
    targetId: targetWh.id,
    payloadJson: { code: cleanCode, name: targetWh.name, itemCount: seededItems },
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: `Warehouse '${cleanCode}' configured with ${seededItems} items.`,
    warehouse: targetWh,
    seededItems,
  });
}
