import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// GET ?direction=sent      -> emails the platform sent (Orders Mailbox → Sent tab)
// GET ?direction=received  -> supplier invoice emails received (Accounts Mailbox page)
// no direction             -> everything (Traceability etc.)
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if ((session?.user as any)?.role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const parsedLimit = parseInt(searchParams.get('limit') || '100', 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 100;
  const direction = searchParams.get('direction');
  const where =
    direction === 'received' ? { mode: 'received' } :
    direction === 'sent' ? { mode: { not: 'received' } } :
    {};

  const emails = await prisma.emailLog.findMany({
    where,
    orderBy: { sentAt: 'desc' },
    take: limit,
    select: { id: true, to: true, cc: true, subject: true, sentAt: true, mode: true, orderId: true },
  });

  return NextResponse.json(emails);
}
