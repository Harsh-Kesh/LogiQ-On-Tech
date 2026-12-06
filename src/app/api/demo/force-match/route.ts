// Owner override for orders stuck at MATCH_EXCEPTION, MATCHED or INVOICE_RECEIVED.
// Accepts the supplier invoice as it is (the amount is never rewritten), then runs the
// remaining steps: match → bill → dispatch (dispatch only if tracking is already known).
// With no supplier invoice on file it records a placeholder at the PO (cost) total.

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { advanceAfterInvoice } from '@/lib/dispatch';
import { computeSupplierPoTotal } from '@/lib/po-total';

const ELIGIBLE = new Set(['MATCH_EXCEPTION', 'MATCHED', 'INVOICE_RECEIVED']);

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as any)?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { storefrontOrderId } = await req.json().catch(() => ({}));
  if (typeof storefrontOrderId !== 'string' || !storefrontOrderId) {
    return NextResponse.json({ error: 'storefrontOrderId required' }, { status: 400 });
  }

  const sfOrder = await prisma.storefrontOrder.findUnique({ where: { id: storefrontOrderId }, include: { items: true } });
  if (!sfOrder) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

  if (!ELIGIBLE.has(sfOrder.status)) {
    return NextResponse.json(
      { error: `Force match is not applicable for status ${sfOrder.status}. Expected: ${[...ELIGIBLE].join(', ')}` },
      { status: 422 }
    );
  }

  // Find existing supplier invoice or create one that exactly matches the PO total
  let suppInv = await prisma.supplierInvoice.findFirst({
    where: {
      OR: [
        { linkedPoNumber: sfOrder.myobPoNumber || '' },
        { linkedPoNumber: sfOrder.orderNumber },
      ],
    },
    orderBy: { createdAt: 'desc' },
  });

  if (!suppInv) {
    const po = await computeSupplierPoTotal(
      sfOrder.items.map((i) => ({ itemCode: i.itemCode, quantity: i.quantity, taxPercent: i.taxPercent }))
    );
    suppInv = await prisma.supplierInvoice.create({
      data: {
        vendorInvoiceNumber: `OVERRIDE-${sfOrder.orderNumber}`,
        invoiceDate: new Date(),
        dueDate: new Date(Date.now() + 30 * 86_400_000),
        vendorName: 'Supplier (owner override, no invoice on file)',
        linkedPoNumber: sfOrder.myobPoNumber || sfOrder.orderNumber,
        currency: 'AUD',
        invoiceAmount: po.total,
        status: 'SUBMITTED',
      },
    });
  }

  // Reset order to INVOICE_RECEIVED so runThreeWayMatch can progress it cleanly
  await prisma.storefrontOrder.update({
    where: { id: storefrontOrderId },
    data: {
      status: 'INVOICE_RECEIVED',
      supplierInvoiceReceivedAt: sfOrder.supplierInvoiceReceivedAt || new Date(),
      threeWayMatchResult: null,
      threeWayMatchNotes: null,
    },
  });

  // "Force Through" runs every remaining step at once: match → bill → dispatch
  // (dispatch only if a tracking number is already on the order).
  const matchResult = await advanceAfterInvoice(storefrontOrderId, suppInv.id, { force: true });

  const updatedOrder = await prisma.storefrontOrder.findUnique({ where: { id: storefrontOrderId } });

  return NextResponse.json({
    success: true,
    matched: matchResult.matched,
    notes: matchResult.notes,
    orderStatus: updatedOrder?.status,
    invoiceId: suppInv.id,
    invoiceNumber: suppInv.vendorInvoiceNumber,
  });
}
