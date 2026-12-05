'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Search, X } from 'lucide-react';
import PageHero from '@/components/site/PageHero';
import ProductGrid, { ProductGridSkeleton } from '@/components/products/ProductGrid';
import { PublicProduct } from '@/lib/store-catalog';

export default function ShopCategoryPage() {
  const params = useParams();
  const categorySlug = String(params.category);

  const [products, setProducts] = useState<PublicProduct[] | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch(`/api/store/products?category=${encodeURIComponent(categorySlug)}`)
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => setProducts([]));
  }, [categorySlug]);

  const categoryName = products && products.length > 0 ? products[0].categoryName : categorySlug.replace(/-/g, ' ');
  // Same as the old CSS `capitalize` on the heading (PageHero takes plain text).
  const heroTitle = categoryName.replace(/\b\w/g, (c) => c.toUpperCase());

  // Same matching as the shop hub search.
  const visibleProducts = useMemo(() => {
    if (!products) return [];
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.itemName.toLowerCase().includes(q) ||
        p.storeDescription.toLowerCase().includes(q) ||
        (p.attributes?.Brand || '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q),
    );
  }, [products, search]);

  return (
    <div>
      <PageHero
        eyebrow="Shop"
        title={heroTitle}
        lede="Browse, compare and order directly. Prices are shown in AUD, excluding GST."
        crumbs={[
          { label: 'Products', href: '/products' },
          { label: 'Shop', href: '/products/shop' },
          { label: heroTitle },
        ]}
      />

      <section className="bg-slate-50 pb-16 md:pb-24">
        <div className="sticky top-[var(--lq-header-h)] z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xl transition-[top] duration-300 [.lq:has(>header.-translate-y-full)_&]:top-0">
          <div className="lq-container flex flex-wrap items-center gap-3 py-3">
            <div className="relative min-w-0 flex-1 basis-64">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                maxLength={100}
                aria-label={`Search ${heroTitle}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${heroTitle.toLowerCase()}…`}
                className="h-12 w-full rounded-full border border-slate-300 bg-white pl-12 pr-12 text-[15px] text-ink placeholder:text-slate-500 transition-colors focus:border-brand-500"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 hover:text-ink"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
            <p className="text-[15px] text-slate-600" aria-live="polite">
              {products === null ? (
                'Loading…'
              ) : (
                <>
                  <span className="font-bold tabular-nums text-ink">{visibleProducts.length}</span> product{visibleProducts.length === 1 ? '' : 's'}
                </>
              )}
            </p>
            <Link href="/products/shop" className="lq-btn lq-btn-outline lq-btn-sm !min-h-[44px]">
              <ArrowLeft aria-hidden="true" /> All products
            </Link>
          </div>
        </div>

        <div className="lq-container pt-8 md:pt-10">
          {products === null && <ProductGridSkeleton />}

          {products !== null && <ProductGrid products={visibleProducts} />}
        </div>
      </section>
    </div>
  );
}
