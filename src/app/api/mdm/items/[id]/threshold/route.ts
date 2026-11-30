import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { updateItemThreshold } from '@/lib/products';
import { logAuditEvent } from '@/lib/audit';
import { intError } from '@/lib/validation';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || (user.role !== 'PLATFORM_OWNER' && user.role !== 'VENDOR')) {
    return NextResponse.json({ error: 'Unauthorized: Admin, Warehouse, or MDM role required.' }, { status: 403 });
  }

  const productId = params.id;
  const body = await req.json().catch(() => null);
  const { lowStockThreshold, reorderQuantity } = body || {};

  const fieldError =
    intError(lowStockThreshold, 'Low stock threshold', 0, 1_000_000) ||
    (reorderQuantity === undefined || reorderQuantity === null || reorderQuantity === ''
      ? null
      : intError(reorderQuantity, 'Reorder quantity', 1, 1_000_000));
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const threshold = Number(lowStockThreshold);
  const reorderQty = reorderQuantity === undefined || reorderQuantity === null || reorderQuantity === '' ? 50 : Number(reorderQuantity);

  const updatedProduct = await updateItemThreshold(productId, threshold, reorderQty);

  if (!updatedProduct) {
    return NextResponse.json({ error: `Product item '${productId}' not found.` }, { status: 404 });
  }

  await logAuditEvent({
    userId: user.id,
    role: user.role,
    action: 'UPDATE_ITEM_SAFETY_THRESHOLD',
    module: 'MASTER_DATA_MDM',
    targetId: updatedProduct.id,
    payloadJson: {
      sku: updatedProduct.sku,
      lowStockThreshold: threshold,
      reorderQuantity: reorderQty,
    },
  }).catch(() => {});

  return NextResponse.json({
    success: true,
    message: `Safety stock threshold for '${updatedProduct.itemName}' (${updatedProduct.sku}) updated to ${threshold} units!`,
    product: updatedProduct,
  });
}
