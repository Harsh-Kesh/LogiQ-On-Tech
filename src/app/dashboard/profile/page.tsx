'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { Check, KeyRound, Lock, ShieldCheck, ShieldAlert, UserRound } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Toast } from '@/components/ui/Toast';
import { emailError } from '@/lib/validation';

type Profile = { fullName: string; email: string; role: string; mfaEnabled: boolean; createdAt: string; updatedAt: string };
type Activity = { id: string; action: string; timestamp: string };
type FieldErrors = Partial<Record<'fullName' | 'email' | 'currentPassword' | 'newPassword' | 'confirm', string>>;

const RULES: { label: string; ok: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', ok: (p) => p.length >= 8 },
  { label: 'Upper and lower case letters', ok: (p) => /[A-Z]/.test(p) && /[a-z]/.test(p) },
  { label: 'A number', ok: (p) => /[0-9]/.test(p) },
  { label: 'A symbol, such as ! @ # $', ok: (p) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(p) },
];

const ACTIVITY: Record<string, { label: string; variant: 'success' | 'danger' | 'warning' }> = {
  USER_LOGIN_SUCCESS: { label: 'Signed in', variant: 'success' },
  USER_LOGIN_FAILED: { label: 'Failed sign-in', variant: 'danger' },
  USER_LOGIN_BLOCKED: { label: 'Blocked sign-in', variant: 'warning' },
};

const when = (iso: string) => new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' });

