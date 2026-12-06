'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShoppingBag, RefreshCw, Search, ArrowRight, AlertTriangle,
  FileText, Truck, Download, RotateCcw, Settings, Inbox,
  ShieldAlert, Scale, Receipt,
} from 'lucide-react';
import DispatchModal, { DeliveredModal } from '@/components/orders/DispatchModal';
import FreightSettingCard from '@/components/orders/FreightSettingCard';
import { Badge } from '@/components/ui/Badge';
import { orderStatus } from '@/lib/order-status';

// One look for every row action: the next step is primary, overrides are danger.
const ACT = 'inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-60';
const ACT_PRIMARY = `${ACT} bg-brand-600 text-white hover:bg-brand-700`;
const ACT_DANGER = `${ACT} border border-rose-300 bg-white text-rose-700 hover:bg-rose-50`;
const HEAD_BTN = 'inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60';

interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  totalAmount: string | number;
  currency: string;
  status: string;
  createdAt: string;
  stripePaymentId?: string;
  myobSoNumber: string | null;
  myobPoNumber: string | null;
  myobBillNumber: string | null;
  myobInvoiceNumber: string | null;
  sektorTrackingNumber: string | null;
  threeWayMatchResult: string | null;
  sektorStatus: string | null;
  salesOrder?: { salesOrderNumber: string; status: string } | null;
}

// SUPPLIER_PAID only exists on orders from before the supplier-payment step was removed.
const DISPATCH_ELIGIBLE = new Set(['BILL_CREATED', 'SUPPLIER_PAID']);
const FORCE_MATCH_ELIGIBLE = new Set(['MATCH_EXCEPTION', 'MATCHED', 'INVOICE_RECEIVED']);

const PIPELINE_STEPS = ['PAID', 'SO_CREATED', 'PO_SENT', 'INVOICE_RECEIVED', 'MATCHED', 'BILL_CREATED', 'DISPATCHED', 'FULFILLED'];
const PIPELINE_STEP_LABELS = [
  { key: 'PAID', label: 'Paid' },
  { key: 'SO_CREATED', label: 'SO' },
  { key: 'PO_SENT', label: 'PO Sent' },
  { key: 'INVOICE_RECEIVED', label: 'Invoice' },
  { key: 'MATCHED', label: 'Matched' },
  { key: 'BILL_CREATED', label: 'Bill' },
  { key: 'DISPATCHED', label: 'Dispatched' },
  { key: 'FULFILLED', label: 'Delivered' },
];

