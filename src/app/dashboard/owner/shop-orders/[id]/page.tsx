'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft, Package, User, MapPin, CreditCard, Truck,
  Check, CheckCircle2, Clock, Send, Mail, ExternalLink, FileText,
  RotateCcw, ShieldAlert, AlertTriangle, Search,
  Scale, Receipt,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Toast, type ToastType } from '@/components/ui/Toast';
import { orderStatus } from '@/lib/order-status';
import DispatchModal, { DeliveredModal } from '@/components/orders/DispatchModal';
import { carrierLabel, trackingUrl } from '@/lib/carriers';

interface OrderItem {
  id: string;
  itemCode: string;
  itemName: string;
  quantity: number;
  unitPrice: string | number;
  taxPercent: string | number;
  lineTotal: string | number;
}

interface Order {
  demoTools?: boolean;
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  deliveryAddress: string;
  currency: string;
  subtotal: string | number;
  taxTotal: string | number;
  totalAmount: string | number;
  freight?: string | number;
  status: string;
  stripeSessionId?: string;
  stripePaymentId?: string;
  paidAt?: string;
  createdAt: string;
  // MYOB / supplier
  myobSoNumber?: string;
  myobPoNumber?: string;
  myobBillNumber?: string;
  myobInvoiceNumber?: string;
  sektorTrackingNumber?: string | null;
  trackingCarrier?: string | null;
  dispatchedAt?: string | null;
  estimatedDeliveryAt?: string | null;
  fulfilledAt?: string | null;
  matchedAt?: string | null;
  supplierInvoiceReceivedAt?: string | null;
  threeWayMatchResult?: string | null;
  threeWayMatchNotes?: string | null;
  sektorStatus?: string | null;
  poEmailSentTo?: string;
  poEmailSentAt?: string;
  // SO link
  salesOrder?: {
    salesOrderNumber: string;
    status: string;
  } | null;
  // The actual invoice the supplier sent — resolved server-side by PO number,
  // same as Traceability does, since this isn't a real FK off the order.
  supplierInvoice?: {
    vendorInvoiceNumber: string;
    vendorName: string;
    invoiceDate: string;
    dueDate: string;
    invoiceAmount: string | number;
    status: string;
  } | null;
  items: OrderItem[];
}

const PIPELINE_STEPS = ['PAID', 'SO_CREATED', 'PO_SENT', 'INVOICE_RECEIVED', 'MATCHED', 'BILL_CREATED', 'DISPATCHED', 'FULFILLED'];
const PIPELINE_STEP_LABELS = [
  { key: 'PAID', label: 'Payment received', icon: CreditCard },
  { key: 'SO_CREATED', label: 'Order created', icon: Package },
  { key: 'PO_SENT', label: 'PO sent', icon: Send },
  { key: 'INVOICE_RECEIVED', label: 'Invoice received', icon: FileText },
  { key: 'MATCHED', label: '3-way matched', icon: CheckCircle2 },
  { key: 'BILL_CREATED', label: 'Bill created', icon: FileText },
  { key: 'DISPATCHED', label: 'Dispatched', icon: Truck },
  { key: 'FULFILLED', label: 'Delivered', icon: CheckCircle2 },
];

// SUPPLIER_PAID only exists on orders from before the supplier-payment step was removed.
const DISPATCH_ELIGIBLE = new Set(['BILL_CREATED', 'SUPPLIER_PAID']);
const FORCE_MATCH_ELIGIBLE = new Set(['MATCH_EXCEPTION', 'MATCHED', 'INVOICE_RECEIVED']);

