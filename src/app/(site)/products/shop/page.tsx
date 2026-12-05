'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import PageHero from '@/components/site/PageHero';
import ProductGrid, { ProductGridSkeleton } from '@/components/products/ProductGrid';
import type { PublicProduct, PublicCategory } from '@/lib/store-catalog';

type SortOption = 'name' | 'price-asc' | 'price-desc';

const SORT_LABELS: Record<SortOption, string> = {
  name: 'Name (A–Z)',
  'price-asc': 'Price: Low to High',
  'price-desc': 'Price: High to Low',
};

const chipCls = (active: boolean) =>
  `min-h-[44px] shrink-0 snap-start whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors ${
    active ? 'bg-ink text-white' : 'border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'
  }`;

export default function ShopHubPage() {
  const [products, setProducts] = useState<PublicProduct[] | null>(null);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<SortOption>('name');

  useEffect(() => {
    fetch('/api/store/products')
      .then((r) => r.json())
      .then((d) => setProducts(d.products || []))
      .catch(() => setProducts([]));
    fetch('/api/store/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => setCategories([]));
  }, []);

  const visibleProducts = useMemo(() => {
    if (!products) return [];
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      const matchesSearch =
        !q ||
        p.itemName.toLowerCase().includes(q) ||
        p.storeDescription.toLowerCase().includes(q) ||
        (p.attributes?.Brand || '').toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      const matchesCategory = categoryFilter === 'All' || p.categorySlug === categoryFilter;
      return matchesSearch && matchesCategory;
    });
    list = [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.sellingPrice - b.sellingPrice;
      if (sortBy === 'price-desc') return b.sellingPrice - a.sellingPrice;
      return a.itemName.localeCompare(b.itemName);
    });
    return list;
  }, [products, search, categoryFilter, sortBy]);

  const hasActiveFilters = search || categoryFilter !== 'All';

  return (
    <div>
      <PageHero
        eyebrow="Shop"
        title="Shop all"
        highlight="products"
        lede="Every orderable product across every category, in one place. Search, filter and check out directly."
        crumbs={[{ label: 'Products', href: '/products' }, { label: 'Shop' }]}
      />

      <section className="bg-slate-50 pb-16 md:pb-24">
        {/* Sticks under the header; slides to the very top while the header is hidden on scroll-down. */}
        <div className="sticky top-[var(--lq-header-h)] z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xl transition-[top] duration-300 [.lq:has(>header.-translate-y-full)_&]:top-0">
          <div className="lq-container space-y-3 py-3">
            <div className="flex gap-3">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  maxLength={100}
                  aria-label="Search products"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products, brands, SKUs…"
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

              <div className="relative shrink-0">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort products"
                  className="h-12 w-[9.5rem] cursor-pointer appearance-none rounded-full border border-slate-300 bg-white pl-4 pr-10 text-sm font-semibold text-slate-700 transition-colors focus:border-brand-500 sm:w-auto"
                >
                  {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => (
                    <option key={key} value={key}>Sort: {SORT_LABELS[key]}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              </div>
            </div>

            <div
              role="group"
              aria-label="Filter by category"
              className="lq-noscroll -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-0.5"
            >
              <button type="button" onClick={() => setCategoryFilter('All')} aria-pressed={categoryFilter === 'All'} className={chipCls(categoryFilter === 'All')}>
                All categories
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.slug)}
                  aria-pressed={categoryFilter === c.slug}
                  className={chipCls(categoryFilter === c.slug)}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lq-container pt-8 md:pt-10">
          {products === null && <ProductGridSkeleton />}

          {products !== null && (
            <>
              <div className="mb-6 flex min-h-[44px] flex-wrap items-center justify-between gap-3">
                <p className="text-[15px] text-slate-600" aria-live="polite">
                  <span className="font-bold tabular-nums text-ink">{visibleProducts.length}</span> product{visibleProducts.length === 1 ? '' : 's'}
                  {categoryFilter !== 'All' ? <> in <span className="font-bold text-ink">{categories.find((c) => c.slug === categoryFilter)?.name || categoryFilter}</span></> : ''}
                  {search ? <> matching &ldquo;{search}&rdquo;</> : ''}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => { setSearch(''); setCategoryFilter('All'); }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-bold text-brand-700 hover:bg-brand-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Clear filters
                  </button>
                )}
              </div>
              <ProductGrid products={visibleProducts} hideTypeFilter />
            </>
          )}
        </div>
      </section>
    </div>
  );
}
