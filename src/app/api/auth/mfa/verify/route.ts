import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { verifyMfaToken } from '@/lib/mfa';
import { prisma } from '@/lib/prisma';
import { logAuditEvent } from '@/lib/audit';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const secret = typeof body?.secret === 'string' ? body.secret.trim() : '';

    if (!token || !secret) {
      return NextResponse.json({ error: 'Token and secret are required' }, { status: 400 });
    }
    if (!/^\d{6}$/.test(token)) {
      return NextResponse.json({ error: 'Enter the 6-digit code from your authenticator app.' }, { status: 400 });
    }
    // Secrets come from /api/auth/mfa/setup: 20 base32 characters. Reject anything else.
    if (!/^[A-Z2-7]{16,64}$/.test(secret)) {
      return NextResponse.json({ error: 'Invalid MFA secret. Restart enrolment.' }, { status: 400 });
    }

    const isValid = verifyMfaToken(token, secret);

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid 6-digit OTP token. Please check your Google Authenticator app and try again.' }, { status: 400 });
    }

    const userId = (session.user as any).id;

    await prisma.user.update({
      where: { id: userId },
      data: {
        mfaEnabled: true,
        mfaSecret: secret,
      },
    });

    await logAuditEvent({
      userId: userId || 'usr_unknown',
      role: (session.user as any).role || 'VENDOR',
      action: 'MFA_ENROLLED_SUCCESS',
      module: 'GOVERNANCE',
      payloadJson: { email: session.user.email, mfaEnabled: true },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: 'MFA enrolment successful! Staff account is now secured with 2FA.',
    });
  } catch (error: any) {
    console.error('MFA verify route error:', error);
    return NextResponse.json({ error: error.message || 'Error processing MFA verification' }, { status: 500 });
  }
}