/** What the owner sees in the "Next step" panel for each status. */
const NEXT_STEP: Record<string, string> = {
  PENDING_PAYMENT: 'Waiting for the customer to finish paying. Nothing to do yet.',
  PAID: "Payment is in, but the purchase order hasn't reached the supplier yet. Send it now.",
  SO_CREATED: "The purchase order hasn't reached the supplier yet. Send it now.",
  PO_SENT: "Waiting for the supplier's invoice. It is read from the accounts mailbox and matched automatically when it arrives.",
  INVOICE_RECEIVED: 'The supplier invoice is in. Run the 3-way match to check it against the purchase order.',
  MATCH_EXCEPTION: "The supplier invoice is outside tolerance of the purchase order. Check the variance under Supplier and fulfilment, then override if it's correct.",
  MATCHED: 'Invoice matched. Create the supplier bill to move the order on to dispatch.',
  BILL_CREATED: 'Ready to dispatch. Add the courier and tracking number: the customer is emailed straight away.',
  SUPPLIER_PAID: 'Ready to dispatch. Add the courier and tracking number: the customer is emailed straight away.',
  DISPATCHED: 'In transit. Tracking is checked every hour and the order is marked delivered when the courier confirms it.',
  FULFILLED: 'Delivered. Nothing left to do.',
  CANCELLED: 'This order was cancelled.',
};

type Busy = null | 'po' | 'force' | 'sim' | 'match' | 'bill' | 'courier';

