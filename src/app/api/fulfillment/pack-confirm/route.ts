import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { confirmOrderPacking } from '@/lib/orders';
import { logAuditEvent } from '@/lib/audit';
import { cleanText, textError } from '@/lib/validation';

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userRole = (session.user as any).role;
    if (userRole !== 'PLATFORM_OWNER' && userRole !== 'VENDOR') {
      return NextResponse.json({ error: 'Unauthorized: Warehouse or Platform Owner access required.' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';
    const packageType = cleanText(body?.packageType);
    const grossWeightKg = body?.grossWeightKg;
    const courierName = cleanText(body?.courierName) || undefined;

    if (!orderId || !packageType || typeof grossWeightKg !== 'number') {
      return NextResponse.json({ error: 'Order ID, package type, and valid gross weight in kg are required' }, { status: 400 });
    }
    const fieldError =
      (orderId.length > 100 ? 'Invalid order ID.' : null) ||
      textError(packageType, 'Package type', { max: 100 }) ||
      (!Number.isFinite(grossWeightKg) || grossWeightKg <= 0 || grossWeightKg > 1000 ? 'Gross weight must be more than 0 and at most 1000 kg.' : null) ||
      textError(courierName || '', 'Courier', { required: false, max: 60 });
    if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

    const operatorEmail = session.user.email || 'warehouse.operator@logiqon.com';

    const result = await confirmOrderPacking(
      orderId,
      {
        packageType,
        grossWeightKg,
        courierName,
      },
      operatorEmail
    );

    if (!result.success || !result.order) {
      return NextResponse.json({ error: result.message }, { status: 400 });
    }

    logAuditEvent({
      userId: (session.user as any).id || 'usr_wh_operator',
      role: ((session.user as any).role as any) || 'VENDOR',
      action: 'ORDER_PACK_CONFIRM',
      module: 'WAREHOUSE_OPERATIONS',
      targetId: result.order.id,
      payloadJson: {
        orderNumber: result.order.orderNumber,
        packageType,
        grossWeightKg,
        trackingNumber: result.order.packageDetails?.trackingNumber,
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: result.message,
      order: result.order,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to confirm order packing' }, { status: 500 });
  }
}
