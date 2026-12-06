'use client';

export const dynamic = 'force-dynamic';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Check, Info, Loader2, Mail } from 'lucide-react';
import { useCart } from '@/components/store/CartContext';

interface OrderDetails {
  orderNumber: string;
  status: string;
  customerName: string;
  totalAmount: number;
  currency: string;
}

// Light page: the fixed header is solid here (LIGHT_TOP), so reserve its height ourselves.
const PAGE = 'bg-slate-50 pb-20 pt-[calc(var(--lq-header-h)+48px)] md:pb-28 md:pt-[calc(var(--lq-header-h)+72px)]';

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const legacyOrderNumber = searchParams.get('order');
  const { clear } = useCart();

  const [details, setDetails] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(!!sessionId);
  const [error, setError] = useState('');

  // Clear cart immediately when landing here from Stripe
  useEffect(() => {
    if (sessionId) clear();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!sessionId) return;
    let attempts = 0;
    const maxAttempts = 10;
    const poll = async () => {
      attempts++;
      try {
        const res = await fetch(`/api/checkout/order-status?session_id=${sessionId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.orderNumber) {
            setDetails(data);
            setLoading(false);
            return;
          }
        }
      } catch {}
      if (attempts < maxAttempts) {
        setTimeout(poll, 1500);
      } else {
        setLoading(false);
        setError('Your payment was received. Your order confirmation email will arrive shortly.');
      }
    };
    poll();
  }, [sessionId]);

  const orderNumber = details?.orderNumber || legacyOrderNumber;

  if (loading) {
    return (
      <div className={PAGE}>
        <div className="lq-container text-center" role="status" aria-live="polite">
          <Loader2 className="mx-auto h-12 w-12 animate-spin text-brand-600" aria-hidden="true" />
          <p className="mt-6 font-heading text-xl font-extrabold text-ink">Confirming your order…</p>
          <p className="mt-2 text-[15px] text-slate-600">Processing your payment — just a moment</p>
        </div>
      </div>
    );
  }

  const firstName = details?.customerName?.split(' ')[0];

  return (
    <div className={PAGE}>
      <div className="lq-container">
        <div className="mx-auto max-w-lg text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-[#5770FF] text-white shadow-[0_0_0_12px_rgba(129,16,255,0.1)]">
            <Check className="h-9 w-9" strokeWidth={2.5} aria-hidden="true" />
          </div>

          <p className="lq-eyebrow mt-8">Payment confirmed</p>
          <h1 className="mt-3 font-heading text-3xl font-extrabold text-ink md:text-4xl">
            {firstName ? `Thank you, ${firstName}!` : 'Thank you!'}
          </h1>
          <p className="mt-3 text-base text-slate-600">
            {sessionId
              ? 'Your payment is confirmed and your order is being processed.'
              : 'Your order has been received.'}
          </p>

          {/* Order details card */}
          {(orderNumber || details) && !error && (
            <dl className="mt-8 space-y-3 rounded-3xl border border-slate-200 bg-white px-6 py-5 text-left">
              {orderNumber && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-sm font-semibold text-slate-500">Order number</dt>
                  <dd className="font-heading text-[15px] font-bold tabular-nums text-ink">{orderNumber}</dd>
                </div>
              )}
              {details?.totalAmount && (
                <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-3">
                  <dt className="text-sm font-semibold text-slate-500">Total paid</dt>
                  <dd className="font-heading text-lg font-extrabold tabular-nums text-ink">
                    {details.currency} {Number(details.totalAmount).toFixed(2)}
                  </dd>
                </div>
              )}
            </dl>
          )}

          {error && (
            <div className="mt-8 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-[15px] text-amber-900">
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}

          <p className="mt-6 flex items-center justify-center gap-2 text-[15px] text-slate-600">
            <Mail className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            A confirmation email is on its way to you.
          </p>

          <Link href="/products/shop" className="lq-btn lq-btn-primary mt-8">
            Continue shopping <ArrowRight className="lq-arrow" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-slate-50" />}>
      <ConfirmationContent />
    </Suspense>
  );
}