export default function ShopOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [showDeliveredModal, setShowDeliveredModal] = useState(false);

  const load = () => {
    fetch(`/api/storefront/orders/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((o) => { setOrder(o); setError(''); })
      .catch((status) => setError(status === 404 ? 'This order does not exist.' : 'The order could not be loaded. Try again.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  /** POST an order action. Network failures come back as { ok: false } instead of throwing. */
  async function act(key: Exclude<Busy, null>, url: string): Promise<{ ok: boolean; data: any }> {
    setBusy(key);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storefrontOrderId: order!.id }),
      });
      return { ok: res.ok, data: await res.json().catch(() => ({})) };
    } catch {
      return { ok: false, data: { error: "We couldn't reach the server. Check your connection and try again." } };
    } finally {
      setBusy(null);
    }
  }

  const fail = (data: any, fallback: string) => setToast({ type: 'error', message: data?.error || fallback });

  const handleRetryPo = async () => {
    if (!confirm('Send the purchase order to the supplier now?')) return;
    const { ok, data } = await act('po', '/api/myob/po');
    if (!ok) return fail(data, 'The purchase order was not sent.');
    setToast({ type: 'success', message: `PO ${data.poNumber} sent to the supplier.` });
    load();
  };

  const handleForceMatch = async () => {
    const what = order!.status === 'MATCH_EXCEPTION'
      ? 'accept the supplier invoice as it is and override the match exception'
      : 'run the remaining steps (match, bill, dispatch) now';
    if (!confirm(`This will ${what}. The invoice amount is not changed. Continue?`)) return;
    const { ok, data } = await act('force', '/api/demo/force-match');
    if (!ok) return fail(data, 'The override did not go through.');
    setToast({ type: 'success', message: `Override applied. The order is now: ${orderStatus(data.orderStatus).label}.` });
    load();
  };

  const handleSimulateInvoice = async () => {
    if (!confirm('Create a test supplier invoice for this order? (Test environments only.)')) return;
    const { ok, data } = await act('sim', '/api/demo/simulate-invoice');
    if (!ok) return fail(data, 'The test invoice was not created.');
    const parts = [`Test invoice ${data.invoiceNumber} received.`];
    if (data.matched !== undefined) parts.push(data.matched ? 'Match passed.' : 'Match exception: check the variance.');
    if (data.billNumber) parts.push(`Bill ${data.billNumber} created.`);
    if (data.dispatched) parts.push('Tracking emailed to the customer.');
    setToast({ type: data.matched === false ? 'warning' : 'success', message: parts.join(' ') });
    load();
  };

  const handleRunMatch = async () => {
    const { ok, data } = await act('match', '/api/demo/run-match');
    if (!ok) return fail(data, 'The match could not run.');
    setToast({ type: data.matched ? 'success' : 'warning', message: data.matched ? 'Match passed.' : `Match exception. ${data.notes || ''}` });
    load();
  };

  const handleCreateBill = async () => {
    const { ok, data } = await act('bill', '/api/demo/create-bill');
    if (!ok) return fail(data, 'The supplier bill was not created.');
    setToast({
      type: 'success',
      message: `Bill ${data.billNumber} created. ${data.dispatched ? 'Tracking emailed to the customer.' : 'Add tracking to dispatch.'}`,
    });
    load();
  };

  const handleCheckCourier = async () => {
    const { ok, data } = await act('courier', `/api/storefront/orders/${order!.id}/check-tracking`);
    if (!ok) return fail(data, 'The courier check failed.');
    if (data.outcome === 'no_tracker') {
      setToast({ type: 'info', message: "This courier isn't checked automatically. Use Mark delivered once the customer has the goods." });
    } else if (data.delivered) {
      setToast({ type: 'success', message: 'The courier reports it delivered. The order is complete and the customer has been emailed.' });
    } else {
      const eta = data.estimatedDelivery ? ` Estimated delivery ${new Date(data.estimatedDelivery).toLocaleDateString('en-AU')}.` : '';
      setToast({ type: 'info', message: `Not delivered yet. Courier status: ${String(data.status).replace(/_/g, ' ').toLowerCase()}.${eta}` });
    }
    load();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-4" aria-busy="true" aria-label="Loading order">
        <div className="h-16 w-72 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-2" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <Package className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
        <p className="mt-4 text-base font-semibold text-ink">{error || 'This order does not exist.'}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {error !== 'This order does not exist.' && (
            <Button onClick={() => { setLoading(true); load(); }} leftIcon={<RotateCcw className="h-4 w-4" />}>Try again</Button>
          )}
          <Link href="/dashboard/owner/shop-orders" className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm font-semibold text-brand-700 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to shop orders
          </Link>
        </div>
      </div>
    );
  }

  const money = (v: string | number) => `${order.currency} ${Number(v).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  const currentStepIdx = PIPELINE_STEPS.indexOf(order.status === 'SUPPLIER_PAID' ? 'BILL_CREATED' : order.status === 'MATCH_EXCEPTION' ? 'MATCHED' : order.status);
  const isException = order.status === 'MATCH_EXCEPTION';
  const canDispatch = DISPATCH_ELIGIBLE.has(order.status);
  const canForceMatch = FORCE_MATCH_ELIGIBLE.has(order.status);
  // TNT's per-consignment link has to be looked up server-side, so go via our redirect route.
  const trackUrl = !order.sektorTrackingNumber ? null
    : order.trackingCarrier === 'tnt' ? `/api/storefront/orders/${order.id}/track`
    : trackingUrl(order.trackingCarrier, order.sektorTrackingNumber);
  const status = orderStatus(order.status);
  const soNumber = order.myobSoNumber || order.salesOrder?.salesOrderNumber;
  const hasSupplierInfo = Boolean(
    (soNumber && soNumber !== order.orderNumber) || order.myobPoNumber || order.poEmailSentTo || order.myobBillNumber ||
    order.myobInvoiceNumber || order.supplierInvoice || order.sektorTrackingNumber || order.threeWayMatchNotes
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/dashboard/owner/shop-orders" className="mb-3 inline-flex min-h-[32px] items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-ink">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Shop orders
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="tabular-nums text-2xl font-extrabold tracking-tight text-ink">{order.orderNumber}</h1>
            <Badge variant={status.variant} size="md">{status.label}</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Placed {fmtDate(order.createdAt)} by <span className="font-medium text-slate-900">{order.customerName}</span>
          </p>
        </div>
        <Link
          href={`/dashboard/owner/traceability?orderId=${order.id}`}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:border-slate-400 hover:text-ink"
        >
          <Search className="h-4 w-4" aria-hidden="true" /> Full history
        </Link>
      </div>

      {/* Next step */}
      <section
        aria-labelledby="next-step"
        className={`rounded-2xl border bg-white p-5 shadow-sm ${isException ? 'border-rose-200' : 'border-[var(--lqa-line)]'}`}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${isException ? 'bg-rose-50 text-rose-600' : order.status === 'FULFILLED' ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-700'}`}>
              {isException ? <AlertTriangle className="h-5 w-5" aria-hidden="true" /> : order.status === 'FULFILLED' ? <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> : <Clock className="h-5 w-5" aria-hidden="true" />}
            </span>
            <div>
              <h2 id="next-step" className="text-base font-bold text-ink">Next step</h2>
              <p className="mt-0.5 max-w-2xl text-sm leading-6 text-slate-600">{NEXT_STEP[order.status] || 'No action needed.'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {(order.status === 'PAID' || order.status === 'SO_CREATED') && (
              <Button onClick={handleRetryPo} isLoading={busy === 'po'} leftIcon={<Send className="h-4 w-4" />}>Send PO to supplier</Button>
            )}
            {order.demoTools && order.status === 'PO_SENT' && (
              <Button variant="outline" onClick={handleSimulateInvoice} isLoading={busy === 'sim'} leftIcon={<FileText className="h-4 w-4" />}>Simulate invoice (test)</Button>
            )}
            {order.status === 'INVOICE_RECEIVED' && (
              <Button onClick={handleRunMatch} isLoading={busy === 'match'} leftIcon={<Scale className="h-4 w-4" />}>Run 3-way match</Button>
            )}
            {order.status === 'MATCHED' && (
              <Button onClick={handleCreateBill} isLoading={busy === 'bill'} leftIcon={<Receipt className="h-4 w-4" />}>Create supplier bill</Button>
            )}
            {canDispatch && (
              <Button onClick={() => setShowDispatchModal(true)} leftIcon={<Truck className="h-4 w-4" />}>Add tracking and dispatch</Button>
            )}
            {order.status === 'DISPATCHED' && (
              <>
                <Button variant="outline" onClick={handleCheckCourier} isLoading={busy === 'courier'} leftIcon={<RotateCcw className="h-4 w-4" />}>Check courier now</Button>
                <Button onClick={() => setShowDeliveredModal(true)} leftIcon={<CheckCircle2 className="h-4 w-4" />}>Mark delivered</Button>
              </>
            )}
            {canForceMatch && (
              <Button
                variant={isException ? 'danger' : 'outline'}
                onClick={handleForceMatch}
                isLoading={busy === 'force'}
                leftIcon={<ShieldAlert className="h-4 w-4" />}
              >
                {isException ? 'Override match' : 'Force through'}
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Progress */}
      <section aria-labelledby="progress" className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5">
        <h2 id="progress" className="sr-only">Order progress</h2>
        <ol className="lqa-scroll flex overflow-x-auto pb-1">
          {PIPELINE_STEP_LABELS.map((stage, i) => {
            const stepIdx = PIPELINE_STEPS.indexOf(stage.key);
            const done = stepIdx < currentStepIdx || order.status === 'FULFILLED';
            const current = stepIdx === currentStepIdx && order.status !== 'FULFILLED';
            const failed = isException && stage.key === 'MATCHED';
            const Icon = done ? Check : stage.icon;
            return (
              <li key={stage.key} className="relative flex min-w-[104px] flex-1 flex-col items-center text-center" aria-current={current ? 'step' : undefined}>
                {i > 0 && (
                  <span
                    aria-hidden="true"
                    className={`absolute right-1/2 top-4 h-0.5 w-full ${stepIdx <= currentStepIdx ? (failed ? 'bg-rose-400' : 'bg-brand-600') : 'bg-slate-200'}`}
                  />
                )}
                <span
                  className={`relative z-10 grid h-8 w-8 place-items-center rounded-full border-2 ${
                    failed ? 'border-rose-500 bg-rose-500 text-white'
                      : done ? 'border-brand-600 bg-brand-600 text-white'
                      : current ? 'border-brand-600 bg-white text-brand-700 ring-4 ring-brand-100'
                      : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className={`mt-2 px-1 text-xs font-semibold leading-tight ${done || current ? 'text-ink' : 'text-slate-500'}`}>
                  {failed ? 'Match exception' : stage.label}
                </span>
                <span className="sr-only">{failed ? '(needs attention)' : done ? '(done)' : current ? '(current step)' : '(not started)'}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          {/* Items */}
          <section aria-labelledby="items" className="overflow-hidden rounded-2xl border border-[var(--lqa-line)] bg-white">
            <div className="flex items-center gap-2 border-b border-[var(--lqa-line)] px-5 py-4">
              <Package className="h-4 w-4 text-brand-700" aria-hidden="true" />
              <h2 id="items" className="text-sm font-bold text-ink">Items</h2>
              <span className="text-sm text-slate-500">({order.items.length})</span>
            </div>
            <div className="lqa-scroll overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-2.5">Item</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Qty</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Unit (ex GST)</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{item.itemName}</div>
                        <div className="tabular-nums text-xs text-slate-500">{item.itemCode}</div>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-900">{item.quantity}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-700">{money(item.unitPrice)}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-900">{money(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Supplier and fulfilment */}
          {hasSupplierInfo && (
            <section aria-labelledby="supplier" className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5">
              <div className="mb-4 flex items-center gap-2">
                <Truck className="h-4 w-4 text-brand-700" aria-hidden="true" />
                <h2 id="supplier" className="text-sm font-bold text-ink">Supplier and fulfilment</h2>
              </div>
              <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
                {(order.myobPoNumber || order.poEmailSentTo || (soNumber && soNumber !== order.orderNumber)) && (
                  <Group title="Purchase order">
                    {soNumber && soNumber !== order.orderNumber && (
                      <Row label="Legacy sales order" value={<span className="tabular-nums">{soNumber}</span>} />
                    )}
                    {order.myobPoNumber && <Row label="PO number" value={order.myobPoNumber} mono />}
                    {order.poEmailSentTo && (
                      <Row stack label="Emailed to" value={<a href={`mailto:${order.poEmailSentTo}`} className="text-brand-700 hover:underline">{order.poEmailSentTo}</a>} />
                    )}
                    {order.poEmailSentAt && <Row label="Sent" value={fmtDate(order.poEmailSentAt)} />}
                  </Group>
                )}

                {order.supplierInvoice && (
                  <Group title="Supplier invoice">
                    <Row label="Invoice" value={order.supplierInvoice.vendorInvoiceNumber} mono />
                    <Row label="From" value={order.supplierInvoice.vendorName} />
                    <Row label="Dated" value={fmtDate(order.supplierInvoice.invoiceDate)} />
                    <Row label="Amount" value={money(order.supplierInvoice.invoiceAmount)} />
                    <Row
                      label="Status"
                      value={
                        <Badge variant={order.supplierInvoice.status === 'DISPUTED' ? 'danger' : order.supplierInvoice.status === 'APPROVED' ? 'success' : 'neutral'}>
                          {order.supplierInvoice.status.replace(/_/g, ' ').toLowerCase()}
                        </Badge>
                      }
                    />
                    {order.supplierInvoiceReceivedAt && <Row label="Received" value={fmtDate(order.supplierInvoiceReceivedAt)} />}
                  </Group>
                )}

                {order.threeWayMatchNotes && (
                  <Group title="3-way match">
                    <div>
                      <dt className="sr-only">Result</dt>
                      <dd className={`text-sm leading-6 ${order.threeWayMatchResult === 'EXCEPTION' ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {order.threeWayMatchNotes}
                      </dd>
                    </div>
                    {order.matchedAt && <Row label="Matched" value={fmtDate(order.matchedAt)} />}
                  </Group>
                )}

                {order.myobBillNumber && (
                  <Group title="Supplier bill" hint="What we owe the supplier, created once their invoice matches.">
                    <Row label="Bill" value={order.myobBillNumber} mono />
                  </Group>
                )}

                {order.sektorTrackingNumber && (
                  <Group title="Shipment">
                    <Row label="Carrier" value={carrierLabel(order.trackingCarrier)} />
                    <Row
                      label="Tracking"
                      value={trackUrl
                        ? <a href={trackUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 tabular-nums text-brand-700 hover:underline">{order.sektorTrackingNumber}<ExternalLink className="h-3.5 w-3.5" aria-label="(opens in a new tab)" /></a>
                        : <span className="tabular-nums">{order.sektorTrackingNumber}</span>}
                    />
                    {order.dispatchedAt && <Row label="Dispatched" value={fmtDate(order.dispatchedAt)} />}
                    {order.estimatedDeliveryAt && order.status !== 'FULFILLED' && (
                      <Row label="Expected" value={new Date(order.estimatedDeliveryAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })} />
                    )}
                    {order.status === 'FULFILLED' && order.fulfilledAt && <Row label="Delivered" value={fmtDate(order.fulfilledAt)} />}
                  </Group>
                )}

                {order.myobInvoiceNumber && (
                  <Group title="Customer tax invoice">
                    <Row label="Invoice" value={order.myobInvoiceNumber} mono />
                  </Group>
                )}
              </div>
              <div className="mt-5 border-t border-slate-100 pt-4">
                <Link href="/dashboard/owner/orders-mailbox?tab=sent" className="inline-flex min-h-[32px] items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
                  <Mail className="h-4 w-4" aria-hidden="true" /> Emails sent for this order
                </Link>
              </div>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {/* Customer */}
          <section aria-labelledby="customer" className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5">
            <div className="mb-3 flex items-center gap-2">
              <User className="h-4 w-4 text-brand-700" aria-hidden="true" />
              <h2 id="customer" className="text-sm font-bold text-ink">Customer</h2>
            </div>
            <p className="font-semibold text-slate-900">{order.customerName}</p>
            <a href={`mailto:${order.customerEmail}`} className="break-all text-sm text-brand-700 hover:underline">{order.customerEmail}</a>
            <div className="mt-3 flex items-start gap-2 border-t border-slate-100 pt-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <p className="text-sm leading-6 text-slate-700">{order.deliveryAddress}</p>
            </div>
          </section>

          {/* Payment */}
          <section aria-labelledby="payment" className="rounded-2xl border border-[var(--lqa-line)] bg-white p-5">
            <div className="mb-3 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-brand-700" aria-hidden="true" />
              <h2 id="payment" className="text-sm font-bold text-ink">Payment</h2>
            </div>
            <dl className="space-y-2">
              <Row label="Paid" value={fmtDate(order.paidAt)} />
              {order.stripePaymentId && <Row label="Stripe" value={<span className="block max-w-[180px] truncate tabular-nums text-xs text-slate-600" title={order.stripePaymentId}>{order.stripePaymentId}</span>} />}
            </dl>
            <dl className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              <Row label="Subtotal (ex GST)" value={money(order.subtotal)} />
              {Number(order.freight) > 0 && <Row label="Freight (ex GST)" value={money(order.freight!)} />}
              <Row label="GST" value={money(order.taxTotal)} />
              <div className="flex items-baseline justify-between gap-4 border-t border-slate-100 pt-2">
                <dt className="text-sm font-bold text-ink">Total paid</dt>
                <dd className="text-lg font-extrabold tabular-nums text-ink">{money(order.totalAmount)}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {showDispatchModal && (
        <DispatchModal
          orderId={order.id}
          orderNumber={order.orderNumber}
          onClose={() => setShowDispatchModal(false)}
          onDispatched={() => { setShowDispatchModal(false); load(); }}
        />
      )}

      {showDeliveredModal && (
        <DeliveredModal
          orderId={order.id}
          orderNumber={order.orderNumber}
          onClose={() => setShowDeliveredModal(false)}
          onDelivered={() => { setShowDeliveredModal(false); load(); }}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      <dl className="mt-2 space-y-2">{children}</dl>
    </div>
  );
}

/** Label and value on one line; `stack` puts the value under the label (long emails). */
function Row({ label, value, mono, stack }: { label: string; value: React.ReactNode; mono?: boolean; stack?: boolean }) {
  if (stack) {
    return (
      <div>
        <dt className="text-sm text-slate-500">{label}</dt>
        <dd className={`mt-0.5 break-all text-sm text-slate-900 ${mono ? 'tabular-nums' : 'font-medium'}`}>{value}</dd>
      </div>
    );
  }
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className={`text-right text-sm text-slate-900 ${mono ? 'tabular-nums' : 'font-medium'}`}>{value}</dd>
    </div>
  );
}