async function save(body: Record<string, string>) {
  const res = await fetch('/api/account', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export default function ProfilePage() {
  const { update } = useSession();
  // The console sends owners without 2FA here with ?mfa=required.
  const mfaRequired = useSearchParams()?.get('mfa') === 'required';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [detailsErrors, setDetailsErrors] = useState<FieldErrors>({});
  const [savingDetails, setSavingDetails] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<FieldErrors>({});
  const [savingPassword, setSavingPassword] = useState(false);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const res = await fetch('/api/account');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Your account could not be loaded.');
      setProfile(data.profile);
      setActivity(data.activity || []);
      setFullName(data.profile.fullName);
      setEmail(data.profile.email);
    } catch (e: any) {
      setLoadError(e.message || 'Your account could not be loaded.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const emailChanged = !!profile && email.trim().toLowerCase() !== profile.email;
  const detailsDirty = !!profile && (fullName.trim() !== profile.fullName || emailChanged);

  async function saveDetails(e: FormEvent) {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (fullName.trim().length < 2) errs.fullName = 'Enter your name.';
    if (emailChanged) {
      errs.email = emailError(email.trim()) || undefined;
      if (!emailPassword) errs.currentPassword = 'Enter your current password to change your email.';
    }
    setDetailsErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSavingDetails(true);
    const { ok, data } = await save({ fullName: fullName.trim(), email: email.trim(), ...(emailChanged ? { currentPassword: emailPassword } : {}) });
    setSavingDetails(false);
    if (!ok) {
      setDetailsErrors(data.fieldErrors || {});
      setToast({ message: data.error || 'Your changes could not be saved.', type: 'error' });
      return;
    }
    setEmailPassword('');
    await update(); // refresh the name in the sidebar
    await load();
    setToast({ message: emailChanged ? 'Details saved. Use your new email next time you sign in.' : 'Details saved.', type: 'success' });
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    const errs: FieldErrors = {};
    if (!currentPassword) errs.currentPassword = 'Enter your current password.';
    if (!RULES.every((r) => r.ok(newPassword))) errs.newPassword = 'Your new password doesn’t meet every rule below.';
    if (confirm !== newPassword) errs.confirm = 'The passwords don’t match.';
    setPasswordErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    setSavingPassword(true);
    const { ok, data } = await save({ currentPassword, newPassword });
    if (!ok) {
      setSavingPassword(false);
      setPasswordErrors(data.fieldErrors || {});
      setToast({ message: data.error || 'Your password could not be changed.', type: 'error' });
      return;
    }
    // Every session is now invalid (see passwordVersion in lib/auth): sign in again.
    await signOut({ callbackUrl: '/auth/login?changed=password' });
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold text-ink">My profile</h1>
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {loadError}{' '}
          <button type="button" onClick={load} className="font-bold underline underline-offset-2">Try again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <div>
        <h1 className="text-2xl font-extrabold text-ink">My profile</h1>
        <p className="mt-1 text-sm text-slate-600">Your name, sign-in details and account security.</p>
      </div>

      {!profile ? (
        <div className="grid gap-6 lg:grid-cols-3" aria-busy="true" aria-label="Loading your profile">
          <div className="h-80 animate-pulse rounded-2xl bg-slate-100 lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <Card icon={<UserRound className="h-5 w-5" />} title="Details" description="How you appear in the console and the email you sign in with.">
              <form onSubmit={saveDetails} noValidate className="space-y-4">
                <Input label="Full name" autoComplete="name" maxLength={80} required value={fullName} onChange={(e) => setFullName(e.target.value)} error={detailsErrors.fullName} />
                <Input
                  label="Email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={detailsErrors.email}
                  helperText={emailChanged ? 'You’ll sign in with this email from now on. We’ll let your old address know.' : undefined}
                />
                {emailChanged && (
                  <Input
                    label="Current password"
                    type="password"
                    autoComplete="current-password"
                    maxLength={128}
                    required
                    value={emailPassword}
                    onChange={(e) => setEmailPassword(e.target.value)}
                    error={detailsErrors.currentPassword}
                    helperText="Needed to change the email you sign in with."
                  />
                )}
                <div className="flex justify-end gap-2 pt-1">
                  {detailsDirty && (
                    <Button type="button" variant="ghost" onClick={() => { setFullName(profile.fullName); setEmail(profile.email); setEmailPassword(''); setDetailsErrors({}); }}>
                      Cancel
                    </Button>
                  )}
                  <Button type="submit" isLoading={savingDetails} disabled={!detailsDirty}>Save details</Button>
                </div>
              </form>
            </Card>

            <Card icon={<KeyRound className="h-5 w-5" />} title="Password" description="Changing it signs you out everywhere, including here. Sign in again with the new password.">
              <form onSubmit={savePassword} noValidate className="space-y-4">
                <Input label="Current password" type="password" autoComplete="current-password" maxLength={128} required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} error={passwordErrors.currentPassword} />
                <div>
                  <Input label="New password" type="password" autoComplete="new-password" maxLength={128} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} error={passwordErrors.newPassword} />
                  <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2" aria-label="Password requirements">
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
                <Input label="Confirm new password" type="password" autoComplete="new-password" maxLength={128} required value={confirm} onChange={(e) => setConfirm(e.target.value)} error={passwordErrors.confirm} />
                <div className="flex justify-end pt-1">
                  <Button type="submit" isLoading={savingPassword} disabled={!currentPassword || !newPassword || !confirm}>Change password</Button>
                </div>
              </form>
            </Card>
          </div>

          <div className="min-w-0 space-y-6">
            <TwoStepCard
              enabled={profile.mfaEnabled}
              required={mfaRequired}
              onEnabled={async () => {
                await update({ mfaVerified: true }); // mfaEnabled is re-read from the database
                await load();
                setToast({ message: 'Two-step verification is on.', type: 'success' });
              }}
            />

            <Card icon={<Lock className="h-5 w-5" />} title="Recent sign-ins" description="The last 10 attempts on your account. Anything you don’t recognise? Change your password.">
              {activity.length === 0 ? (
                <p className="text-sm text-slate-500">No sign-in activity recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activity.map((a) => {
                    const meta = ACTIVITY[a.action] || { label: a.action, variant: 'warning' as const };
                    return (
                      <li key={a.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        <span className="tabular-nums text-slate-600">{when(a.timestamp)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            <dl className="space-y-2 rounded-2xl border border-[var(--lqa-line)] bg-white p-5 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Role</dt><dd className="font-medium text-slate-900">Owner</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Account created</dt><dd className="tabular-nums text-slate-900">{when(profile.createdAt)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-slate-500">Last changed</dt><dd className="tabular-nums text-slate-900">{when(profile.updatedAt)}</dd></div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

/** Turn on two-step verification with an authenticator app. Once on it stays locked, so a hijacked session can't swap it. */
function TwoStepCard({ enabled, required, onEnabled }: { enabled: boolean; required: boolean; onEnabled: () => Promise<void> }) {
  const [setup, setSetup] = useState<{ secret: string; qrCodeUrl: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/mfa/setup', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Setup could not start. Try again.');
      setSetup(data);
    } catch (e: any) {
      setError(e.message || 'Setup could not start. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!setup) return;
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code from your app.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: code, secret: setup.secret }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'That code didn’t work. Try the newest code in your app.');
      setSetup(null);
      setCode('');
      await onEnabled();
    } catch (e: any) {
      setError(e.message || 'That code didn’t work. Try the newest code in your app.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="two-step" className="scroll-mt-24">
      <Card
        icon={enabled ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
        title="Two-step verification"
        description={enabled ? 'Your authenticator app is linked to this account.' : 'Link an authenticator app on your phone to this account.'}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Badge variant={enabled ? 'success' : 'warning'}>{enabled ? 'On' : 'Off'}</Badge>
            {!enabled && !setup && (
              <Button onClick={start} isLoading={busy}>Set up</Button>
            )}
          </div>

          {required && !enabled && (
            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Owner accounts need two-step verification. Set it up to keep using the console.
            </p>
          )}
          {enabled && (
            <p className="text-sm text-slate-600">Moving it to a new phone needs a reset by your developer, so keep your phone’s app backed up.</p>
          )}
          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">{error}</p>
          )}

          {setup && (
            <form onSubmit={verify} className="space-y-4">
              <ol className="space-y-4 text-sm text-slate-700">
                <li>
                  <p className="font-semibold text-ink">1. Scan this code with your authenticator app</p>
                  <p className="mt-0.5 text-slate-600">Google Authenticator, Microsoft Authenticator and Authy all work.</p>
                  <div className="mt-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                    {/* eslint-disable-next-line @next/next/no-img-element -- data: URL from the setup API */}
                    <img src={setup.qrCodeUrl} alt="QR code for your authenticator app" width={144} height={144} className="h-36 w-36 rounded-xl border border-[var(--lqa-line)] bg-white p-2" />
                    <p className="text-slate-600">
                      Can’t scan it? Enter this key instead:
                      <span className="mt-1 block break-all rounded-lg border border-[var(--lqa-line)] bg-slate-50 px-2 py-1 font-semibold tracking-wider text-ink select-all">{setup.secret}</span>
                    </p>
                  </div>
                </li>
                <li>
                  <Input
                    label="2. Enter the 6-digit code it shows"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  />
                </li>
              </ol>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => { setSetup(null); setCode(''); setError(''); }} disabled={busy}>Cancel</Button>
                <Button type="submit" isLoading={busy} disabled={code.length !== 6}>Turn on</Button>
              </div>
            </form>
          )}
        </div>
      </Card>
    </section>
  );
}

function Card({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700" aria-hidden="true">{icon}</span>
        <div>
          <h2 className="font-heading text-base font-bold text-ink">{title}</h2>
          <p className="mt-0.5 text-sm text-slate-600">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
