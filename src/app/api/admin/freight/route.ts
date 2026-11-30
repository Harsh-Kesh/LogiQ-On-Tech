import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getFreightSetting, saveFreightSetting } from '@/lib/freight';
import { logAuditEvent } from '@/lib/audit';

export const dynamic = 'force-dynamic';

async function owner() {
  const session = await getServerSession(authOptions);
  return (session?.user as any)?.role === 'PLATFORM_OWNER' ? session : null;
}

export async function GET() {
  if (!(await owner())) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  return NextResponse.json(await getFreightSetting());
}

// PUT { amountExGst?: number, waiveNextOrder?: boolean }
export async function PUT(req: Request) {
  const session = await owner();
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const patch: { amountExGst?: number; waiveNextOrder?: boolean } = {};
  if (body.amountExGst !== undefined) {
    const n = Number(body.amountExGst);
    if (!Number.isFinite(n) || n < 0 || n > 10000) {
      return NextResponse.json({ error: 'Freight must be a number between 0 and 10000.' }, { status: 400 });
    }
    patch.amountExGst = Math.round(n * 100) / 100;
  }
  if (body.waiveNextOrder !== undefined) patch.waiveNextOrder = Boolean(body.waiveNextOrder);

  const saved = await saveFreightSetting(patch);
  await logAuditEvent({
    userId: (session.user as any)?.id,
    role: 'PLATFORM_OWNER',
    action: 'FREIGHT_SETTING_UPDATED',
    module: 'GOVERNANCE',
    targetId: 'freight',
    payloadJson: saved,
  }).catch(() => {});
  return NextResponse.json(saved);
}
