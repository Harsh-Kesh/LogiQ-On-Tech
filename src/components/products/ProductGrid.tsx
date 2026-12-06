'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Package, PackageSearch, ShoppingCart } from 'lucide-react';
import { getAssetPath } from '@/lib/nav';
import { useCart } from '@/components/store/CartContext';
import type { PublicProduct } from '@/lib/store-catalog';

// Owner-uploaded store images are data: URLs (see Item Master's storefront upload) —
// getAssetPath only knows how to prefix local marketing asset paths, so data/remote
// URLs must bypass it entirely rather than being mangled into an invalid path.
function resolveImageSrc(src: string): string {
  if (!src) return '';
  if (src.startsWith('data:') || src.startsWith('http://') || src.startsWith('https://')) return src;
  return getAssetPath(src);
}

// A non-transactional card — e.g. a SaaS platform or bespoke solution that's promoted
// alongside real, orderable products but routes to a solutions/quote page instead of
// the cart (it isn't an Item Master SKU).
export type SupplementaryCard = {
  id: string;
  brand?: string;
  title: string;
  description: string;
  image: string;
  href: string;
  ctaLabel?: string;
};

interface ProductGridProps {
  products: PublicProduct[];
  supplementary?: SupplementaryCard[];
  // The shop hub page (src/app/products/shop/page.tsx) already renders its own
  // category filter row above this grid. Without this flag, ProductGrid's internal
  // "Type" pill row would stack on top of it as a second, unlabeled filter bar
  // filtering by a different taxonomy — confusingly redundant. Defaults to false so
  // every other ProductGrid call site (rfid-solutions, mobile-computers,
  // barcode-scanners, the category listing page) keeps its current behavior.
  hideTypeFilter?: boolean;
  /** Override the grid columns, e.g. when a filter sidebar narrows the space. */
  gridClass?: string;
}

const GRID = 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3';
const CARD =
  'group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_28px_50px_-28px_rgba(15,23,42,0.35)]';
// Product photos come on white. `isolate` + `mix-blend-multiply` on the image drops that white into
// the panel tint, so the product sits on the card instead of in a white box.
const MEDIA = 'relative isolate block aspect-[4/3] overflow-hidden bg-gradient-to-b from-slate-50 to-slate-100';
const IMG = 'absolute inset-0 h-full w-full object-contain p-8 mix-blend-multiply transition-transform duration-500 group-hover:scale-105';
const KICKER = 'mb-2 block text-[13px] font-bold uppercase tracking-[0.12em] text-brand-600';

