'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Package, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useCart } from '@/components/store/CartContext';
import { MAX_LINE_QTY } from '@/lib/checkout-validation';
import { intError } from '@/lib/validation';

const MAX_QTY = MAX_LINE_QTY; // same cap the checkout enforces

const stepCls =
  'flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40';

export default function CartPage() {
  const { lines, updateQuantity, removeItem, totalValue } = useCart();
  const currency = lines[0]?.currency || 'AUD';
  const taxTotal = Math.round(totalValue * 0.1 * 100) / 100;
  const grandTotal = Math.round((totalValue + taxTotal) * 100) / 100;

  // Lets a shopper type a quantity directly instead of only clicking +/- one at a time.
  // Kept as local draft text (not committed to the cart) while typing, so an in-progress
  // edit like clearing the field doesn't briefly collapse the line to quantity 0.
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setQtyDrafts((prev) => {
      const next = { ...prev };
      for (const l of lines) {
        if (next[l.sku] === undefined) next[l.sku] = String(l.quantity);
      }
      return next;
    });
  }, [lines]);

  const [qtyErrors, setQtyErrors] = useState<Record<string, string>>({});

  // Invalid input (blank, decimal, 0, > MAX_QTY) keeps the previous quantity and shows why.
  const commitQty = (sku: string, raw: string, fallback: number) => {
    const err = intError(raw, 'Quantity', 1, MAX_QTY);
    const next = err ? fallback : Number(raw.trim());
    updateQuantity(sku, next);
    setQtyDrafts((prev) => ({ ...prev, [sku]: String(next) }));
    setQtyErrors((prev) => {
      const copy = { ...prev };
      if (err) copy[sku] = err;
      else delete copy[sku];
      return copy;
    });
  };

  return (
    // Light page: the fixed header is solid here (LIGHT_TOP), so reserve its height ourselves.
    <div className="bg-slate-50 pb-16 pt-[calc(var(--lq-header-h)+32px)] md:pb-24">
      <div className="lq-container">
        <p className="lq-eyebrow">Shop</p>
        <h1 className="mb-8 mt-3 font-heading text-3xl font-extrabold text-ink md:text-4xl">Your cart</h1>

        {lines.length === 0 ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <ShoppingCart className="mx-auto h-14 w-14 text-slate-300" aria-hidden="true" />
            <p className="mt-5 font-heading text-xl font-bold text-ink">Your cart is empty.</p>
            <p className="mt-2 text-[15px] text-slate-600">Browse the shop to add scanners, mobile computers, RFID and more.</p>
            <Link href="/products/shop" className="lq-btn lq-btn-primary mt-8">
              Browse products <ArrowRight className="lq-arrow" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-3xl border border-slate-200 bg-white">
              {lines.map((l) => (
                <li key={l.sku} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-4 p-5 sm:p-6 md:flex md:gap-4">
                  <div className="flex min-w-0 items-center gap-4 md:flex-1">
                    <div className="isolate flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-slate-100">
                      {l.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.image} alt={l.itemName} className="h-full w-full object-contain p-2 mix-blend-multiply" />
                      ) : (
                        <Package className="h-8 w-8 text-slate-300" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/shop/product/${encodeURIComponent(l.sku)}`}
                        className="block truncate font-heading text-base font-bold text-ink hover:text-brand-700"
                      >
                        {l.itemName}
                      </Link>
                      <div className="mt-0.5 text-sm tabular-nums text-slate-600">{l.currency} {l.sellingPrice.toFixed(2)} each</div>
                      {qtyErrors[l.sku] && (
                        <div id={`qty-err-${l.sku}`} role="alert" className="mt-1 text-sm font-semibold text-rose-700">{qtyErrors[l.sku]}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => commitQty(l.sku, String(l.quantity - 1), l.quantity)}
                      disabled={l.quantity <= 1}
                      className={stepCls}
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={MAX_QTY}
                      step={1}
                      inputMode="numeric"
                      aria-invalid={!!qtyErrors[l.sku]}
                      aria-describedby={qtyErrors[l.sku] ? `qty-err-${l.sku}` : undefined}
                      value={qtyDrafts[l.sku] ?? l.quantity}
                      onChange={(e) => setQtyDrafts((prev) => ({ ...prev, [l.sku]: e.target.value }))}
                      onBlur={(e) => commitQty(l.sku, e.target.value, l.quantity)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      }}
                      aria-label={`Quantity for ${l.itemName}`}
                      className={`h-11 w-16 rounded-xl border bg-white text-center text-[15px] font-bold tabular-nums text-ink focus:border-brand-500 ${qtyErrors[l.sku] ? 'border-rose-500' : 'border-slate-300'} [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                    />
                    <button
                      type="button"
                      onClick={() => commitQty(l.sku, String(l.quantity + 1), l.quantity)}
                      disabled={l.quantity >= MAX_QTY}
                      className={stepCls}
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="text-right md:w-28 font-heading text-base font-bold tabular-nums text-ink">
                    {l.currency} {(l.sellingPrice * l.quantity).toFixed(2)}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(l.sku)}
                    className="col-start-2 row-start-1 flex h-11 w-11 shrink-0 md:order-last items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700"
                    aria-label={`Remove ${l.itemName}`}
                  >
                    <Trash2 className="h-5 w-5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>

            <aside aria-labelledby="cart-summary" className="rounded-3xl border border-slate-200 bg-white p-6 lg:sticky lg:top-[calc(var(--lq-header-h)+24px)]">
              <h2 id="cart-summary" className="font-heading text-lg font-bold text-ink">Order summary</h2>
              <dl className="mt-5 space-y-3 text-[15px] text-slate-600">
                <div className="flex justify-between">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums">{currency} {totalValue.toFixed(2)}</dd>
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
              <p className="mt-2 text-sm text-slate-500">Freight is calculated at checkout.</p>
              <Link href="/products/shop/checkout" className="lq-btn lq-btn-primary mt-6 w-full">
                Proceed to checkout <ArrowRight className="lq-arrow" aria-hidden="true" />
              </Link>
              <div className="mt-4 text-center">
                <Link href="/products/shop" className="lq-link text-sm text-slate-600">
                  Continue shopping
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
