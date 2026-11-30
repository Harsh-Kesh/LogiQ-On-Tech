// Owner action for a BILL_CREATED order whose supplier invoice had no (readable) tracking
// number: enter it here to email the customer and mark the order dispatched.
// POST { trackingNumber, carrier?, dispatchDate? (YYYY-MM-DD) }

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { z } from 'zod';
import { authOptions } from '@/lib/auth';
import { dispatchOrder } from '@/lib/dispatch';
import { CARRIERS, normalizeCarrier } from '@/lib/carriers';

const DAY = 86_400_000;

/** YYYY-MM-DD that is a real calendar date, not in the future (1-day timezone slack) and within the last year. */
function pastDateError(ymd: string, label: string): string | null {
  const d = new Date(`${ymd}T00:00:00Z`);
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== ymd) return `${label} must be a valid date.`;
  if (d.getTime() > Date.now() + DAY) return `${label} cannot be in the future.`;
  if (d.getTime() < Date.now() - 365 * DAY) return `${label} cannot be more than a year ago.`;
  return null;
}

const Body = z.object({
  trackingNumber: z.string().trim().min(3).max(60),
  carrier: z.string().trim().max(60).optional(),
  dispatchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user as any;
  if (user?.role !== 'PLATFORM_OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const msg = field === 'dispatchDate' ? 'Dispatch date must be a valid date.'
      : field === 'carrier' ? 'Carrier is invalid.'
      : 'A tracking number (3–60 characters) is required.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  const { trackingNumber, dispatchDate } = parsed.data;
  if (!/^[A-Za-z0-9][A-Za-z0-9 \/-]*$/.test(trackingNumber)) {
    return NextResponse.json({ error: 'Tracking number can only contain letters, digits, spaces, / and -.' }, { status: 400 });
  }
  // Carrier is optional, but when given it must be one we know (key or label/alias text).
  const carrier = parsed.data.carrier ? normalizeCarrier(parsed.data.carrier) || undefined : undefined;
  if (carrier && !CARRIERS[carrier]) {
    return NextResponse.json({ error: `Unknown carrier "${parsed.data.carrier}". Choose one from the list.` }, { status: 400 });
  }
  const dateErr = dispatchDate ? pastDateError(dispatchDate, 'Dispatch date') : null;
  if (dateErr) return NextResponse.json({ error: dateErr }, { status: 400 });

  try {
    const result = await dispatchOrder(params.id, {
      trackingNumber,
      carrier,
      dispatchDate: dispatchDate ? new Date(dispatchDate) : undefined,
      actor: { userId: user.id, role: user.role },
    });
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Dispatch failed' }, { status: 422 });
  }
}
