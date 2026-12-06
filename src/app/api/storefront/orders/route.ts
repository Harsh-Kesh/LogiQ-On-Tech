import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { demoToolsEnabled } from '@/lib/demo-tools';

export async function GET() {
  const session = await getServerSession(authOptions);
  // Customer names, emails and addresses: platform owner only.
  if ((session?.user as any)?.role !== 'PLATFORM_OWNER') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const orders = await prisma.storefrontOrder.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      items: { orderBy: { itemCode: 'asc' } },
      salesOrder: { select: { salesOrderNumber: true, status: true } },
    },
  });

  return NextResponse.json(orders, { headers: { 'x-demo-tools': demoToolsEnabled() ? '1' : '0' } });
}
