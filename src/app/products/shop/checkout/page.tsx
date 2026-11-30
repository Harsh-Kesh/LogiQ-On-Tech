'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/components/store/CartContext';
import { LockKeyhole, CreditCard, Truck } from 'lucide-react';
import { AU_STATES } from '@/lib/validation';
import { checkoutErrors, cleanCheckoutForm, type CheckoutErrors, type CheckoutForm } from '@/lib/checkout-validation';

const inputCls = (err?: string) =>
  `w-full px-4 py-2.5 rounded-xl border focus:outline-none text-sm ${
    err ? 'border-rose-400 focus:border-rose-600 bg-rose-50/40' : 'border-outline-variant focus:border-indigo-600'
  }`;

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-bold text-on-surface-variant mb-1.5">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}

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
  useEffect(() => {
    fetch('/api/store/freight').then((r) => (r.ok ? r.json() : null)).then(setFreight).catch(() => {});
  }, []);

  const currency = lines[0]?.currency || 'AUD';
  const freightExGst = freight?.amountExGst ?? 0;
  const taxTotal = Math.round((totalValue + freightExGst) * 0.1 * 100) / 100;
  const grandTotal = Math.round((totalValue + freightExGst + taxTotal) * 100) / 100;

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
      <div className="bg-surface pt-32 pb-20 min-h-screen">
        <div className="container mx-auto px-margin-desktop max-w-2xl text-center">
          <h1 className="text-3xl font-extrabold text-slate-950 mb-4">Your cart is empty</h1>
          <Link
            href="/products/shop"
            className="inline-block bg-slate-950 hover:bg-indigo-600 text-white font-bold text-sm px-6 py-3 rounded-full transition-colors"
            style={{ color: '#ffffff' }}
          >
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface pt-32 pb-20 min-h-screen">
      <div className="container mx-auto px-margin-desktop max-w-4xl">
        <h1 className="text-3xl md:text-4xl font-extrabold text-slate-950 mb-8">Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <form onSubmit={handleSubmit} className="lg:col-span-2 bg-white border border-outline-variant rounded-2xl p-6 space-y-5">
            <h2 className="font-bold text-slate-950">Your Details</h2>

            <Field label="Full Name *" error={shown('customerName')}>
              <input
                name="customerName" autoComplete="name" maxLength={100}
                value={form.customerName} onChange={set('customerName')} onBlur={blur('customerName')}
                aria-invalid={!!shown('customerName')}
                className={inputCls(shown('customerName'))}
                placeholder="Jane Smith"
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

            <h2 className="font-bold text-slate-950 pt-2">Delivery Address</h2>
            <p className="-mt-3 text-xs text-on-surface-variant">We deliver within Australia only.</p>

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
            <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr] gap-4">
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
                <select
                  name="state" autoComplete="address-level1"
                  value={form.state} onChange={set('state')} onBlur={blur('state')}
                  aria-invalid={!!shown('state')}
                  className={`${inputCls(shown('state'))} bg-white`}
                >
                  <option value="">Select</option>
                  {AU_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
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

            {error && (
              <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-slate-950 hover:bg-indigo-600 disabled:opacity-60 text-white font-bold text-sm px-6 py-3.5 rounded-full transition-colors flex items-center justify-center gap-2"
              style={{ color: '#ffffff' }}
            >
              <CreditCard className="w-4 h-4" />
              {submitting ? 'Redirecting to payment…' : `Pay ${currency} ${grandTotal.toFixed(2)} with Card`}
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-on-surface-variant">
              <LockKeyhole className="w-3.5 h-3.5 text-emerald-600" />
              Secure payment powered by Stripe. Your card details never touch our servers.
            </div>
          </form>

          {/* Order Summary */}
          <div className="bg-white border border-outline-variant rounded-2xl p-6">
            <h2 className="font-bold text-slate-950 mb-4">Order Summary</h2>
            <div className="space-y-3 mb-4 max-h-64 overflow-y-auto">
              {lines.map((l) => (
                <div key={l.sku} className="flex justify-between text-sm">
                  <span className="text-on-surface-variant truncate pr-2">
                    {l.quantity} × {l.itemName}
                  </span>
                  <span className="font-bold text-slate-950 tabular-nums shrink-0">
                    {l.currency} {(l.sellingPrice * l.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="border-t border-outline-variant pt-4 space-y-2">
              <div className="flex justify-between text-sm text-on-surface-variant">
                <span>Subtotal</span>
                <span className="tabular-nums">{currency} {totalValue.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm text-on-surface-variant">
                <span>Freight</span>
                <span className="tabular-nums">{!freight ? '…' : freightExGst > 0 ? `${currency} ${freightExGst.toFixed(2)}` : 'Free'}</span>
              </div>
              <div className="flex justify-between text-sm text-on-surface-variant">
                <span>GST (10%)</span>
                <span className="tabular-nums">{currency} {taxTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-slate-950 pt-2 border-t border-outline-variant">
                <span>Total</span>
                <span className="tabular-nums">{currency} {grandTotal.toFixed(2)}</span>
              </div>
            </div>
            <p className="text-[11px] text-on-surface-variant mt-4">
              GST included. A tax invoice will be emailed after your order is dispatched.
            </p>
            {freight && (
              <div className="mt-4 flex gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-3 text-xs text-slate-700">
                <Truck className="w-4 h-4 shrink-0 text-indigo-600 mt-0.5" />
                <p>
                  {freightExGst > 0 ? `A flat ${currency} ${freightExGst.toFixed(2)} + GST freight applies to each order.` : 'Freight is free on this order.'}{' '}
                  Questions about freight? Email us at{' '}
                  <a href={`mailto:${freight.inquiryEmail}?subject=Freight%20enquiry`} className="font-semibold text-indigo-700 hover:underline">
                    {freight.inquiryEmail}
                  </a>
                  .
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
