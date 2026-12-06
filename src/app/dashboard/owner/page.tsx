'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import {
  Package, Truck, ShoppingCart, RefreshCw, ArrowRight, Zap, CheckCircle2, AlertTriangle,
  Banknote, PackageCheck, Clock, Users, ShieldCheck, Search, ExternalLink, Inbox,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { orderStatus, OPEN_STATUSES } from '@/lib/order-status';

interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: string | number;
  status: string;
  createdAt: string;
  paidAt: string | null;
  estimatedDeliveryAt: string | null;
}

const aud = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });
const aud2 = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' });
const DAY = 86_400_000;

type Attention = { o: Order; tone: 'danger' | 'ready' | 'warn'; text: string };

const STAGES = [
  { key: 'process', label: 'To process', statuses: ['PAID', 'SO_CREATED', 'PO_SENT'], color: 'bg-sky-500' },
  { key: 'invoice', label: 'Supplier invoice', statuses: ['INVOICE_RECEIVED', 'MATCH_PENDING', 'MATCHED', 'MATCH_EXCEPTION'], color: 'bg-brand-500' },
  { key: 'ready', label: 'Ready to dispatch', statuses: ['BILL_CREATED', 'PAYMENT_SCHEDULED', 'SUPPLIER_PAID'], color: 'bg-signal-500' },
  { key: 'transit', label: 'In transit', statuses: ['DISPATCHED'], color: 'bg-amber-500' },
  { key: 'done', label: 'Delivered (30 days)', statuses: ['FULFILLED'], color: 'bg-emerald-500' },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`block animate-pulse rounded-md bg-slate-200/80 ${className}`} aria-hidden="true" />;
}

