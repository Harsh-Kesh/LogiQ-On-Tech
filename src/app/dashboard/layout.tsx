'use client';

export const dynamic = 'force-dynamic';

import './console.css';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Brand from '@/components/Brand';
import HelpdeskLauncher from '@/components/HelpdeskLauncher';
import CommandPalette, { type PaletteLink } from '@/components/console/CommandPalette';
import {
  FileText, LogOut, Lock, Package, Truck, ShoppingCart, Users, Store,
  Menu, X, Search, ShieldCheck, Inbox, BarChart2, LayoutDashboard, Receipt, ChevronRight, ExternalLink, UserRound,
} from 'lucide-react';

const OWNER_ONLY = ['PLATFORM_OWNER'];
const VENDOR_ONLY = ['VENDOR'];

const NAV_GROUPS = [
  { label: '', links: [{ name: 'Overview', href: '/dashboard/owner', roles: OWNER_ONLY, icon: LayoutDashboard }] },
  { label: 'Sales', links: [{ name: 'Shop orders', href: '/dashboard/owner/shop-orders', roles: OWNER_ONLY, icon: ShoppingCart }] },
  {
    label: 'Inbox',
    links: [
      { name: 'Orders mailbox', href: '/dashboard/owner/orders-mailbox', roles: OWNER_ONLY, icon: Inbox },
      { name: 'Accounts mailbox', href: '/dashboard/owner/accounts-mailbox', roles: OWNER_ONLY, icon: Receipt },
    ],
  },
  {
    label: 'Master data',
    links: [
      { name: 'Items', href: '/dashboard/owner/items', roles: OWNER_ONLY, icon: Package },
      { name: 'Suppliers', href: '/dashboard/owner/vendor-master', roles: OWNER_ONLY, icon: Truck },
      { name: 'Customers', href: '/dashboard/owner/customer-master', roles: OWNER_ONLY, icon: Users },
    ],
  },
  {
    label: 'Supply chain',
    links: [
      { name: 'Traceability', href: '/dashboard/owner/traceability', roles: OWNER_ONLY, icon: Search },
      { name: 'Warranties', href: '/dashboard/owner/warranties', roles: OWNER_ONLY, icon: ShieldCheck },
      { name: 'Reports', href: '/dashboard/owner/reports', roles: OWNER_ONLY, icon: BarChart2 },
    ],
  },
  {
    label: 'Admin',
    links: [
      { name: 'Audit logs', href: '/dashboard/owner/audit-logs', roles: OWNER_ONLY, icon: FileText },
      { name: 'My profile', href: '/dashboard/profile', roles: OWNER_ONLY, icon: UserRound },
      { name: 'Two-step verification', href: '/dashboard/mfa-enrol', roles: OWNER_ONLY, icon: Lock },
    ],
  },
  { label: '', links: [{ name: 'Supplier portal', href: '/dashboard/vendor', roles: VENDOR_ONLY, icon: Store }] },
];

