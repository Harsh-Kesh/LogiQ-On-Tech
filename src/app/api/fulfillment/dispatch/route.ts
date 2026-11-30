import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { dispatchOutboundOrder } from '@/lib/orders';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError, personNameError } from '@/lib/validation';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || (user.role !== 'PLATFORM_OWNER' && user.role !== 'VENDOR')) {
    return NextResponse.json({ error: 'Unauthorized: Admin or Warehouse operator access required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';
  const manifestId = cleanText(body?.manifestId) || undefined;
  const driverName = cleanText(body?.driverName) || undefined;
  const vehicleReg = cleanText(body?.vehicleReg).toUpperCase() || undefined;
  const notes = String(body?.notes ?? '').trim() || undefined;

  if (!orderId) {
    return NextResponse.json({ error: 'Order ID is required for carrier dispatch release.' }, { status: 400 });
  }
  const fieldError =
    (orderId.length > 100 ? 'Invalid order ID.' : null) ||
    textError(manifestId || '', 'Manifest ID', { required: false, max: 60 }) ||
    (driverName ? personNameError(driverName, 'Driver name') : null) ||
    (vehicleReg && !/^[A-Z0-9][A-Z0-9 -]{1,9}$/.test(vehicleReg) ? 'Vehicle registration must be 2–10 letters, digits, spaces or hyphens.' : null) ||
    textError(notes || '', 'Notes', { required: false, max: 1000 });
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const result = await dispatchOutboundOrder(
    orderId,
    {
      manifestId,
      driverName,
      vehicleReg,
      notes,
    },
    user.email || 'operator@logiqon.com'
  );

  if (!result.success) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'ORDER_DISPATCH_RELEASE',
    module: 'WAREHOUSE_OPERATIONS',
    targetId: result.order?.id || orderId,
    payloadJson: {
      orderNumber: result.order?.orderNumber,
      manifestId: manifestId || 'AUTO_MANIFEST',
      driverName,
      warehouseCode: result.order?.warehouseCode,
    },
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: result.message,
    order: result.order,
  });
}
