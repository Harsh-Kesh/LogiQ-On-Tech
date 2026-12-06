'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Mail } from 'lucide-react';
import { emailError, validatePasswordPolicy } from '@/lib/validation';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import AuthShell, { AuthAlert } from '@/components/auth/AuthShell';

type FieldErrors = Partial<Record<'email' | 'otp' | 'password' | 'confirm', string>>;

const RULES: { label: string; ok: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', ok: (p) => p.length >= 8 },
  { label: 'Upper and lower case letters', ok: (p) => /[A-Z]/.test(p) && /[a-z]/.test(p) },
  { label: 'A number', ok: (p) => /[0-9]/.test(p) },
  { label: 'A symbol, such as ! @ # $', ok: (p) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(p) },
];

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const passwordResult = validatePasswordPolicy(newPassword);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const emailErr = emailError(email.trim());
    setFieldErrors({ email: emailErr || undefined });
    if (emailErr) return;
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REQUEST_OTP', email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'We could not send a code. Try again.');
      } else {
        setSuccess(data.message || 'Check your inbox for a 6-digit code.');
        setStep(2);
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const errs: FieldErrors = {
      otp: /^\d{6}$/.test(otpCode) ? undefined : 'Enter the 6-digit code from the email.',
      password: !newPassword
        ? 'Enter a new password.'
        : newPassword.length > 128
          ? 'Use 128 characters or fewer.'
          : passwordResult.valid ? undefined : passwordResult.errors[0],
      confirm: !confirmPassword ? 'Enter the new password again.' : newPassword !== confirmPassword ? "The passwords don't match." : undefined,
    };
    setFieldErrors(errs);
    if (errs.otp || errs.password || errs.confirm) return;
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'VERIFY_AND_RESET', email: email.trim(), otpCode, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'The password was not changed. Try again.');
      } else {
        setSuccess('Password changed. Taking you to sign in…');
        setTimeout(() => { window.location.href = '/auth/login'; }, 1500);
      }
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle={step === 1 ? "Enter your account email and we'll send you a 6-digit code." : `Enter the code sent to ${email.trim()} and choose a new password.`}
      footer={
        <>
          Remembered it?{' '}
          <Link href="/auth/login" className="font-semibold text-brand-700 hover:text-brand-800 hover:underline">
            Back to sign in
          </Link>
        </>
      }
    >
      <ol className="mb-6 flex items-center gap-2 text-sm font-medium" aria-label="Progress">
        {['Get a code', 'New password'].map((label, i) => {
          const n = (i + 1) as 1 | 2;
          const done = step > n;
          const current = step === n;
          return (
            <li key={label} className="flex items-center gap-2" aria-current={current ? 'step' : undefined}>
              {i > 0 && <span className="h-px w-6 bg-slate-300" aria-hidden="true" />}
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${
                  done ? 'bg-emerald-600 text-white' : current ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : n}
              </span>
              <span className={current ? 'text-ink' : 'text-slate-500'}>{label}</span>
            </li>
          );
        })}
      </ol>

      {error && <AuthAlert tone="error">{error}</AuthAlert>}
      {success && <AuthAlert tone="success">{success}</AuthAlert>}

      {step === 1 ? (
        <form onSubmit={handleRequestOtp} noValidate className="space-y-5">
          <Input
            label="Email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => email && setFieldErrors({ email: emailError(email.trim()) || undefined })}
            error={fieldErrors.email}
            leftIcon={<Mail className="h-4 w-4" />}
            className="min-h-[44px]"
          />
          <Button type="submit" size="lg" isLoading={loading} className="w-full">
            {loading ? 'Sending code…' : 'Send code'}
          </Button>
        </form>
      ) : (
        <form onSubmit={handleVerifyAndReset} noValidate className="space-y-5">
          <Input
            label="6-digit code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
            error={fieldErrors.otp}
            className="min-h-[44px] text-center font-mono text-lg tracking-[0.5em]"
          />
          <div>
            <Input
              label="New password"
              type="password"
              required
              maxLength={128}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              error={fieldErrors.password}
              className="min-h-[44px]"
            />
            <ul className="mt-3 grid gap-1.5 text-sm" aria-label="Password requirements">
              {RULES.map((r) => {
                const ok = r.ok(newPassword);
                return (
                  <li key={r.label} className={`flex items-center gap-2 ${ok ? 'text-emerald-700' : 'text-slate-500'}`}>
                    <Check className={`h-4 w-4 ${ok ? 'opacity-100' : 'opacity-30'}`} aria-hidden="true" />
                    {r.label}
                    <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <Input
            label="Confirm new password"
            type="password"
            required
            maxLength={128}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            onBlur={() => confirmPassword && setFieldErrors((p) => ({ ...p, confirm: confirmPassword !== newPassword ? "The passwords don't match." : undefined }))}
            error={fieldErrors.confirm}
            className="min-h-[44px]"
          />
          <Button type="submit" size="lg" isLoading={loading} className="w-full">
            {loading ? 'Changing password…' : 'Change password'}
          </Button>
          <button
            type="button"
            onClick={() => { setStep(1); setOtpCode(''); setError(''); setSuccess(''); }}
            className="w-full min-h-[44px] text-sm font-semibold text-slate-600 hover:text-ink"
          >
            Didn't get a code? Send it again
          </button>
        </form>
      )}
    </AuthShell>
  );
}
