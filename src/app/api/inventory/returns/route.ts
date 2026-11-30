import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { loadPersistentReturns, processRmaReturn } from '@/lib/returns';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, intError } from '@/lib/validation';

const RETURN_CONDITIONS = ['RESTOCKABLE', 'DAMAGED_WRITE_OFF'] as const;

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const returns = await loadPersistentReturns();
  return NextResponse.json({ success: true, returns });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || (user.role !== 'PLATFORM_OWNER' && user.role !== 'VENDOR')) {
    return NextResponse.json({ error: 'Unauthorized: Admin or Warehouse operator access required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const text = (k: string) => cleanText(body?.[k]);
  const [rmaNumber, orderId, orderNumber, customerName, itemMasterId, warehouseCode, binLocation, condition, reasonCode] =
    ['rmaNumber', 'orderId', 'orderNumber', 'customerName', 'itemMasterId', 'warehouseCode', 'binLocation', 'condition', 'reasonCode'].map(text);
  const notes = String(body?.notes ?? '').trim();
  const quantityReturned = body?.quantityReturned;

  if (!customerName || !itemMasterId || !warehouseCode || !binLocation || !condition || !reasonCode || quantityReturned === undefined || quantityReturned === null || quantityReturned === '') {
    return NextResponse.json({ error: 'Customer, Product Item, Warehouse, Bin, Quantity (>0), Condition, and Reason Code are required.' }, { status: 400 });
  }
  const fieldError =
    textError(customerName, 'Customer', { min: 2, max: 200 }) ||
    textError(itemMasterId, 'Product Item', { max: 100 }) ||
    textError(warehouseCode, 'Warehouse', { max: 50 }) ||
    textError(binLocation, 'Bin', { max: 30 }) ||
    intError(quantityReturned, 'Quantity Returned', 1, 1_000_000) ||
    ((RETURN_CONDITIONS as readonly string[]).includes(condition) ? null : 'Condition must be RESTOCKABLE or DAMAGED_WRITE_OFF.') ||
    textError(reasonCode, 'Reason Code', { max: 200 }) ||
    textError(notes, 'Notes', { required: false, max: 2000 }) ||
    textError(rmaNumber, 'RMA Number', { required: false, max: 50 }) ||
    textError(orderId, 'Order', { required: false, max: 100 }) ||
    textError(orderNumber, 'Order Number', { required: false, max: 50 });
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
  const qty = Number(quantityReturned);

  const newReturn = await processRmaReturn({
    rmaNumber: rmaNumber || undefined,
    orderId: orderId || undefined,
    orderNumber: orderNumber || undefined,
    customerName,
    itemMasterId,
    warehouseCode,
    binLocation,
    quantityReturned: qty,
    condition: condition as (typeof RETURN_CONDITIONS)[number],
    reasonCode,
    notes,
    operatorEmail: user.email,
    operatorId: user.id,
  });

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: `RMA_RETURN_${condition}`,
    module: 'WAREHOUSE_OPERATIONS',
    targetId: newReturn.id,
    payloadJson: {
      rmaNumber: newReturn.rmaNumber,
      sku: newReturn.sku,
      condition,
      quantityReturned: qty,
      warehouseCode: newReturn.warehouseCode,
      binLocation: newReturn.binLocation,
    },
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: `RMA Return '${newReturn.rmaNumber}' processed successfully! ${condition === 'RESTOCKABLE' ? `+${qty} units restored to pickable stock.` : `-${qty} units isolated for damaged write-off.`}`,
    rmaReturn: newReturn,
  });
}
