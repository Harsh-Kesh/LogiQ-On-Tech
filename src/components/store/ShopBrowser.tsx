'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown, RotateCw, Search, SearchX, SlidersHorizontal, X } from 'lucide-react';
import ProductGrid, { ProductGridSkeleton } from '@/components/products/ProductGrid';
import type { PublicProduct } from '@/lib/store-catalog';

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc';
type Facet = 'cats' | 'brands' | 'price' | 'stock';

interface Filters {
  q: string;
  cats: string[];
  brands: string[];
  min: string;
  max: string;
  inStock: boolean;
  sort: Sort;
}

const EMPTY: Filters = { q: '', cats: [], brands: [], min: '', max: '', inStock: false, sort: 'featured' };
const SORTS: Sort[] = ['featured', 'price-asc', 'price-desc', 'name-asc', 'name-desc'];
const SORT_LABEL: Record<Sort, string> = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  'name-asc': 'Name: A to Z',
  'name-desc': 'Name: Z to A',
};
const GRID = 'grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3';
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });

const brandOf = (p: PublicProduct) => p.attributes?.Brand?.trim() || '';
const num = (s: string) => (s.trim() === '' ? NaN : Number(s));

function readFilters(sp: URLSearchParams): Filters {
  const sort = sp.get('sort') as Sort;
  return {
    q: sp.get('q') || '',
    cats: sp.getAll('cat'),
    brands: sp.getAll('brand'),
    min: sp.get('min') || '',
    max: sp.get('max') || '',
    inStock: sp.get('stock') === '1',
    sort: SORTS.includes(sort) ? sort : 'featured',
  };
}

function toQuery(f: Filters): string {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set('q', f.q.trim());
  f.cats.forEach((c) => sp.append('cat', c));
  f.brands.forEach((b) => sp.append('brand', b));
  if (f.min) sp.set('min', f.min);
  if (f.max) sp.set('max', f.max);
  if (f.inStock) sp.set('stock', '1');
  if (f.sort !== 'featured') sp.set('sort', f.sort);
  return sp.toString();
}

/** 0 = no match. Every word must appear somewhere; words in the name or an exact SKU rank higher. */
function score(p: PublicProduct, tokens: string[]): number {
  if (!tokens.length) return 1;
  const name = p.itemName.toLowerCase();
  const hay = [name, p.storeDescription, p.categoryName, p.sku, ...Object.values(p.attributes || {})].join(' ').toLowerCase();
  let s = 0;
  for (const t of tokens) {
    if (!hay.includes(t)) return 0;
    s += name.includes(t) ? 3 : 1;
    if (p.sku.toLowerCase() === t) s += 10;
  }
  return s;
}

/** `skip` leaves one facet out, so each facet's counts reflect every *other* active filter. */
function matches(p: PublicProduct, f: Filters, tokens: string[], skip?: Facet): boolean {
  if (!score(p, tokens)) return false;
  if (skip !== 'cats' && f.cats.length && !f.cats.includes(p.categorySlug)) return false;
  if (skip !== 'brands' && f.brands.length && !f.brands.includes(brandOf(p))) return false;
  if (skip !== 'price') {
    const min = num(f.min);
    const max = num(f.max);
    if (!Number.isNaN(min) && p.sellingPrice < min) return false;
    if (!Number.isNaN(max) && p.sellingPrice > max) return false;
  }
  if (skip !== 'stock' && f.inStock && p.quantityAvailable <= 0) return false;
  return true;
}

type Option = { value: string; label: string; count: number };