const ROLE_LABEL: Record<string, string> = { PLATFORM_OWNER: 'Platform owner', VENDOR: 'Supplier' };

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== '/dashboard/owner' && pathname.startsWith(href + '/'));
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'U';
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const user = session?.user as any;
  const role: string = user?.role || 'VENDOR';
  const mfaEnabled = user?.mfaEnabled || false;
  const mfaVerified = user?.mfaVerified || false;

  const mfaMandatory = role === 'PLATFORM_OWNER';
  const mustEnrol = mfaMandatory && !mfaEnabled;
  const mustVerify = mfaEnabled && !mfaVerified;
  const onEnrolPage = pathname === '/dashboard/mfa-enrol';
  const onVerifyPage = pathname === '/auth/mfa-verify';

  useEffect(() => {
    if (status !== 'authenticated') return;
    if (mustVerify && !onVerifyPage) {
      router.push('/auth/mfa-verify');
      return;
    }
    if (mustEnrol && !onEnrolPage) {
      router.push('/dashboard/mfa-enrol?mandatory=1');
    }
  }, [status, mustVerify, mustEnrol, onVerifyPage, onEnrolPage, router]);

  // Close the mobile drawer on navigation and on Escape.
  useEffect(() => setMobileNavOpen(false), [pathname]);
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileNavOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  const showBlockingLoader =
    status === 'loading' ||
    (status === 'authenticated' && mustVerify && !onVerifyPage) ||
    (status === 'authenticated' && mustEnrol && !onEnrolPage);

  if (showBlockingLoader) {
    return (
      <div className="lq-app grid min-h-screen place-items-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm" role="status">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" aria-hidden="true" />
          <span className="text-sm font-semibold text-slate-700">
            {mustEnrol ? 'Setting up required two-factor authentication…' : 'Checking your session…'}
          </span>
        </div>
      </div>
    );
  }

  const navGroups = NAV_GROUPS
    .map((g) => ({ ...g, links: g.links.filter((l) => l.roles.includes(role)) }))
    .filter((g) => g.links.length > 0);
  const allLinks: PaletteLink[] = navGroups.flatMap((g) => g.links.map((l) => ({ name: l.name, href: l.href, icon: l.icon, group: g.label })));

  // Breadcrumb: group › page (› details on nested routes such as an order).
  const current = allLinks
    .filter((l) => isActive(pathname, l.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const isNested = current && pathname !== current.href;

  const name: string = user?.name || user?.email || 'Signed in';

  const sidebar = (
    <div className="lqa-sidebar flex h-full flex-col text-white">
      <div className="flex h-16 shrink-0 items-center gap-3 px-5">
        <Brand tone="light" />
      </div>

      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="mx-4 mb-2 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-left text-sm text-slate-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">Jump to…</span>
        <kbd className="rounded-md border border-white/15 px-1.5 text-[11px] font-semibold text-slate-400">Ctrl K</kbd>
      </button>

      <nav aria-label="Console" className="lqa-scroll flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {navGroups.map((group, gi) => (
          <div key={group.label || `g${gi}`}>
            {group.label && (
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">{group.label}</p>
            )}
            <ul className="space-y-0.5">
              {group.links.map((link) => {
                const active = isActive(pathname, link.href);
                const Icon = link.icon;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? 'page' : undefined}
                      className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        active ? 'bg-white/[0.08] text-white' : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[image:var(--lq-grad)]" aria-hidden="true" />}
                      <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-signal-400' : 'text-slate-400 group-hover:text-slate-200'}`} aria-hidden="true" />
                      <span className="truncate">{link.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-3">
        <div className="flex items-center gap-1">
          <Link
            href="/dashboard/profile"
            title="My profile"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.07]"
          >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[image:var(--lq-grad)] text-xs font-bold text-white" aria-hidden="true">
            {initials(name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{name}</p>
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              {ROLE_LABEL[role] || role}
              {mfaEnabled && (
                <span className="inline-flex items-center gap-0.5 text-emerald-300" title="Two-factor authentication on">
                  · <Lock className="h-3 w-3" aria-hidden="true" /> 2FA
                </span>
              )}
            </p>
          </div>
          </Link>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/auth/login' })}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-white/[0.07] hover:text-white"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="lq-app min-h-screen">
      <a href="#lqa-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lg">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[var(--lqa-sidebar-w)] lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Console menu">
          <div className="absolute inset-0 bg-ink/60 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[min(84vw,300px)] shadow-2xl">
            {sidebar}
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </aside>
        </div>
      )}

      <div className="lg:pl-[var(--lqa-sidebar-w)]">
        <header className="sticky top-0 z-30 border-b border-[var(--lqa-line)] bg-white/85 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="-ml-2 grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Phones: logo instead of a squashed breadcrumb (each page has its own title). */}
            <div className="flex-1 sm:hidden">
              <Brand />
            </div>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 sm:block">
              <ol className="flex items-center gap-1.5 text-sm">
                <li className="hidden text-slate-500 sm:block">Console</li>
                {current?.group && (
                  <>
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 sm:block" aria-hidden="true" />
                    <li className="hidden text-slate-500 sm:block">{current.group}</li>
                  </>
                )}
                {current && (
                  <>
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 sm:block" aria-hidden="true" />
                    <li className="min-w-0 truncate">
                      {isNested ? (
                        <Link href={current.href} className="text-slate-500 hover:text-brand-700">{current.name}</Link>
                      ) : (
                        <span className="font-semibold text-slate-900" aria-current="page">{current.name}</span>
                      )}
                    </li>
                  </>
                )}
                {/* Phones show just the section name: nested pages carry their own back link. */}
                {isNested && (
                  <>
                    <ChevronRight className="hidden h-4 w-4 shrink-0 text-slate-300 sm:block" aria-hidden="true" />
                    <li className="hidden truncate font-semibold text-slate-900 sm:block" aria-current="page">Details</li>
                  </>
                )}
              </ol>
            </nav>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Jump to a page"
            >
              <Search className="h-5 w-5" />
            </button>
            <Link
              href="/"
              target="_blank"
              className="hidden items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 md:inline-flex"
            >
              View site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <HelpdeskLauncher />
          </div>
        </header>

        <main id="lqa-main" className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <CommandPalette links={allLinks} open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
