'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Shield, KeyRound, AlertCircle, CheckCircle2, Eye, EyeOff, Send, Lock } from 'lucide-react';
import { emailError, validatePasswordPolicy } from '@/lib/validation';

type FieldErrors = Partial<Record<'email' | 'otp' | 'password' | 'confirm', string>>;
const inputBorder = (bad?: string) => (bad ? 'border-red-500' : 'border-slate-800');
const FieldError = ({ msg }: { msg?: string }) => (msg ? <p className="mt-1 text-[11px] font-semibold text-red-400">{msg}</p> : null);

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Password Policy live check
  const passwordResult = validatePasswordPolicy(newPassword);

  // Step 1: Request 6-Digit OTP Reset Code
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

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to request password reset code');
      } else {
        setSuccess('🎉 6-Digit Verification Code sent! Please check your email inbox.');
        setStep(2);
      }
    } catch (err: any) {
      setError('A network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP & Reset Password
  const handleVerifyAndReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const errs: FieldErrors = {
      otp: /^\d{6}$/.test(otpCode) ? undefined : 'Enter the 6-digit code from your email.',
      password: !newPassword
        ? 'New password is required.'
        : newPassword.length > 128
          ? 'Password must be 128 characters or fewer.'
          : passwordResult.valid ? undefined : passwordResult.errors[0],
      confirm: !confirmPassword ? 'Confirm your new password.' : newPassword !== confirmPassword ? 'Passwords do not match.' : undefined,
    };
    setFieldErrors(errs);
    if (errs.otp || errs.password || errs.confirm) return;
    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'VERIFY_AND_RESET',
          email: email.trim(),
          otpCode,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Password reset failed');
      } else {
        setSuccess('🎉 Password reset successfully! Redirecting to login portal...');
        setTimeout(() => {
          window.location.href = '/auth/login';
        }, 1500);
      }
    } catch (err: any) {
      setError('An error occurred while setting your new password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20 mb-3">
            <KeyRound className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Reset Account Password</h1>
          <p className="text-xs text-slate-400 font-mono mt-1">2-Step Email Verification OTP Reset</p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 mb-6 font-mono text-xs">
          <span className={`px-3 py-1 rounded-full font-bold ${step === 1 ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
            1. Request Code
          </span>
          <span className="text-slate-600">→</span>
          <span className={`px-3 py-1 rounded-full font-bold ${step === 2 ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}>
            2. Verify & Reset
          </span>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* STEP 1: Request Reset Code */}
        {step === 1 ? (
          <form onSubmit={handleRequestOtp} noValidate className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                Account Email Address
              </label>
              <input
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => email && setFieldErrors({ email: emailError(email.trim()) || undefined })}
                aria-invalid={!!fieldErrors.email}
                placeholder="e.g. admin@logiqon.tech"
                className={`w-full px-4 py-2.5 rounded-xl bg-slate-950 border ${inputBorder(fieldErrors.email)} text-white text-sm focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-600`}
              />
              <FieldError msg={fieldErrors.email} />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-lg shadow-indigo-600/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              <Send className="w-4 h-4" />
              {loading ? 'Sending Verification Code...' : 'Send 6-Digit Reset Code'}
            </button>
          </form>
        ) : (
          /* STEP 2: Verify OTP & Enter New Password */
          <form onSubmit={handleVerifyAndReset} noValidate className="space-y-4">

            <div>
              <label className="block text-xs font-semibold text-sky-400 mb-1.5 uppercase tracking-wider font-mono">
                6-Digit Email Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                aria-invalid={!!fieldErrors.otp}
                placeholder="e.g. 123456"
                className={`w-full px-4 py-2.5 rounded-xl bg-slate-950 border ${inputBorder(fieldErrors.otp)} text-white text-sm font-mono tracking-widest text-center focus:outline-none focus:border-sky-500 transition-all`}
              />
              <FieldError msg={fieldErrors.otp} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={!!fieldErrors.password}
                  placeholder="••••••••••••"
                  className={`w-full px-4 py-2.5 pr-11 rounded-xl bg-slate-950 border ${inputBorder(fieldErrors.password)} text-white text-sm focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-600`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {newPassword && (
                <div className="mt-2 p-2 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono space-y-1">
                  <div className={newPassword.length >= 8 ? 'text-indigo-400' : 'text-slate-500'}>
                    ✓ Min 8 characters
                  </div>
                  <div className={/[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) ? 'text-indigo-400' : 'text-slate-500'}>
                    ✓ Uppercase & Lowercase letter
                  </div>
                  <div className={/[0-9]/.test(newPassword) ? 'text-indigo-400' : 'text-slate-500'}>
                    ✓ At least one number (0-9)
                  </div>
                  <div className={/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword) ? 'text-indigo-400' : 'text-slate-500'}>
                    ✓ At least one special character (!@#$)
                  </div>
                </div>
              )}
              <FieldError msg={fieldErrors.password} />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase tracking-wider">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onBlur={() => confirmPassword && setFieldErrors((p) => ({ ...p, confirm: confirmPassword !== newPassword ? 'Passwords do not match.' : undefined }))}
                  aria-invalid={!!fieldErrors.confirm}
                  placeholder="••••••••••••"
                  className={`w-full px-4 py-2.5 pr-11 rounded-xl bg-slate-950 border ${inputBorder(fieldErrors.confirm)} text-white text-sm focus:outline-none focus:border-indigo-500 transition-all placeholder:text-slate-600`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <FieldError msg={fieldErrors.confirm} />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm shadow-lg shadow-sky-600/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'Verifying & Resetting Password...' : 'Verify Code & Update Password'}
            </button>
          </form>
        )}

        <div className="text-center text-xs text-slate-400 mt-6">
          Back to{' '}
          <Link href="/auth/login" className="text-indigo-400 font-semibold hover:underline">
            Sign In Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
