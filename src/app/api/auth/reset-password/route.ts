import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { logAuditEvent } from '@/lib/audit';
import {
  generatePasswordResetOtp,
  verifyPasswordResetOtp,
  updateRuntimeUserPassword,
  isUserRegistered,
} from '@/lib/auth';
import { emailError, validatePasswordPolicy } from '@/lib/validation';
import { renderEmailShell, sendTransactionalEmail } from '@/lib/email';

// Same reply whether or not the account exists, so the form can't be used to find accounts.
const OTP_SENT = 'If an account exists for this email, a 6-digit code is on its way. It expires in 15 minutes.';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
    const { action } = body;
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const otpCode = typeof body.otpCode === 'string' ? body.otpCode.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (emailError(email)) {
      return NextResponse.json({ error: 'A valid account email address is required' }, { status: 400 });
    }

    const emailClean = email.toLowerCase();

    // PHASE 1: Request Password Reset OTP Code
    if (action === 'REQUEST_OTP') {
      const userExists = await isUserRegistered(emailClean);

      if (!userExists) {
        return NextResponse.json({ success: true, message: OTP_SENT });
      }

      const otpCode = await generatePasswordResetOtp(emailClean);
      const sent = await sendTransactionalEmail({
        to: emailClean,
        subject: 'Your LogiQ-On Tech password reset code',
        sensitive: true,
        html: renderEmailShell({
          eyebrow: 'Password reset',
          heading: 'Your password reset code',
          bodyHtml: `<p>Use this code to reset your console password:</p>
            <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0;color:#0b0a12">${otpCode}</p>
            <p style="color:#55536a;font-size:13px">It expires within 15 minutes. If you didn't ask for a reset, ignore this email: your password stays the same.</p>`,
        }),
      }).catch((e: any) => {
        console.error('Password reset email failed:', e?.message);
        return { success: false };
      });
      if (!sent.success) {
        return NextResponse.json({ error: 'We could not send the code right now. Try again in a few minutes.' }, { status: 503 });
      }

      await logAuditEvent({
        action: 'PASSWORD_RESET_OTP_SENT',
        module: 'GOVERNANCE',
        payloadJson: { email: emailClean },
      }).catch(() => {});

      return NextResponse.json({ success: true, message: OTP_SENT });
    }

    // PHASE 2: Verify OTP Code & Set New Password
    if (action === 'VERIFY_AND_RESET') {
      if (!/^\d{6}$/.test(otpCode)) {
        return NextResponse.json({ error: 'Please enter a valid 6-digit OTP verification code' }, { status: 400 });
      }

      if (!newPassword) {
        return NextResponse.json({ error: 'New password is required' }, { status: 400 });
      }
      // bcrypt only uses the first 72 bytes; cap length so huge bodies can't be hashed.
      if (newPassword.length > 128) {
        return NextResponse.json({ error: 'Password must be 128 characters or fewer.' }, { status: 400 });
      }

      const passwordCheck = validatePasswordPolicy(newPassword);
      if (!passwordCheck.valid) {
        return NextResponse.json(
          { error: `Password policy violation: ${passwordCheck.errors.join('. ')}` },
          { status: 400 }
        );
      }

      // Verify OTP Code
      const isOtpValid = await verifyPasswordResetOtp(emailClean, otpCode);
      if (!isOtpValid) {
        return NextResponse.json({ error: 'Invalid or expired 6-digit OTP verification code. Please request a new code.' }, { status: 400 });
      }

      const newPasswordHash = await bcrypt.hash(newPassword, 10);
      await updateRuntimeUserPassword(emailClean, newPasswordHash);

      const dbUser = await prisma.user.findUnique({ where: { email: emailClean } });
      if (dbUser) {
        await logAuditEvent({
          userId: dbUser.id,
          role: dbUser.role,
          action: 'PASSWORD_RESET_SUCCESS',
          module: 'GOVERNANCE',
          payloadJson: { email: emailClean },
        }).catch(() => {});
      }

      return NextResponse.json({
        success: true,
        message: 'Password reset successfully! You can now log in with your new password.',
      });
    }

    return NextResponse.json({ error: 'Invalid reset action specified' }, { status: 400 });
  } catch (error: any) {
    console.error('❌ Password reset API error:', error);
    return NextResponse.json({ error: 'Failed to process password reset request' }, { status: 500 });
  }
}