export default function ShopOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [simulatingId, setSimulatingId] = useState<string | null>(null);
  const [dispatchOrder, setDispatchOrder] = useState<{ id: string; orderNumber: string } | null>(null);
  const [deliveredOrder, setDeliveredOrder] = useState<{ id: string; orderNumber: string } | null>(null);
  const [retryingPoId, setRetryingPoId] = useState<string | null>(null);
  const [forceMatchId, setForceMatchId] = useState<string | null>(null);
  const [runningMatchId, setRunningMatchId] = useState<string | null>(null);
  const [creatingBillId, setCreatingBillId] = useState<string | null>(null);
  const [settingUp, setSettingUp] = useState(false);
  const [demoTools, setDemoTools] = useState(false);

  const [loadError, setLoadError] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/storefront/orders');
      if (res.ok) {
        setDemoTools(res.headers.get('x-demo-tools') === '1');
        setOrders(await res.json());
      } else {
        setLoadError('Orders could not be loaded. Try again in a moment.');
      }
    } catch {
      setLoadError("We couldn't reach the server. Check your connection and try again.");
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleSetupDemo = async () => {
    if (!confirm('This will patch all vendors and items with demo data (bank details, warranty periods, supplier emails). Run once before the demo.')) return;
    setSettingUp(true);
    const res = await fetch('/api/demo/setup', { method: 'POST' });
    setSettingUp(false);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`Demo setup complete!\n\n${(data.patched || []).join('\n')}`);
    } else {
      alert(`Setup failed: ${data.error || res.statusText}`);
    }
  };

  const handleForceMatch = async (orderId: string, status: string) => {
    const label = status === 'MATCH_EXCEPTION' ? 'override the exception and force-match' : 'force the order through bill and dispatch';
    if (!confirm(`This will ${label} for this order. Continue?`)) return;
    setForceMatchId(orderId);
    const res = await fetch('/api/demo/force-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storefrontOrderId: orderId }),
    });
    setForceMatchId(null);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`Force match complete!\nNew status: ${data.orderStatus}\n${data.notes || ''}`);
      load();
    } else {
      alert(`Failed: ${data.error || res.statusText}`);
    }
  };

  const handleSimulateInvoice = async (orderId: string) => {
    if (!confirm('Simulate a supplier invoice arriving for this order?')) return;
    setSimulatingId(orderId);
    const res = await fetch('/api/demo/simulate-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storefrontOrderId: orderId }),
    });
    setSimulatingId(null);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      let msg = `Invoice ${data.invoiceNumber} received from the supplier.`;
      if (data.matched !== undefined) {
        msg += `\n${data.matched ? '✓ 3-way match PASSED' : '⚠ Match exception — check variance'}\n${data.notes}`;
        if (data.billNumber) msg += `\nSupplier bill ${data.billNumber} created.`;
        if (data.dispatched) msg += `\nTracking ${data.trackingNumber} emailed to the customer — order dispatched.`;
      }
      alert(msg);
      load();
    } else {
      alert(`Simulation failed: ${data.error || res.statusText}`);
    }
  };

  const handleRunMatch = async (orderId: string) => {
    setRunningMatchId(orderId);
    const res = await fetch('/api/demo/run-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storefrontOrderId: orderId }),
    });
    setRunningMatchId(null);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`${data.matched ? '✓ 3-way match PASSED' : '⚠ Match exception — check variance'}\n${data.notes}`);
      load();
    } else {
      alert(`Match failed: ${data.error || res.statusText}`);
    }
  };

  const handleCreateBill = async (orderId: string) => {
    setCreatingBillId(orderId);
    const res = await fetch('/api/demo/create-bill', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storefrontOrderId: orderId }),
    });
    setCreatingBillId(null);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`Supplier bill ${data.billNumber} created.`);
      load();
    } else {
      alert(`Bill creation failed: ${data.error || res.statusText}`);
    }
  };

  const handleRetryPo = async (orderId: string) => {
    if (!confirm('Retry creating the MYOB Purchase Order for this order?')) return;
    setRetryingPoId(orderId);
    const res = await fetch('/api/myob/po', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storefrontOrderId: orderId }),
    });
    setRetryingPoId(null);
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      alert(`PO created: ${data.poNumber}`);
      load();
    } else {
      alert(`Failed: ${data.error || res.statusText}`);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Order #', 'Customer', 'Email', 'Total', 'Status', 'SO #', 'PO #', 'Bill #', 'Tracking #', 'Created'];
    const rows = filtered.map((o) => [
      o.orderNumber, o.customerName, o.customerEmail,
      `${o.currency} ${Number(o.totalAmount).toFixed(2)}`,
      o.status, o.myobSoNumber || o.salesOrder?.salesOrderNumber || '', o.myobPoNumber || '', o.myobBillNumber || '',
      o.sektorTrackingNumber || '', new Date(o.createdAt).toLocaleDateString('en-AU'),
    ]);
    // Cells starting with = + - @ would run as formulas in Excel; prefix them with a quote.
    const cell = (v: unknown) => { const t = String(v); return `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
    const csv = [headers, ...rows].map((r) => r.map(cell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'shop-orders.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  const bySearch = orders.filter((o) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerEmail.toLowerCase().includes(q) ||
      o.status.toLowerCase().includes(q)
    );
  });
  const filtered = statusFilter === 'ALL' ? bySearch : bySearch.filter((o) => o.status === statusFilter);
  const statuses = ['ALL', ...Array.from(new Set(orders.map((o) => o.status)))];

  const fmt = (v: string | number) => Number(v).toFixed(2);
  const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-[28px]">Shop orders</h1>
          <p className="mt-1 max-w-2xl text-[15px] text-slate-600">
            Every online order from payment to delivery: supplier PO, invoice match, tracking and the customer emails.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Link
            href="/dashboard/owner/orders-mailbox?tab=sent"
            className={HEAD_BTN}
          >
            <Inbox className="h-4 w-4" aria-hidden="true" />
            Sent Emails
          </Link>
          {demoTools && (
            <button
              onClick={handleSetupDemo}
              disabled={settingUp}
              className={HEAD_BTN}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              {settingUp ? 'Setting up…' : 'Setup Demo Data'}
            </button>
          )}
          <button
            onClick={handleExportCsv}
            className={HEAD_BTN}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            onClick={load}
            className={HEAD_BTN}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <FreightSettingCard />

      {/* Search */}
      <div className="flex items-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 transition-[border-color,box-shadow] focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
        <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          maxLength={100}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by order number, customer name or email…"
          aria-label="Search orders"
          className="h-12 flex-1 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
        />
        {search && (
          <button type="button" onClick={() => setSearch('')} className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800">Clear</button>
        )}
      </div>

      {/* Status filter pills */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {statuses.map((s) => {
          const count = s === 'ALL' ? bySearch.length : bySearch.filter((o) => o.status === s).length;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              aria-pressed={statusFilter === s}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors ${
                statusFilter === s
                  ? 'border-ink bg-ink text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
              }`}
            >
              {s === 'ALL' ? 'All orders' : orderStatus(s).label}
              <span className={`rounded-full px-1.5 text-xs tabular-nums ${statusFilter === s ? 'bg-white/15' : 'bg-slate-100 text-slate-600'}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Order cards */}
      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading orders">
          {[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
        </div>
      ) : loadError ? (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm font-medium text-rose-800">{loadError}</p>
          <button onClick={load} className="min-h-[36px] rounded-xl border border-rose-300 bg-white px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100">Try again</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><ShoppingBag className="h-6 w-6" aria-hidden="true" /></span>
          <p className="text-[15px] font-semibold text-slate-800">
            {search || statusFilter !== 'ALL' ? 'No orders match your filters.' : 'No orders yet.'}
          </p>
          <p className="mt-1 text-sm text-slate-500">Orders placed in the shop appear here as soon as they're paid.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const st = orderStatus(order.status);
            const canDispatch = DISPATCH_ELIGIBLE.has(order.status);
            const canForceMatch = FORCE_MATCH_ELIGIBLE.has(order.status);
            // Only a legacy (pre-unification) order has an SO number that differs from
            // its order number — new orders share one number, so nothing extra to show.
            const rawSoNumber = order.myobSoNumber || order.salesOrder?.salesOrderNumber;
            const soNumber = rawSoNumber && rawSoNumber !== order.orderNumber ? rawSoNumber : null;
            return (
              <div key={order.id} className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Link href={`/dashboard/owner/shop-orders/${order.id}`} className="tabular-nums text-[15px] font-bold text-slate-900 hover:text-brand-700 hover:underline">
                        {order.orderNumber}
                      </Link>
                      <Badge variant={st.variant} size="md">{st.label}</Badge>
                      {order.threeWayMatchResult === 'EXCEPTION' && order.status !== 'MATCH_EXCEPTION' && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Match exception
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-slate-600">
                      {order.customerName} · {order.customerEmail}
                    </div>
                    {soNumber && <div className="text-xs text-slate-400">SO: <span className="tabular-nums text-slate-600">{soNumber}</span></div>}
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="mr-1 text-[15px] font-bold tabular-nums text-slate-900">
                      {order.currency} {fmt(order.totalAmount)}
                    </span>
                    {order.status === 'PAID' && (
                      <button
                        onClick={() => handleRetryPo(order.id)}
                        disabled={retryingPoId === order.id}
                        title="Order is stuck at PAID — create Sales Order + Purchase Order"
                        className={ACT_PRIMARY}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        {retryingPoId === order.id ? 'Creating…' : 'Send PO to supplier'}
                      </button>
                    )}
                    {order.status === 'SO_CREATED' && (
                      <button
                        onClick={() => handleRetryPo(order.id)}
                        disabled={retryingPoId === order.id}
                        className={ACT_PRIMARY}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        {retryingPoId === order.id ? 'Retrying…' : 'Retry PO'}
                      </button>
                    )}
                    {canForceMatch && (
                      <button
                        onClick={() => handleForceMatch(order.id, order.status)}
                        disabled={forceMatchId === order.id}
                        title={order.status === 'MATCH_EXCEPTION' ? 'Override the match exception and force through' : 'Force bill creation, dispatch and warranty records'}
                        className={ACT_DANGER}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        {forceMatchId === order.id ? 'Forcing…' : order.status === 'MATCH_EXCEPTION' ? 'Override Match' : 'Force Through'}
                      </button>
                    )}
                    {demoTools && order.status === 'PO_SENT' && (
                      <button
                        onClick={() => handleSimulateInvoice(order.id)}
                        disabled={simulatingId === order.id}
                        className={ACT_PRIMARY}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {simulatingId === order.id ? 'Simulating…' : 'Simulate Invoice'}
                      </button>
                    )}
                    {order.status === 'INVOICE_RECEIVED' && (
                      <button
                        onClick={() => handleRunMatch(order.id)}
                        disabled={runningMatchId === order.id}
                        className={ACT_PRIMARY}
                      >
                        <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                        {runningMatchId === order.id ? 'Matching…' : 'Run 3-Way Match'}
                      </button>
                    )}
                    {order.status === 'MATCHED' && (
                      <button
                        onClick={() => handleCreateBill(order.id)}
                        disabled={creatingBillId === order.id}
                        className={ACT_PRIMARY}
                      >
                        <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                        {creatingBillId === order.id ? 'Creating…' : 'Create Supplier Bill'}
                      </button>
                    )}
                    {canDispatch && (
                      <button
                        onClick={() => setDispatchOrder({ id: order.id, orderNumber: order.orderNumber })}
                        className={ACT_PRIMARY}
                      >
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        Send Tracking
                      </button>
                    )}
                    {order.status === 'DISPATCHED' && (
                      <button
                        onClick={() => setDeliveredOrder({ id: order.id, orderNumber: order.orderNumber })}
                        className={ACT_PRIMARY}
                      >
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark Delivered
                      </button>
                    )}
                    <Link
                      href={`/dashboard/owner/shop-orders/${order.id}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
                    >
                      Details <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Pipeline progress trail */}
                <div className="mt-4 flex items-center gap-1 overflow-x-auto pb-1 text-xs font-semibold text-slate-500" aria-label="Order progress">
                  {PIPELINE_STEP_LABELS.map((step, i, arr) => {
                    const orderIdx = PIPELINE_STEPS.indexOf(order.status === 'SUPPLIER_PAID' ? 'BILL_CREATED' : order.status);
                    const stepIdx = PIPELINE_STEPS.indexOf(step.key);
                    const done = stepIdx <= orderIdx;
                    const current = stepIdx === orderIdx;
                    const isException = order.status === 'MATCH_EXCEPTION' && step.key === 'MATCHED';
                    return (
                      <span key={step.key} className="flex items-center gap-1 shrink-0">
                        <span
                          className={`rounded-md px-2 py-1 ${
                            isException
                              ? 'bg-rose-100 text-rose-700'
                              : current
                              ? 'bg-brand-600 text-white'
                              : done
                              ? 'bg-brand-50 text-brand-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {step.label}
                        </span>
                        {i < arr.length - 1 && <span className="text-slate-300" aria-hidden="true">›</span>}
                      </span>
                    );
                  })}
                </div>

                {/* Reference numbers */}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  {order.myobPoNumber && <span>PO: <strong className="text-slate-700">{order.myobPoNumber}</strong></span>}
                  {order.myobBillNumber && <span>Bill: <strong className="text-slate-700">{order.myobBillNumber}</strong></span>}
                  {order.myobInvoiceNumber && <span>Inv: <strong className="text-emerald-700">{order.myobInvoiceNumber}</strong></span>}
                  {order.sektorTrackingNumber && <span>Tracking: <strong className="text-slate-700">{order.sektorTrackingNumber}</strong></span>}
                  <span className="ml-auto">{fmtDate(order.createdAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="text-center text-sm text-slate-500">
          {filtered.length} order{filtered.length !== 1 ? 's' : ''} {search || statusFilter !== 'ALL' ? 'found' : 'total'}
        </p>
      )}

      {dispatchOrder && (
        <DispatchModal
          orderId={dispatchOrder.id}
          orderNumber={dispatchOrder.orderNumber}
          onClose={() => setDispatchOrder(null)}
          onDispatched={() => { setDispatchOrder(null); load(); }}
        />
      )}

      {deliveredOrder && (
        <DeliveredModal
          orderId={deliveredOrder.id}
          orderNumber={deliveredOrder.orderNumber}
          onClose={() => setDeliveredOrder(null)}
          onDelivered={() => { setDeliveredOrder(null); load(); }}
        />
      )}
    </div>
  );
}