export default function PlatformOwnerDashboard() {
  const { data: session } = useSession();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [productCount, setProductCount] = useState<number | null>(null);
  const [supplierCount, setSupplierCount] = useState<number | null>(null);
  const [needsSupplierSetup, setNeedsSupplierSetup] = useState(false);
  const [setupRunning, setSetupRunning] = useState(false);
  const [setupDone, setSetupDone] = useState(false);
  const [setupMsg, setSetupMsg] = useState('');

  const loadData = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const [productsRes, vendorsRes, ordersRes] = await Promise.all([
        fetch('/api/store/products').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/admin/vendors').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/storefront/orders').then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))),
      ]);
      const products = productsRes?.products ?? productsRes ?? [];
      const vendors = vendorsRes?.vendors ?? vendorsRes ?? [];
      setProductCount(Array.isArray(products) ? products.length : null);
      const approved = Array.isArray(vendors) ? vendors.filter((v: any) => v.status === 'APPROVED') : [];
      setSupplierCount(Array.isArray(vendors) ? approved.length : null);
      // A supplier with no PO email, or one on our own logiqon.* domain, can't receive purchase orders.
      setNeedsSupplierSetup(approved.some((v: any) => !v.poEmail || /@logiqon\.(tech|com)$/i.test(v.poEmail || '')));
      setOrders(Array.isArray(ordersRes) ? ordersRes : ordersRes?.orders ?? []);
    } catch {
      setError('Orders could not be loaded. Check your connection and try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const runSupplierSetup = async () => {
    setSetupRunning(true);
    try {
      const res = await fetch('/api/admin/setup-supplier-data', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      setSetupMsg(json.message || (res.ok ? 'Done.' : 'Setup failed.'));
      if (res.ok) {
        setSetupDone(true);
        setNeedsSupplierSetup(false);
      }
    } catch {
      setSetupMsg('Request failed. Check your connection.');
    }
    setSetupRunning(false);
  };

  const stats = useMemo(() => {
    const now = Date.now();
    const recent = (d: string | null) => !!d && now - new Date(d).getTime() < 30 * DAY;
    const paid30 = orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'PENDING_PAYMENT' && recent(o.paidAt || o.createdAt));
    const stageCounts = STAGES.map((s) => ({
      ...s,
      count: orders.filter((o) => s.statuses.includes(o.status) && (s.key !== 'done' || recent(o.paidAt || o.createdAt))).length,
    }));
    const attention = orders
      .flatMap((o): Attention[] => {
        const age = now - new Date(o.paidAt || o.createdAt).getTime();
        if (o.status === 'MATCH_EXCEPTION') return [{ o, tone: 'danger', text: "Supplier invoice doesn't match the PO" }];
        if (o.status === 'BILL_CREATED' || o.status === 'SUPPLIER_PAID') return [{ o, tone: 'ready', text: 'Ready to dispatch — add tracking' }];
        if ((o.status === 'PAID' || o.status === 'SO_CREATED') && age > 1 * DAY) return [{ o, tone: 'warn', text: 'Paid over a day ago, PO not sent' }];
        if (o.status === 'DISPATCHED' && o.estimatedDeliveryAt && new Date(o.estimatedDeliveryAt).getTime() < now - DAY) return [{ o, tone: 'warn', text: 'Past its estimated delivery date' }];
        return [];
      })
      .slice(0, 6);
    return {
      revenue30: paid30.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0),
      orders30: paid30.length,
      open: orders.filter((o) => OPEN_STATUSES.has(o.status)).length,
      transit: orders.filter((o) => o.status === 'DISPATCHED').length,
      stageCounts,
      stageMax: Math.max(1, ...stageCounts.map((s) => s.count)),
      attention,
      recentOrders: orders.slice(0, 6),
    };
  }, [orders]);

  const firstName = session?.user?.name?.split(' ')[0] || 'there';
  const today = new Date().toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' });

  const kpis = [
    { label: 'Revenue', sub: 'Paid orders, last 30 days, inc. GST', value: aud.format(stats.revenue30), icon: Banknote, tint: 'bg-emerald-50 text-emerald-700' },
    { label: 'Orders', sub: 'Paid in the last 30 days', value: String(stats.orders30), icon: ShoppingCart, tint: 'bg-brand-50 text-brand-700' },
    { label: 'Open orders', sub: 'Paid, not yet dispatched', value: String(stats.open), icon: Clock, tint: 'bg-sky-50 text-sky-700' },
    { label: 'In transit', sub: 'With the courier now', value: String(stats.transit), icon: Truck, tint: 'bg-amber-50 text-amber-700' },
  ];

  const quickLinks = [
    { label: 'Items', desc: 'SKUs, pricing and what shows in the shop', href: '/dashboard/owner/items', icon: Package },
    { label: 'Suppliers', desc: 'Supplier contacts and PO emails', href: '/dashboard/owner/vendor-master', icon: Truck },
    { label: 'Customers', desc: 'Everyone who has bought from the shop', href: '/dashboard/owner/customer-master', icon: Users },
    { label: 'Orders mailbox', desc: 'Customer emails and sent PO emails', href: '/dashboard/owner/orders-mailbox', icon: Inbox },
    { label: 'Warranties', desc: 'Claims and expiring cover', href: '/dashboard/owner/warranties', icon: ShieldCheck },
    { label: 'Traceability', desc: 'Follow a serial or batch end to end', href: '/dashboard/owner/traceability', icon: Search },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{today}</p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-[28px]">
            {greeting()}, <span className="lqa-grad-text">{firstName}</span>
          </h1>
          <p className="mt-1 text-[15px] text-slate-600">Here&apos;s what needs you in the shop today.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/products/shop"
            target="_blank"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Open shop <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={loadData}
            disabled={refreshing}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm shadow-brand-600/25 transition-colors hover:bg-brand-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800" role="alert">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" /> {error}
        </div>
      )}

      {/* Supplier data setup (one-off) */}
      {(needsSupplierSetup || setupMsg) && !setupDone && (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 sm:flex-row sm:items-center">
          <Zap className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-amber-900">Supplier data not set up</p>
            <p className="mt-0.5 text-sm text-amber-800">
              {setupMsg || 'Some suppliers have no purchase-order email or supplier item codes. Fill them in from existing supplier records.'}
            </p>
          </div>
          <button
            type="button"
            onClick={runSupplierSetup}
            disabled={setupRunning}
            className="min-h-[40px] shrink-0 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
          >
            {setupRunning ? 'Running…' : 'Run setup'}
          </button>
        </div>
      )}
      {setupDone && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4" role="status">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p className="text-sm font-semibold text-emerald-800">{setupMsg}</p>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-600">{k.label}</p>
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${k.tint}`}>
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
              </div>
              {loading ? <Skeleton className="mt-3 h-8 w-24" /> : (
                <p className="mt-2 font-heading text-[28px] font-extrabold tabular-nums text-slate-900">{k.value}</p>
              )}
              <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Needs attention: only as tall as what's waiting */}
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : error ? null : stats.attention.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-5 py-3" role="status">
          <PackageCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p className="text-sm text-emerald-900"><span className="font-semibold">You&apos;re all caught up.</span> No orders are waiting on you.</p>
        </div>
      ) : (
        <section className="rounded-2xl border border-[var(--lqa-line)] bg-white p-4 sm:p-5" aria-labelledby="ov-attention">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="ov-attention" className="flex items-center gap-2 text-base font-bold text-slate-900">
              Needs attention
              <span className="grid h-6 min-w-6 place-items-center rounded-full bg-amber-100 px-2 text-xs font-bold tabular-nums text-amber-800">{stats.attention.length}</span>
            </h2>
            <Link href="/dashboard/owner/shop-orders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
              All orders <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="grid gap-2 lg:grid-cols-2">
            {stats.attention.map(({ o, tone, text }) => (
              <li key={o.id}>
                <Link href={`/dashboard/owner/shop-orders/${o.id}`} className="group flex items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 transition-colors hover:border-brand-200 hover:bg-brand-50/40">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone === 'danger' ? 'bg-rose-500' : tone === 'ready' ? 'bg-signal-500' : 'bg-amber-500'}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      <span className="tabular-nums">{o.orderNumber}</span> · {o.customerName}
                    </p>
                    <p className="truncate text-xs text-slate-600">{text}</p>
                  </div>
                  <span className="hidden text-sm font-semibold tabular-nums text-slate-900 sm:block">{aud2.format(Number(o.totalAmount || 0))}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        {/* Recent orders */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-[var(--lqa-line)] bg-white xl:col-span-2" aria-labelledby="ov-recent">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <h2 id="ov-recent" className="text-base font-bold text-slate-900">Latest orders</h2>
            <Link href="/dashboard/owner/shop-orders" className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800">
              View all <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-slate-500">
                  <th scope="col" className="px-5 py-3">Order</th>
                  <th scope="col" className="px-5 py-3">Customer</th>
                  <th scope="col" className="hidden px-5 py-3 md:table-cell">Date</th>
                  <th scope="col" className="px-5 py-3">Status</th>
                  <th scope="col" className="px-5 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && [0, 1, 2, 3].map((i) => (
                  <tr key={i}><td colSpan={5} className="px-5 py-3"><Skeleton className="h-5 w-full" /></td></tr>
                ))}
                {!loading && stats.recentOrders.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">No shop orders yet. They appear here as soon as a customer pays.</td></tr>
                )}
                {!loading && stats.recentOrders.map((o) => {
                  const st = orderStatus(o.status);
                  return (
                    <tr key={o.id} className="group relative transition-colors hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <Link href={`/dashboard/owner/shop-orders/${o.id}`} className="tabular-nums font-semibold text-brand-700 after:absolute after:inset-0 group-hover:text-brand-800">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="max-w-[180px] truncate px-5 py-3 text-slate-700">{o.customerName}</td>
                      <td className="hidden px-5 py-3 text-slate-500 md:table-cell">
                        {new Date(o.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}
                      </td>
                      <td className="px-5 py-3"><Badge variant={st.variant}>{st.label}</Badge></td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900">{aud2.format(Number(o.totalAmount || 0))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <div className="min-w-0 space-y-6">
        {/* Pipeline */}
        <section className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5" aria-labelledby="ov-pipeline">
          <h2 id="ov-pipeline" className="text-base font-bold text-slate-900">Order pipeline</h2>
          <p className="mt-0.5 text-sm text-slate-500">Where every paid order is right now.</p>
          <ul className="mt-5 space-y-4">
            {stats.stageCounts.map((s) => (
              <li key={s.key}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{s.label}</span>
                  {loading ? <Skeleton className="h-4 w-6" /> : <span className="font-bold tabular-nums text-slate-900">{s.count}</span>}
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                  <div className={`h-full rounded-full ${s.color} transition-[width] duration-700`} style={{ width: loading ? '0%' : `${(s.count / stats.stageMax) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
        {/* Catalogue + shortcuts */}
        <section className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5" aria-labelledby="ov-shortcuts">
          <h2 id="ov-shortcuts" className="text-base font-bold text-slate-900">Catalogue</h2>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 p-3.5">
              <dt className="text-xs font-semibold text-slate-500">Products in shop</dt>
              <dd className="mt-1 font-heading text-2xl font-extrabold tabular-nums text-slate-900">{loading ? '…' : productCount ?? '—'}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3.5">
              <dt className="text-xs font-semibold text-slate-500">Approved suppliers</dt>
              <dd className="mt-1 font-heading text-2xl font-extrabold tabular-nums text-slate-900">{loading ? '…' : supplierCount ?? '—'}</dd>
            </div>
          </dl>
          <h3 className="mt-6 text-sm font-bold text-slate-900">Shortcuts</h3>
          <ul className="mt-2 -mx-2">
            {quickLinks.map((l) => {
              const Icon = l.icon;
              return (
                <li key={l.href}>
                  <Link href={l.href} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">{l.label}</span>
                      <span className="block truncate text-xs text-slate-500">{l.desc}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        </div>
      </div>
    </div>
  );
}
