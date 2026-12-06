import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { cleanText, personNameError, emailError, validatePasswordPolicy } from '@/lib/validation';

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as any)?.role;

  if (!session?.user || role !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
  }

  const dbUsers = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      fullName: true,
      role: true,
      isSuspended: true,
      mfaEnabled: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ users: dbUsers });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const adminRole = (session?.user as any)?.role;
  const adminId = (session?.user as any)?.id || 'usr_admin_01';

  if (!session?.user || adminRole !== 'PLATFORM_OWNER') {
    return NextResponse.json({ error: 'Unauthorized: Admin access required.' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const { fullName: rawFullName, email, password, role } = body || {};

  if (!rawFullName || !email || !password || !role) {
    return NextResponse.json({ error: 'All fields (fullName, email, password, role) are required.' }, { status: 400 });
  }
  if (typeof rawFullName !== 'string' || typeof email !== 'string' || typeof password !== 'string' || typeof role !== 'string') {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const fullName = cleanText(rawFullName);
  const emailClean = email.toLowerCase().trim();
  const pw = validatePasswordPolicy(password);
  const fieldError =
    personNameError(fullName, 'Full name') ||
    emailError(emailClean) ||
    (password.length > 128 ? 'Password must be 128 characters or fewer.' : null) ||
    (pw.valid ? null : pw.errors[0]) ||
    ((Object.values(UserRole) as string[]).includes(role) ? null : 'Invalid role.');
  if (fieldError) return NextResponse.json({ error: fieldError }, { status: 400 });
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await prisma.user.findUnique({ where: { email: emailClean } });
  if (existing) {
    return NextResponse.json({ error: 'User with this email already exists.' }, { status: 400 });
  }

  const newUser = await prisma.user.create({
    data: {
      email: emailClean,
      fullName,
      role: role as UserRole,
      passwordHash,
    },
    select: { id: true, email: true, fullName: true, role: true, isSuspended: true, mfaEnabled: true, createdAt: true }, // never return the hash or TOTP secret
  });

  // Create vendor sub-record with PENDING status so vendor fills details in portal
  if (role === 'VENDOR') {
    await prisma.vendor.create({
      data: {
        userId: newUser.id,
        companyName: `${fullName} Logistics`,
        abnAcn: `51 ${Math.floor(10000000 + Math.random() * 90000000)}`,
        status: 'PENDING',
      },
    }).catch(() => {});
  }

  await logAuditEvent({
    userId: adminId,
    role: adminRole,
    action: 'USER_CREATED_BY_ADMIN',
    module: 'GOVERNANCE',
    payloadJson: { targetEmail: emailClean, targetRole: role, targetUserId: newUser.id },
  }).catch(() => {});

  return NextResponse.json({ success: true, user: newUser });
}