function options(all: PublicProduct[], within: PublicProduct[], key: (p: PublicProduct) => [string, string]): Option[] {
  const map = new Map<string, Option>();
  for (const p of all) {
    const [value, label] = key(p);
    if (value && !map.has(value)) map.set(value, { value, label, count: 0 });
  }
  for (const p of within) {
    const o = map.get(key(p)[0]);
    if (o) o.count += 1;
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
}

const chip = (active: boolean) =>
  `min-h-[44px] shrink-0 snap-start whitespace-nowrap rounded-full px-5 text-sm font-semibold transition-colors ${
    active ? 'bg-ink text-white' : 'border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'
  }`;

/**
 * Storefront browsing: search, faceted filters with live counts, sort, and the state kept in
 * the URL so a filtered view can be shared and survives Back. `category` scopes the list to
 * one category (and its sub-categories), as the category pages need.
 */
export default function ShopBrowser({ category, searchPlaceholder = 'Search products, brands, SKUs…' }: { category?: string; searchPlaceholder?: string }) {
  const pathname = usePathname();
  const [products, setProducts] = useState<PublicProduct[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [f, setF] = useState<Filters>(EMPTY);
  const [ready, setReady] = useState(false);
  const sheetRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setF(readFilters(new URLSearchParams(window.location.search)));
    setReady(true);
  }, []);

  useEffect(() => {
    let alive = true;
    setProducts(null);
    setFailed(false);
    fetch(category ? `/api/store/products?category=${encodeURIComponent(category)}` : '/api/store/products')
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !Array.isArray(d.products)) throw new Error('unavailable');
        if (alive) setProducts(d.products);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [category, attempt]);

  // Mirror filters into the URL (Next 14.1+ keeps the router in step with replaceState).
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      const qs = toQuery(f);
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, '', url);
    }, 300);
    return () => window.clearTimeout(t);
  }, [f, ready, pathname]);

  const set = (patch: Partial<Filters>) => setF((cur) => ({ ...cur, ...patch }));
  const toggle = (key: 'cats' | 'brands', value: string) =>
    setF((cur) => ({ ...cur, [key]: cur[key].includes(value) ? cur[key].filter((v) => v !== value) : [...cur[key], value] }));

  const tokens = useMemo(() => f.q.toLowerCase().split(/\s+/).filter(Boolean), [f.q]);

  const results = useMemo(() => {
    if (!products) return [];
    const list = products.filter((p) => matches(p, f, tokens));
    const byName = (a: PublicProduct, b: PublicProduct) => a.itemName.localeCompare(b.itemName);
    return list.sort((a, b) => {
      switch (f.sort) {
        case 'price-asc': return a.sellingPrice - b.sellingPrice || byName(a, b);
        case 'price-desc': return b.sellingPrice - a.sellingPrice || byName(a, b);
        case 'name-desc': return byName(b, a);
        case 'name-asc': return byName(a, b);
        default:
          // Best match first when searching; otherwise in-stock items lead.
          return (
            (tokens.length ? score(b, tokens) - score(a, tokens) : 0) ||
            Number(b.quantityAvailable > 0) - Number(a.quantityAvailable > 0) ||
            byName(a, b)
          );
      }
    });
  }, [products, f, tokens]);

  const facets = useMemo(() => {
    if (!products) return null;
    const within = (skip: Facet) => products.filter((p) => matches(p, f, tokens, skip));
    const prices = products.map((p) => p.sellingPrice);
    return {
      cats: options(products, within('cats'), (p) => [p.categorySlug, p.categoryName]),
      brands: options(products, within('brands'), (p) => [brandOf(p), brandOf(p)]),
      inStock: within('stock').filter((p) => p.quantityAvailable > 0).length,
      low: prices.length ? Math.floor(Math.min(...prices)) : 0,
      high: prices.length ? Math.ceil(Math.max(...prices)) : 0,
    };
  }, [products, f, tokens]);

  const catLabel = (slug: string) => facets?.cats.find((c) => c.value === slug)?.label || slug;
  const active: { key: string; label: string; clear: () => void }[] = [
    ...(f.q.trim() ? [{ key: 'q', label: `“${f.q.trim()}”`, clear: () => set({ q: '' }) }] : []),
    ...f.cats.map((c) => ({ key: `c-${c}`, label: catLabel(c), clear: () => toggle('cats', c) })),
    ...f.brands.map((b) => ({ key: `b-${b}`, label: b, clear: () => toggle('brands', b) })),
    ...(f.min || f.max
      ? [{
          key: 'price',
          label: f.min && f.max ? `${money.format(+f.min)} to ${money.format(+f.max)}` : f.min ? `From ${money.format(+f.min)}` : `Up to ${money.format(+f.max)}`,
          clear: () => set({ min: '', max: '' }),
        }]
      : []),
    ...(f.inStock ? [{ key: 'stock', label: 'In stock', clear: () => set({ inStock: false }) }] : []),
  ];
  const filterCount = f.cats.length + f.brands.length + (f.min || f.max ? 1 : 0) + (f.inStock ? 1 : 0);
  const clearAll = () => setF((cur) => ({ ...EMPTY, sort: cur.sort }));

  const panel = (id: string) =>
    facets && (
      <div className="space-y-7">
        {facets.cats.length > 1 && (
          <FacetGroup legend="Category">
            {facets.cats.map((o) => (
              <Check key={o.value} id={`${id}-cat-${o.value}`} option={o} checked={f.cats.includes(o.value)} onChange={() => toggle('cats', o.value)} />
            ))}
          </FacetGroup>
        )}
        {facets.brands.length > 0 && (
          <FacetGroup legend="Brand">
            {facets.brands.map((o) => (
              <Check key={o.value} id={`${id}-brand-${o.value}`} option={o} checked={f.brands.includes(o.value)} onChange={() => toggle('brands', o.value)} />
            ))}
          </FacetGroup>
        )}
        <FacetGroup legend="Price (AUD, ex GST)">
          <div className="flex items-center gap-2">
            <PriceInput id={`${id}-min`} label="Minimum price" placeholder={String(facets.low)} value={f.min} onChange={(v) => set({ min: v })} />
            <span className="text-slate-400" aria-hidden="true">–</span>
            <PriceInput id={`${id}-max`} label="Maximum price" placeholder={String(facets.high)} value={f.max} onChange={(v) => set({ max: v })} />
          </div>
        </FacetGroup>
        <FacetGroup legend="Availability">
          <Check id={`${id}-stock`} option={{ value: 'stock', label: 'In stock', count: facets.inStock }} checked={f.inStock} onChange={() => set({ inStock: !f.inStock })} />
        </FacetGroup>
      </div>
    );

  return (
    <section className="bg-slate-50 pb-16 md:pb-24">
      {/* Sticks under the header; slides to the very top while the header is hidden on scroll-down. */}
      <div className="sticky top-[var(--lq-header-h)] z-40 border-b border-slate-200 bg-white/90 backdrop-blur-xl transition-[top] duration-300 [.lq:has(>header.-translate-y-full)_&]:top-0">
        <div className="lq-container space-y-3 py-3">
          <div className="flex gap-2 sm:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                enterKeyHint="search"
                maxLength={100}
                aria-label="Search products"
                value={f.q}
                onChange={(e) => set({ q: e.target.value })}
                placeholder={searchPlaceholder}
                className="h-12 w-full rounded-full border border-slate-300 bg-white pl-12 pr-12 text-[15px] text-ink placeholder:text-slate-500 transition-colors focus:border-brand-500 [&::-webkit-search-cancel-button]:hidden"
              />
              {f.q && (
                <button
                  type="button"
                  onClick={() => set({ q: '' })}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 hover:text-ink"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => sheetRef.current?.showModal()}
              className="relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:border-slate-400 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Filters</span>
              <span className="sr-only sm:hidden">Filters</span>
              {filterCount > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                  {filterCount}
                  <span className="sr-only"> active</span>
                </span>
              )}
            </button>
            <label className="relative shrink-0">
              <span className="sr-only">Sort products</span>
              <select
                value={f.sort}
                onChange={(e) => set({ sort: e.target.value as Sort })}
                className="h-12 w-[8.5rem] cursor-pointer appearance-none truncate rounded-full border border-slate-300 bg-white pl-4 pr-9 text-sm font-semibold text-slate-700 transition-colors focus:border-brand-500 sm:w-auto"
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {s === 'featured' && tokens.length ? 'Best match' : SORT_LABEL[s]}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            </label>
          </div>

          {facets && facets.cats.length > 1 && (
            <div role="group" aria-label="Quick category filter" className="lq-noscroll -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-0.5 lg:hidden">
              <button type="button" onClick={() => set({ cats: [] })} aria-pressed={f.cats.length === 0} className={chip(f.cats.length === 0)}>
                All
              </button>
              {facets.cats.map((c) => (
                <button key={c.value} type="button" onClick={() => toggle('cats', c.value)} aria-pressed={f.cats.includes(c.value)} className={chip(f.cats.includes(c.value))}>
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="lq-container grid gap-8 pt-8 md:pt-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <aside aria-label="Filters" className="hidden lg:block">
          <div className="sticky top-[calc(var(--lq-header-h)+96px)] max-h-[calc(100vh-var(--lq-header-h)-120px)] overflow-y-auto pb-6 pr-1">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-heading text-base font-bold text-ink">Filters</h2>
              {filterCount > 0 && (
                <button type="button" onClick={clearAll} className="min-h-[44px] rounded-full px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  Clear all
                </button>
              )}
            </div>
            {panel('side') || <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />}
          </div>
        </aside>

        <div className="min-w-0">
          {failed ? (
            <div role="alert" className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center">
              <p className="font-heading text-lg font-bold text-ink">We couldn’t load the products</p>
              <p className="mx-auto mt-1 max-w-md text-[15px] text-slate-600">This is usually brief. Try again in a moment.</p>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="lq-btn lq-btn-dark mt-6">
                <RotateCw aria-hidden="true" /> Try again
              </button>
            </div>
          ) : products === null ? (
            <ProductGridSkeleton gridClass={GRID} />
          ) : (
            <>
              <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                <p className="text-[15px] text-slate-600" aria-live="polite">
                  <span className="font-bold tabular-nums text-ink">{results.length}</span> of {products.length} product{products.length === 1 ? '' : 's'}
                </p>
                {active.length > 0 && (
                  <ul className="flex flex-wrap gap-2" aria-label="Active filters">
                    {active.map((a) => (
                      <li key={a.key}>
                        <button
                          type="button"
                          onClick={a.clear}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 pl-3 pr-2 text-sm font-semibold text-brand-800 hover:border-brand-400"
                        >
                          {a.label}
                          <X className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">Remove filter</span>
                        </button>
                      </li>
                    ))}
                    <li>
                      <button type="button" onClick={clearAll} className="min-h-[36px] rounded-full px-3 text-sm font-bold text-slate-600 hover:text-ink">
                        Clear all
                      </button>
                    </li>
                  </ul>
                )}
              </div>

              {results.length > 0 ? (
                <ProductGrid products={results} hideTypeFilter gridClass={GRID} />
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                  <SearchX className="mx-auto h-12 w-12 text-slate-300" aria-hidden="true" />
                  <p className="mt-4 font-heading text-lg font-bold text-ink">
                    {products.length === 0 ? 'No products here yet' : 'No products match'}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-[15px] text-slate-600">
                    {products.length === 0
                      ? 'Talk to us about what you need and we’ll source it.'
                      : 'Try fewer words, check the spelling, or remove a filter.'}
                  </p>
                  {active.length > 0 && (
                    <button type="button" onClick={() => setF({ ...EMPTY })} className="lq-btn lq-btn-dark mt-6">
                      Clear search and filters
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile filters: native modal dialog gives focus trapping, Esc and a backdrop for free. */}
      <dialog
        ref={sheetRef}
        aria-label="Filters"
        onClick={(e) => e.target === e.currentTarget && sheetRef.current?.close()}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85vh] w-full max-w-none rounded-t-3xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/50 lg:hidden"
      >
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 className="font-heading text-lg font-bold">Filters</h2>
            <button type="button" onClick={() => sheetRef.current?.close()} aria-label="Close filters" className="grid h-11 w-11 place-items-center rounded-full hover:bg-slate-100">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-5">{panel('sheet')}</div>
          <div className="flex gap-3 border-t border-slate-200 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={clearAll} disabled={filterCount === 0} className="lq-btn lq-btn-outline flex-1 disabled:opacity-50">
              Clear all
            </button>
            <button type="button" onClick={() => sheetRef.current?.close()} className="lq-btn lq-btn-dark flex-[2]">
              Show {results.length} product{results.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}

function FacetGroup({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-ink">{legend}</legend>
      <div className="space-y-0.5">{children}</div>
    </fieldset>
  );
}

function Check({ id, option, checked, onChange }: { id: string; option: Option; checked: boolean; onChange: () => void }) {
  const disabled = option.count === 0 && !checked;
  return (
    <label
      htmlFor={id}
      className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-2 text-[15px] transition-colors hover:bg-white ${disabled ? 'cursor-not-allowed text-slate-400' : 'text-slate-700'}`}
    >
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={onChange} className="h-5 w-5 shrink-0 rounded accent-brand-600" />
      <span className="min-w-0 flex-1">{option.label}</span>
      <span className="tabular-nums text-sm text-slate-500">{option.count}</span>
    </label>
  );
}

function PriceInput({ id, label, placeholder, value, onChange }: { id: string; label: string; placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative min-w-0 flex-1">
      <label htmlFor={id} className="sr-only">{label}</label>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500" aria-hidden="true">$</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))}
        className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-7 pr-2 text-[15px] tabular-nums text-ink placeholder:text-slate-400 focus:border-brand-500"
      />
    </div>
  );
}