/** Placeholder cards with the same footprint as the real grid, so nothing jumps when products load. */
export function ProductGridSkeleton({ count = 6, gridClass = GRID }: { count?: number; gridClass?: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading products…</span>
      <div className={gridClass} aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white">
            <div className="aspect-[4/3] animate-pulse bg-slate-100" />
            <div className="space-y-3 border-t border-slate-100 p-6">
              <div className="h-3 w-24 animate-pulse rounded-full bg-slate-100" />
              <div className="h-5 w-3/4 animate-pulse rounded-full bg-slate-200" />
              <div className="h-4 w-full animate-pulse rounded-full bg-slate-100" />
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-slate-100" />
              <div className="flex items-center justify-between pt-3">
                <div className="h-6 w-24 animate-pulse rounded-full bg-slate-200" />
                <div className="h-12 w-36 animate-pulse rounded-full bg-slate-200" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const price = new Intl.NumberFormat('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function ProductGrid({ products, supplementary = [], hideTypeFilter = false, gridClass = GRID }: ProductGridProps) {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const router = useRouter();

  const categories = useMemo(() => {
    return ['All', ...Array.from(new Set(products.map((p) => p.attributes?.Type).filter(Boolean) as string[]))];
  }, [products]);

  const filtered = useMemo(() => {
    if (hideTypeFilter) return products;
    return activeCategory === 'All' ? products : products.filter((p) => p.attributes?.Type === activeCategory);
  }, [products, activeCategory, hideTypeFilter]);

  const handleAdd = (p: PublicProduct) => {
    addItem({
      sku: p.sku,
      itemName: p.itemName,
      sellingPrice: p.sellingPrice,
      currency: p.currency,
      image: p.storeImages[0],
      categorySlug: p.categorySlug,
    });
    setJustAdded(p.sku);
    setTimeout(() => setJustAdded((cur) => (cur === p.sku ? null : cur)), 1800);
  };

  return (
    <div>
      {!hideTypeFilter && categories.length > 1 && (
        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter by type">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              aria-pressed={cat === activeCategory}
              className={`min-h-[44px] rounded-full px-5 text-sm font-semibold transition-colors ${
                cat === activeCategory
                  ? 'bg-ink text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      <div className={gridClass}>
        {filtered.map((product) => {
          const detailHref = `/products/shop/product/${encodeURIComponent(product.sku)}`;
          const added = justAdded === product.sku;
          return (
            <article key={product.sku} className={CARD}>
              <Link href={detailHref} className={MEDIA} tabIndex={-1}>
                {product.storeImages[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={resolveImageSrc(product.storeImages[0])} alt={product.itemName} loading="lazy" className={IMG} />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Package className="h-12 w-12 text-slate-300" aria-hidden="true" />
                  </div>
                )}
                {product.quantityAvailable <= 0 && (
                  <span className="absolute right-4 top-4 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[13px] font-semibold text-amber-800">
                    Enquire
                  </span>
                )}
              </Link>
              <div className="flex flex-1 flex-col border-t border-slate-100 p-6">
                <span className={KICKER}>
                  {product.attributes?.Brand || product.categoryName}
                  {product.attributes?.Type ? ` · ${product.attributes.Type}` : ''}
                </span>
                <h3 className="font-heading text-lg font-bold leading-snug text-ink">
                  <Link href={detailHref} className="transition-colors hover:text-brand-700">
                    {product.itemName}
                  </Link>
                </h3>
                <p className="mb-5 mt-2 line-clamp-3 flex-1 text-[15px] leading-relaxed text-slate-600">{product.storeDescription}</p>
                <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-4">
                  <div className="shrink-0">
                    <p className="font-heading text-xl font-extrabold tabular-nums text-ink">
                      <span className="mr-1 text-sm font-semibold text-slate-500">{product.currency}</span>
                      {price.format(product.sellingPrice)}
                      <span className="ml-1 text-xs font-semibold text-slate-500">ex GST</span>
                    </p>
                    <Link href={detailHref} className="lq-link mt-0.5 text-sm text-brand-700">
                      View details <span className="sr-only">for {product.itemName}</span>
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdd(product)}
                    className={`lq-btn shrink-0 grow !px-5 ${added ? 'bg-emerald-600 text-white' : 'lq-btn-dark'}`}
                  >
                    {added ? <Check aria-hidden="true" /> : <ShoppingCart aria-hidden="true" />}
                    {added ? 'Added' : product.quantityAvailable <= 0 ? 'Add anyway' : 'Add to cart'}
                    <span className="sr-only">: {product.itemName}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {supplementary.map((item) => (
          <article key={item.id} className={CARD}>
            <div className={MEDIA}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={resolveImageSrc(item.image)} alt={item.title} loading="lazy" className={IMG} />
            </div>
            <div className="flex flex-1 flex-col border-t border-slate-100 p-6">
              {item.brand && <span className={KICKER}>{item.brand}</span>}
              <h3 className="font-heading text-lg font-bold leading-snug text-ink">{item.title}</h3>
              <p className="mb-5 mt-2 flex-1 text-[15px] leading-relaxed text-slate-600">{item.description}</p>
              <Link href={item.href} className="lq-link mt-auto w-fit text-[15px] text-brand-700">
                {item.ctaLabel ?? 'Learn More'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 && supplementary.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <PackageSearch className="mx-auto h-12 w-12 text-slate-300" aria-hidden="true" />
          <p className="mt-4 font-heading text-lg font-bold text-ink">Nothing to show here yet</p>
          <p className="mx-auto mt-1 max-w-md text-[15px] text-slate-600">
            No products are available in this category right now.
          </p>
        </div>
      )}
    </div>
  );
}
