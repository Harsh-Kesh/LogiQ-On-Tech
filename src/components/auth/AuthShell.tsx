import Link from 'next/link';
import { ArrowLeft, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import Logo from '@/components/site/Logo';

const POINTS = [
  { icon: ShoppingBag, text: 'Shop orders, purchase orders and supplier invoices in one place' },
  { icon: Truck, text: 'Courier tracking pulled in every hour' },
  { icon: ShieldCheck, text: 'Warranties tracked to the day, with alerts before they lapse' },
];

/** Split layout shared by the sign-in, password-reset and 2FA pages. */
export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-white font-sans text-slate-900 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel: desktop only */}
      <aside className="relative hidden overflow-hidden bg-ink text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(60% 50% at 10% 0%, rgba(129,16,255,.45), transparent 70%), radial-gradient(50% 45% at 100% 100%, rgba(11,181,204,.35), transparent 70%)',
          }}
        />
        <div className="relative">
          <Link href="/" aria-label="LogiQ-On Tech home" className="inline-flex">
            <Logo className="h-16" />
          </Link>
        </div>
        <div className="relative max-w-md">
          <p className="text-sm font-semibold text-signal-300">LogiQ-On Tech console</p>
          <h2 className="mt-3 font-heading text-4xl font-extrabold leading-tight tracking-tight text-white">
            Every order, from checkout to delivery.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-[15px] leading-6 text-white/80">
                <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-4 w-4 text-signal-300" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/50">© {new Date().getFullYear()} LogiQ-On Tech</p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="LogiQ-On Tech home" className="inline-flex lg:hidden">
            <Logo className="h-12" />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to site
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] leading-6 text-slate-600">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-sm text-slate-600">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

/** Inline alert used by the auth forms. */
export function AuthAlert({ tone, children }: { tone: 'error' | 'success'; children: React.ReactNode }) {
  const cls =
    tone === 'error'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : 'border-emerald-200 bg-emerald-50 text-emerald-800';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${cls}`}>
      {children}
    </div>
  );
}
