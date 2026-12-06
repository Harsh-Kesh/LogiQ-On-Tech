import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const PAGE = 100;

/**
 * Audit events, newest first, filtered in the database (not in the browser), so a search
 * covers the whole history. Query: q (text), module, before (ISO time of the last row
 * already shown, for "Load older").
 */
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user || (session.user as any).role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized: Platform Owner permission required' }, { status: 403 });
  }

  const params = new URL(req.url).searchParams;
  const q = (params.get('q') || '').trim().slice(0, 100);
  const moduleName = (params.get('module') || '').trim().slice(0, 50);
  const before = params.get('before');
  const beforeDate = before ? new Date(before) : null;

  const where: any = {};
  if (moduleName && moduleName !== 'ALL') where.module = moduleName;
  if (beforeDate && !Number.isNaN(beforeDate.getTime())) where.timestamp = { lt: beforeDate };
  if (q) {
    const has = { contains: q, mode: 'insensitive' as const };
    where.OR = [
      { action: has },
      { module: has },
      { targetId: has },
      { payloadJson: has },
      { user: { email: has } },
      { user: { fullName: has } },
    ];
  }

  try {
    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { timestamp: 'desc' },
      take: PAGE + 1,
      include: { user: { select: { email: true, fullName: true } } },
    });
    const hasMore = logs.length > PAGE;
    const page = hasMore ? logs.slice(0, PAGE) : logs;
    return NextResponse.json({
      logs: page,
      nextBefore: hasMore ? page[page.length - 1].timestamp.toISOString() : null,
    });
  } catch (e: any) {
    console.error('Audit log query failed:', e.message);
    return NextResponse.json({ error: 'Audit logs could not be loaded. Try again.' }, { status: 500 });
  }
}
