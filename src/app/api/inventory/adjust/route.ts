import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { applyStockMovement } from '@/lib/stock-adjust';
import { isVendorApproved } from '@/lib/api-auth';
import { cleanText, textError, intError } from '@/lib/validation';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;

  if (!user || (user.role !== 'PLATFORM_OWNER' && user.role !== 'VENDOR')) {
    return NextResponse.json({ error: 'Unauthorized: Platform Owner or Vendor access required.' }, { status: 403 });
  }
  if (!(await isVendorApproved(user))) {
    return NextResponse.json({ error: 'Your vendor registration must be approved by the Platform Owner before you can adjust stock.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  const { itemMasterId, warehouseCode, movementType, quantity } = body;
  const referenceNumber = cleanText(body.referenceNumber);
  const reasonCode = cleanText(body.reasonCode);

  const fieldError =
    textError(typeof itemMasterId === 'string' ? itemMasterId.trim() : '', 'Item', { max: 100 }) ||
    textError(typeof warehouseCode === 'string' ? warehouseCode.trim() : '', 'Warehouse', { max: 50 }) ||
    (typeof movementType === 'string' ? null : 'Movement Type is required.') ||
    intError(quantity, 'Quantity', 1, 1_000_000) ||
    textError(reasonCode, 'Reason', { max: 200 }) ||
    textError(referenceNumber, 'Reference Number', { required: false, max: 50 });
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

  const result = await applyStockMovement(user, { itemMasterId: itemMasterId.trim(), warehouseCode: warehouseCode.trim(), movementType, quantity: Number(quantity), referenceNumber: referenceNumber || undefined, reasonCode });

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ success: true, message: result.message, ledgerEntry: result.ledgerEntry });
}
