'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  LockKeyhole,
  Minus,
  Package,
  PackageSearch,
  Plus,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { useCart } from '@/components/store/CartContext';
import { getAssetPath } from '@/lib/nav';
import type { PublicProduct } from '@/lib/store-catalog';

function resolveImageSrc(src: string): string {
  if (!src) return '';
  if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) return src;
  return getAssetPath(src);
}

// Light page: the fixed header is solid here (LIGHT_TOP), so reserve its height ourselves.
const PAGE = 'bg-white pb-16 pt-[calc(var(--lq-header-h)+32px)] md:pb-24';

export default function ProductDetailPage() {
  const { sku } = useParams<{ sku: string }>();
  const router = useRouter();
  const { addItem } = useCart();

  const [product, setProduct] = useState<PublicProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!sku) return;
    fetch(`/api/store/products/${encodeURIComponent(sku)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { setProduct(d.product); setLoading(false); })
      .catch(() => { setProduct(null); setLoading(false); });
  }, [sku]);

  const handleAddToCart = () => {
    if (!product) return;
    addItem({
      sku: product.sku,
      itemName: product.itemName,
      sellingPrice: product.sellingPrice,
      currency: product.currency,
      image: product.storeImages[0],
      categorySlug: product.categorySlug,
    }, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    if (!product) return;
    addItem({
      sku: product.sku,
      itemName: product.itemName,
      sellingPrice: product.sellingPrice,
      currency: product.currency,
      image: product.storeImages[0],
      categorySlug: product.categorySlug,
    }, qty);
    router.push('/products/shop/checkout');
  };

  if (loading) {
    return (
      <div className={PAGE}>
        <div className="lq-container" role="status" aria-live="polite">
          <span className="sr-only">Loading product…</span>
          <div aria-hidden="true">
            <div className="mb-8 h-4 w-64 animate-pulse rounded-full bg-slate-100" />
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
              <div className="aspect-square animate-pulse rounded-3xl bg-slate-100" />
              <div className="space-y-4">
                <div className="h-3 w-32 animate-pulse rounded-full bg-slate-100" />
                <div className="h-9 w-4/5 animate-pulse rounded-full bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded-full bg-slate-100" />
                <div className="h-4 w-11/12 animate-pulse rounded-full bg-slate-100" />
                <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-100" />
                <div className="h-10 w-40 animate-pulse rounded-full bg-slate-200 !mt-8" />
                <div className="flex gap-3 !mt-8">
                  <div className="h-12 flex-1 animate-pulse rounded-full bg-slate-200" />
                  <div className="h-12 flex-1 animate-pulse rounded-full bg-slate-100" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className={PAGE}>
        <div className="lq-container">
          <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-16 text-center">
            <PackageSearch className="mx-auto h-14 w-14 text-slate-300" aria-hidden="true" />
            <h1 className="mt-5 font-heading text-2xl font-bold text-ink">Product not found</h1>
            <p className="mt-2 text-[15px] text-slate-600">It may have been renamed or is no longer listed in the shop.</p>
            <Link href="/products/shop" className="lq-btn lq-btn-dark mt-8">
              <ArrowLeft aria-hidden="true" /> Back to shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const inStock = product.quantityAvailable > 0;
  const crumbs = [
    { label: 'Products', href: '/products' },
    { label: 'Shop', href: '/products/shop' },
    { label: product.categoryName, href: `/products/shop/${encodeURIComponent(product.categorySlug)}` },
  ];

  return (
    <div className={PAGE}>
      <div className="lq-container">
        <nav aria-label="Breadcrumb" className="mb-8">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
            <li>
              <Link href="/" className="hover:text-brand-700">Home</Link>
            </li>
            {crumbs.map((c) => (
              <li key={c.href} className="flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <Link href={c.href} className="hover:text-brand-700">{c.label}</Link>
              </li>
            ))}
            <li className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span aria-current="page" className="max-w-[16rem] truncate font-medium text-ink">{product.itemName}</span>
            </li>
          </ol>
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
          {/* Image gallery */}
          <div className="space-y-4 lg:sticky lg:top-[calc(var(--lq-header-h)+24px)] lg:self-start">
            <div className="relative isolate flex aspect-square items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-b from-slate-50 to-slate-100">
              {product.storeImages[activeImage] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveImageSrc(product.storeImages[activeImage])}
                  alt={product.itemName}
                  className="h-full w-full object-contain p-10 mix-blend-multiply"
                />
              ) : (
                <Package className="h-20 w-20 text-slate-300" aria-hidden="true" />
              )}
              {!inStock && (
                <span className="absolute right-4 top-4 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[13px] font-semibold text-amber-800">
                  Enquire
                </span>
              )}
            </div>
            {product.storeImages.length > 1 && (
              <div className="flex flex-wrap gap-3">
                {product.storeImages.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    aria-label={`Show image ${i + 1} of ${product.storeImages.length}`}
                    aria-pressed={activeImage === i}
                    className={`flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 bg-white transition-colors ${
                      activeImage === i ? 'border-brand-600' : 'border-slate-200 hover:border-brand-300'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={resolveImageSrc(img)} alt="" className="h-full w-full object-contain p-2" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product info */}
          <div className="flex flex-col">
            <span className="mb-3 text-[13px] font-bold uppercase tracking-[0.12em] text-brand-600">
              {product.attributes?.Brand || product.categoryName}
              {product.attributes?.Type ? ` · ${product.attributes.Type}` : ''}
            </span>

            <h1 className="font-heading text-3xl font-extrabold leading-tight text-ink md:text-4xl">{product.itemName}</h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600">{product.storeDescription}</p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${
                  inStock ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                }`}
              >
                {inStock ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <Clock className="h-4 w-4" aria-hidden="true" />}
                {inStock ? 'In stock' : 'Out of stock — backorders accepted'}
              </span>
              <span className="text-sm tabular-nums text-slate-500">SKU: {product.sku}</span>
            </div>

            <div className="mt-8 rounded-3xl border border-slate-200 bg-slate-50 p-6">
              <p className="flex items-baseline gap-2">
                <span className="font-heading text-4xl font-extrabold tabular-nums text-ink">
                  <span className="mr-1.5 text-lg font-semibold text-slate-500">{product.currency}</span>
                  {product.sellingPrice.toFixed(2)}
                </span>
                <span className="text-[15px] text-slate-600">ex. GST</span>
              </p>

              <div className="mt-6 flex items-center gap-4">
                <span id="qty-label" className="text-[15px] font-bold text-ink">Quantity</span>
                <div role="group" aria-labelledby="qty-label" className="flex items-center overflow-hidden rounded-full border border-slate-300 bg-white">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="flex h-12 w-12 items-center justify-center text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span aria-live="polite" className="min-w-[3rem] text-center text-base font-bold tabular-nums text-ink">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="flex h-12 w-12 items-center justify-center text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={handleBuyNow} className="lq-btn lq-btn-primary flex-1">
                  Buy now <ArrowRight className="lq-arrow" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className={`lq-btn flex-1 ${added ? 'bg-emerald-600 text-white' : 'lq-btn-outline'}`}
                >
                  {added ? <Check aria-hidden="true" /> : <ShoppingCart aria-hidden="true" />}
                  {added ? 'Added to cart' : 'Add to cart'}
                </button>
              </div>

              <div className="mt-4 text-center">
                <Link href="/products/shop/cart" className="lq-link text-sm text-brand-700">
                  View cart
                </Link>
              </div>
            </div>

            <ul className="mt-6 grid gap-3 text-[15px] text-slate-600 sm:grid-cols-3">
              <li className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" /> Secure Stripe checkout
              </li>
              <li className="flex items-center gap-2">
                <Truck className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" /> Delivery within Australia
              </li>
              <li className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" /> Tax invoice emailed
              </li>
            </ul>

            {product.attributes && Object.keys(product.attributes).length > 0 && (
              <div className="mt-10">
                <h2 className="font-heading text-lg font-bold text-ink">Specifications</h2>
                <dl className="mt-3 divide-y divide-slate-200 rounded-3xl border border-slate-200 px-6">
                  {Object.entries(product.attributes).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-3.5 text-[15px]">
                      <dt className="text-slate-600">{k}</dt>
                      <dd className="max-w-[60%] text-right font-semibold text-ink">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
