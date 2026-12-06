export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';
import { renderEmailShell, sendTransactionalEmail } from '@/lib/email';
import { escapeHtml } from '@/lib/mail-helpers';
import { emailError, validatePasswordPolicy } from '@/lib/validation';

const SIGN_IN_ACTIONS = ['USER_LOGIN_SUCCESS', 'USER_LOGIN_FAILED', 'USER_LOGIN_BLOCKED'];

async function currentUser() {
  const session = await getServerSession(authOptions);
  const id = (session?.user as any)?.id as string | undefined;
  if (!id || !(session?.user as any)?.role) return null;
  return prisma.user.findUnique({ where: { id } });
}

/** The signed-in user's own profile and recent sign-in activity. */
export async function GET() {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Sign in to see your account.' }, { status: 401 });
    const activity = await prisma.auditLog.findMany({
      where: { action: { in: SIGN_IN_ACTIONS }, OR: [{ userId: user.id }, { targetId: user.email }] },
      orderBy: { timestamp: 'desc' },
      take: 10,
      select: { id: true, action: true, timestamp: true },
    });
    return NextResponse.json({
      profile: {
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        mfaEnabled: Boolean(user.mfaEnabled && user.mfaSecret),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      activity,
    });
  } catch (e: any) {
    console.error('[account GET]', e?.message);
    return NextResponse.json({ error: 'Your account could not be loaded.' }, { status: 500 });
  }
}

/**
 * Update your own name, email or password. Email and password changes need the current
 * password. A password change signs out every session, this one included (see passwordVersion).
 */
export async function PATCH(req: Request) {
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: 'Sign in to change your account.' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : undefined;
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : undefined;
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : undefined;

    const data: Prisma.UserUpdateInput = {};
    const errors: Record<string, string> = {};

    if (fullName !== undefined && fullName !== user.fullName) {
      if (fullName.length < 2 || fullName.length > 80) errors.fullName = 'Use 2 to 80 characters.';
      else data.fullName = fullName;
    }
    const emailChanging = email !== undefined && email !== user.email;
    if (emailChanging) {
      const err = emailError(email!);
      if (err) errors.email = err;
      else data.email = email;
    }
    if (newPassword !== undefined) {
      const policy = validatePasswordPolicy(newPassword);
      if (!policy.valid) errors.newPassword = policy.errors[0];
      else if (newPassword.length > 128) errors.newPassword = 'Use 128 characters or fewer.';
    }
    if ((emailChanging || newPassword !== undefined) && !errors.email && !errors.newPassword) {
      if (!currentPassword || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
        errors.currentPassword = 'Your current password is not right.';
      } else if (newPassword !== undefined) {
        if (await bcrypt.compare(newPassword, user.passwordHash)) errors.newPassword = 'Choose a password you are not using now.';
        else data.passwordHash = await bcrypt.hash(newPassword, 10);
      }
    }
    if (Object.keys(errors).length) {
      return NextResponse.json({ error: Object.values(errors)[0], fieldErrors: errors }, { status: 400 });
    }
    if (!Object.keys(data).length) return NextResponse.json({ ok: true, changed: [] });

    try {
      await prisma.user.update({ where: { id: user.id }, data });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return NextResponse.json({ error: 'Another account already uses that email.', fieldErrors: { email: 'Another account already uses that email.' } }, { status: 409 });
      }
      throw e;
    }

    const changed = [data.fullName && 'name', data.email && 'email', data.passwordHash && 'password'].filter(Boolean) as string[];
    await logAuditEvent({
      userId: user.id,
      role: user.role,
      action: data.passwordHash ? 'PASSWORD_CHANGED' : data.email ? 'EMAIL_CHANGED' : 'PROFILE_UPDATED',
      module: 'GOVERNANCE',
      targetId: user.id,
      payloadJson: { changed, ...(data.email ? { from: user.email, to: data.email } : {}) },
    });

    // Tell the old address about an email or password change, so a hijack doesn't go unnoticed.
    if (data.email || data.passwordHash) {
      const what = data.email ? `your sign-in email was changed to <strong>${escapeHtml(String(data.email))}</strong>` : 'your password was changed';
      await sendTransactionalEmail({
        to: user.email,
        subject: 'Your LogiQ-On Tech console account was changed',
        html: renderEmailShell({
          eyebrow: 'Account security',
          heading: 'Your console account was changed',
          tone: 'warning',
          bodyHtml: `<p>Hi ${escapeHtml(user.fullName)},</p>
            <p>On ${new Date().toLocaleString('en-AU', { timeZone: 'Australia/Melbourne' })} (Melbourne time), ${what}.</p>
            <p style="color:#55536a;font-size:13px">If this wasn't you, reset your password straight away from the sign-in page.</p>`,
        }),
      }).catch((e: any) => console.error('[account] change notice failed:', e?.message));
    }

    return NextResponse.json({ ok: true, changed });
  } catch (e: any) {
    console.error('[account PATCH]', e?.message);
    return NextResponse.json({ error: 'Your changes could not be saved. Try again.' }, { status: 500 });
  }
}
