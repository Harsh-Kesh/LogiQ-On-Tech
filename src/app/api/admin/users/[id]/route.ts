import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';
import { UserRole } from '@prisma/client';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const adminRole = (session?.user as any)?.role;
  const adminId = (session?.user as any)?.id || 'usr_admin_01';

  if (!session?.user || adminRole !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
  }

  const userId = params.id;
  const body = await req.json().catch(() => null);
  const { isSuspended, role } = body || {};

  if (isSuspended !== undefined && typeof isSuspended !== 'boolean') {
    return NextResponse.json({ error: 'isSuspended must be true or false.' }, { status: 400 });
  }
  if (role !== undefined && (typeof role !== 'string' || !(Object.values(UserRole) as string[]).includes(role))) {
    return NextResponse.json({ error: 'Invalid role.' }, { status: 400 });
  }
  if (isSuspended === undefined && role === undefined) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  // An owner can't suspend or demote their own account: that locks a sole owner out.
  if (userId === (session.user as any).id && (isSuspended === true || (role && role !== 'PLATFORM_OWNER'))) {
    return NextResponse.json({ error: 'You cannot suspend or change the role of your own account.' }, { status: 400 });
  }

  const updateData: any = {};
  if (typeof isSuspended === 'boolean') updateData.isSuspended = isSuspended;
  if (role) updateData.role = role as UserRole;

  let updatedUser;
  try {
    updatedUser = await prisma.user.update({ where: { id: userId }, data: updateData, select: { id: true, email: true, fullName: true, role: true, isSuspended: true, mfaEnabled: true, createdAt: true } });
  } catch {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  if (typeof isSuspended === 'boolean') {
    await logAuditEvent({
      userId: adminId,
      role: adminRole,
      action: isSuspended ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED',
      module: 'GOVERNANCE',
      payloadJson: { targetUserId: userId, targetEmail: updatedUser.email, isSuspended },
    }).catch(() => {});
  }

  if (role) {
    await logAuditEvent({
      userId: adminId,
      role: adminRole,
      action: 'USER_ROLE_CHANGED',
      module: 'GOVERNANCE',
      payloadJson: { targetUserId: userId, targetEmail: updatedUser.email, newRole: role },
    }).catch(() => {});
  }

  return NextResponse.json({ success: true, user: updatedUser });
}
