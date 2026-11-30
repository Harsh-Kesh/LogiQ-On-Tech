import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { WarrantyStatus } from '@prisma/client';
import { cleanText, textError } from '@/lib/validation';

const MIN_START = '2000-01-01';
// Start date is a calendar date (YYYY-MM-DD) between 2000 and one year from today.
function startDateError(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Start date must be a date (YYYY-MM-DD).';
  const d = new Date(`${value}T00:00:00Z`);
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return 'Invalid date';
  const max = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  if (value < MIN_START || value > max) return `Start date must be between ${MIN_START} and ${max}.`;
  return null;
}

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if ((session?.user as any)?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const { action, startDate } = body || {};
  if (action !== 'close' && action !== 'set_start_date') {
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  }
  if (body.reason !== undefined && body.reason !== null && typeof body.reason !== 'string') {
    return NextResponse.json({ error: 'Reason must be text.' }, { status: 400 });
  }
  const reason = cleanText(body.reason);
  const actorEmail = (session?.user as any)?.email || 'owner';

  const record = await prisma.warrantyRecord.findUnique({ where: { id: params.id } });
  if (!record) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  if (action === 'close') {
    if (!reason) {
      return NextResponse.json({ error: 'A reason is required to close a warranty' }, { status: 400 });
    }
    const reasonError = textError(reason, 'Reason', { min: 5, max: 500 });
    if (reasonError) return NextResponse.json({ error: reasonError }, { status: 400 });
    const updated = await prisma.warrantyRecord.update({
      where: { id: params.id },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedBy: actorEmail,
        overrideReason: reason,
        overriddenBy: actorEmail,
      },
    });
    return NextResponse.json({ success: true, status: updated.status });
  }

  if (action === 'set_start_date') {
    if (!startDate) {
      return NextResponse.json({ error: 'startDate is required' }, { status: 400 });
    }
    if (!reason) {
      return NextResponse.json({ error: 'A reason is required to override the start date' }, { status: 400 });
    }
    const fieldError = startDateError(startDate) || textError(reason, 'Reason', { min: 5, max: 500 });
    if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });

    const newStart = new Date(startDate);

    const newExpiry = new Date(newStart);
    newExpiry.setMonth(newExpiry.getMonth() + record.warrantyPeriodMonths);
    const remainingDays = Math.ceil((newExpiry.getTime() - Date.now()) / 86_400_000);

    let newStatus: WarrantyStatus = 'ACTIVE';
    if (remainingDays < 0) newStatus = 'EXPIRED';
    else if (remainingDays <= 30) newStatus = 'EXPIRING_SOON';
    else if (remainingDays <= 180) newStatus = 'FINAL_SIX_MONTHS';

    const updated = await prisma.warrantyRecord.update({
      where: { id: params.id },
      data: {
        warrantyStartDate: newStart,
        warrantyStartRule: 'INSTALLATION_DATE',
        warrantyExpiryDate: newExpiry,
        remainingDays,
        status: newStatus,
        overrideReason: reason,
        overriddenBy: actorEmail,
      },
    });

    return NextResponse.json({
      success: true,
      warrantyStartDate: updated.warrantyStartDate,
      warrantyExpiryDate: updated.warrantyExpiryDate,
      remainingDays: updated.remainingDays,
      status: updated.status,
    });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
