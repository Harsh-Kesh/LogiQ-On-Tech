'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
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
            <Card
              icon={profile.mfaEnabled ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
              title="Two-step verification"
              description={profile.mfaEnabled ? 'Your authenticator app is set up.' : 'Add a code from your phone as a second check on your account.'}
            >
              <div className="flex items-center justify-between gap-3">
                <Badge variant={profile.mfaEnabled ? 'success' : 'warning'}>{profile.mfaEnabled ? 'On' : 'Off'}</Badge>
                <Link href="/dashboard/mfa-enrol" className="inline-flex min-h-[40px] items-center rounded-xl px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  {profile.mfaEnabled ? 'Manage' : 'Set up'}
                </Link>
              </div>
            </Card>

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
