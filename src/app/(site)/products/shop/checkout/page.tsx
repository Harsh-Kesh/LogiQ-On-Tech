'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/components/store/CartContext';
import { AlertCircle, ArrowLeft, ArrowRight, ChevronDown, CreditCard, LockKeyhole, ShoppingCart, Truck } from 'lucide-react';
import { AU_STATES } from '@/lib/validation';
import { checkoutErrors, cleanCheckoutForm, type CheckoutErrors, type CheckoutForm } from '@/lib/checkout-validation';

const inputCls = (err?: string) =>
  `h-12 w-full rounded-xl border px-4 text-[15px] text-ink placeholder:text-slate-400 transition-colors ${
    err ? 'border-rose-400 bg-rose-50/40 focus:border-rose-600' : 'border-slate-300 bg-white focus:border-brand-500'
  }`;

// The <label> wraps its control, so every input is labelled without needing an id.
function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
        {children}
      </label>
      {error && (
        <p className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

// Light page: the fixed header is solid here (LIGHT_TOP), so reserve its height ourselves.
const PAGE = 'bg-slate-50 pb-16 pt-[calc(var(--lq-header-h)+32px)] md:pb-24';

export default function CheckoutPage() {
  const { lines, totalValue } = useCart();

  const [form, setForm] = useState<CheckoutForm>({
    customerName: '',
    customerEmail: '',
    customerPhone: '',
    line1: '',
    line2: '',
    suburb: '',
    state: '',
    postcode: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<CheckoutErrors>({});
  const [touched, setTouched] = useState<Partial<Record<keyof CheckoutForm, boolean>>>({});

  // Flat freight per order (ex GST) — the Stripe session charges whatever the server says, this is display only.
  const [freight, setFreight] = useState<{ amountExGst: number; inquiryEmail: string } | null>(null);
  const [freightFailed, setFreightFailed] = useState(false);
  const loadFreight = () => {
    setFreightFailed(false);
    fetch('/api/store/freight')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setFreight)
      .catch(() => setFreightFailed(true));
  };
  useEffect(loadFreight, []);

  // Same maths as the Stripe session: each unit price is rounded to the cent inc GST.
  const incCents = (exGst: number) => Math.round(exGst * 1.1 * 100);
  const currency = lines[0]?.currency || 'AUD';
  const freightExGst = freight?.amountExGst ?? 0;
  const grandTotal = (lines.reduce((sum, l) => sum + l.quantity * incCents(l.sellingPrice), 0) + (freightExGst > 0 ? incCents(freightExGst) : 0)) / 100;
  const taxTotal = Math.round((grandTotal - totalValue - freightExGst) * 100) / 100;

  // Re-check a field as the user types once they've left it (or tried to submit).
  const validate = (next: CheckoutForm) => setFieldErrors(checkoutErrors(cleanCheckoutForm(next)));
  const set = (key: keyof CheckoutForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const next = { ...form, [key]: e.target.value };
    setForm(next);
    if (touched[key]) validate(next);
  };
  const blur = (key: keyof CheckoutForm) => () => {
    setTouched((t) => ({ ...t, [key]: true }));
    validate(form);
  };
  const shown = (key: keyof CheckoutForm) => (touched[key] ? fieldErrors[key] : undefined);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (lines.length === 0) {
      setError('Your cart is empty.');
      return;
    }
    const errs = checkoutErrors(cleanCheckoutForm(form));
    setFieldErrors(errs);
    setTouched(Object.fromEntries(Object.keys(form).map((k) => [k, true])));
    if (Object.keys(errs).length > 0) {
      setError('Please fix the highlighted fields.');
      document.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/checkout/stripe-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fields) setFieldErrors(data.fields);
        setError(data.error || 'Something went wrong. Please try again.');
        setSubmitting(false);
        return;
      }
      // Redirect to Stripe-hosted checkout
      window.location.href = data.url;
    } catch {
      setError('Network error — please try again.');
      setSubmitting(false);
    }
  };

  if (lines.length === 0) {
    return (
      <div className={PAGE}>
        <div className="lq-container">
          <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <ShoppingCart className="mx-auto h-14 w-14 text-slate-300" aria-hidden="true" />
            <h1 className="mt-5 font-heading text-2xl font-bold text-ink">Your cart is empty</h1>
            <p className="mt-2 text-[15px] text-slate-600">Add a product or two, then come back here to pay.</p>
            <Link href="/products/shop" className="lq-btn lq-btn-primary mt-8">
              Browse products <ArrowRight className="lq-arrow" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={PAGE}>
      <div className="lq-container">
        <Link href="/products/shop/cart" className="lq-link text-sm text-slate-600">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to cart
        </Link>
        <h1 className="mb-8 mt-4 font-heading text-3xl font-extrabold text-ink md:text-4xl">Checkout</h1>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
          <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
            <fieldset className="space-y-5">
              <legend className="flex items-center gap-3 font-heading text-lg font-bold text-ink">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700" aria-hidden="true">1</span>
                Your details
              </legend>

              <Field label="Full Name *" error={shown('customerName')}>
                <input
                  name="customerName" autoComplete="name" maxLength={100}
                  value={form.customerName} onChange={set('customerName')} onBlur={blur('customerName')}
                  aria-invalid={!!shown('customerName')}
                  className={inputCls(shown('customerName'))}
                  placeholder="Jane Smith"
                />
              </Field>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field label="Email *" error={shown('customerEmail')}>
                  <input
                    name="customerEmail" type="email" autoComplete="email" inputMode="email" maxLength={254}
                    value={form.customerEmail} onChange={set('customerEmail')} onBlur={blur('customerEmail')}
                    aria-invalid={!!shown('customerEmail')}
                    className={inputCls(shown('customerEmail'))}
                    placeholder="jane@company.com"
                  />
                </Field>
                <Field label="Phone *" error={shown('customerPhone')}>
                  <input
                    name="customerPhone" type="tel" autoComplete="tel" inputMode="tel" maxLength={20}
                    value={form.customerPhone} onChange={set('customerPhone')} onBlur={blur('customerPhone')}
                    aria-invalid={!!shown('customerPhone')}
                    className={inputCls(shown('customerPhone'))}
                    placeholder="0412 345 678"
                  />
                </Field>
              </div>
            </fieldset>

            <hr className="border-slate-100" />

            <fieldset className="space-y-5">
              <legend className="mb-1 flex items-center gap-3 font-heading text-lg font-bold text-ink">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700" aria-hidden="true">2</span>
                Delivery address
              </legend>
              <p className="!mt-1 text-[15px] text-slate-600">We deliver within Australia only.</p>

              <Field label="Street Address *" error={shown('line1')}>
                <input
                  name="line1" autoComplete="address-line1" maxLength={120}
                  value={form.line1} onChange={set('line1')} onBlur={blur('line1')}
                  aria-invalid={!!shown('line1')}
                  className={inputCls(shown('line1'))}
                  placeholder="12 Smith St"
                />
              </Field>
              <Field label="Unit, level, building (optional)" error={shown('line2')}>
                <input
                  name="line2" autoComplete="address-line2" maxLength={120}
                  value={form.line2} onChange={set('line2')} onBlur={blur('line2')}
                  className={inputCls(shown('line2'))}
                  placeholder="Unit 4, Level 2"
                />
              </Field>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-[2fr_1fr_1fr]">
                <Field label="Suburb *" error={shown('suburb')}>
                  <input
                    name="suburb" autoComplete="address-level2" maxLength={60}
                    value={form.suburb} onChange={set('suburb')} onBlur={blur('suburb')}
                    aria-invalid={!!shown('suburb')}
                    className={inputCls(shown('suburb'))}
                    placeholder="Sydney"
                  />
                </Field>
                <Field label="State *" error={shown('state')}>
                  <span className="relative block">
                    <select
                      name="state" autoComplete="address-level1"
                      value={form.state} onChange={set('state')} onBlur={blur('state')}
                      aria-invalid={!!shown('state')}
                      className={`${inputCls(shown('state'))} appearance-none bg-white pr-10`}
                    >
                      <option value="">Select</option>
                      {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  </span>
                </Field>
                <Field label="Postcode *" error={shown('postcode')}>
                  <input
                    name="postcode" autoComplete="postal-code" inputMode="numeric" maxLength={4}
                    value={form.postcode} onChange={set('postcode')} onBlur={blur('postcode')}
                    aria-invalid={!!shown('postcode')}
                    className={inputCls(shown('postcode'))}
                    placeholder="2000"
                  />
                </Field>
              </div>
            </fieldset>

            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] text-rose-800">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                {error}
              </div>
            )}

            {freightFailed && (
              <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[15px] text-amber-900">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  We couldn&apos;t load the freight charge, so the total isn&apos;t final yet.{' '}
                  <button type="button" onClick={loadFreight} className="font-semibold underline underline-offset-2">Try again</button>
                </span>
              </div>
            )}

            <button type="submit" disabled={submitting || !freight} className="lq-btn lq-btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60">
              <CreditCard aria-hidden="true" />
              {submitting ? 'Redirecting to payment…' : !freight ? 'Calculating total…' : `Pay ${currency} ${grandTotal.toFixed(2)} with Card`}
            </button>

            <p className="flex items-center justify-center gap-2 text-center text-sm text-slate-600">
              <LockKeyhole className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              Secure payment powered by Stripe. Your card details never touch our servers.
            </p>
          </form>

          {/* Order Summary */}
          <aside aria-labelledby="checkout-summary" className="rounded-3xl border border-slate-200 bg-white p-6 lg:sticky lg:top-[calc(var(--lq-header-h)+24px)]">
            <h2 id="checkout-summary" className="font-heading text-lg font-bold text-ink">Order summary</h2>
            <ul className="mt-5 max-h-64 space-y-3 overflow-y-auto">
              {lines.map((l) => (
                <li key={l.sku} className="flex justify-between gap-3 text-[15px]">
                  <span className="min-w-0 truncate text-slate-600">
                    <span className="tabular-nums">{l.quantity}</span> × {l.itemName}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">
                    {l.currency} {(l.sellingPrice * l.quantity).toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-5 space-y-3 border-t border-slate-200 pt-5 text-[15px] text-slate-600">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{currency} {totalValue.toFixed(2)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Freight</dt>
                <dd className="tabular-nums">{!freight ? '…' : freightExGst > 0 ? `${currency} ${freightExGst.toFixed(2)}` : 'Free'}</dd>
              </div>
              <div className="flex justify-between">
                <dt>GST (10%)</dt>
                <dd className="tabular-nums">{currency} {taxTotal.toFixed(2)}</dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-slate-200 pt-4 text-ink">
                <dt className="font-bold">Total</dt>
                <dd className="font-heading text-2xl font-extrabold tabular-nums">{currency} {grandTotal.toFixed(2)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-sm text-slate-500">
              GST included. A tax invoice will be emailed after your order is dispatched.
            </p>
            {freight && (
              <div className="mt-4 flex gap-3 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3.5 text-sm text-slate-700">
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                <p>
                  {freightExGst > 0 ? `A flat ${currency} ${freightExGst.toFixed(2)} + GST freight applies to each order.` : 'Freight is free on this order.'}{' '}
                  Questions about freight? Email us at{' '}
                  <a href={`mailto:${freight.inquiryEmail}?subject=Freight%20enquiry`} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
                    {freight.inquiryEmail}
                  </a>
                  .
                </p>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
