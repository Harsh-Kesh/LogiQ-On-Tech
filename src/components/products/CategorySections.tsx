// Shared sections for the product category pages: the "What's in the range" card grid and the
// "Order online" block around the store's <ProductGrid>. Server components; the motion
// primitives they render are client components.

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, PackageSearch, type LucideIcon } from "lucide-react";
import ProductGrid, { type SupplementaryCard } from "@/components/products/ProductGrid";
import { SectionHeading } from "@/components/site/ui";
import { Reveal, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { getAssetPath } from "@/lib/nav";
import type { PublicProduct } from "@/lib/store-catalog";

export type RangeItem = {
  icon: LucideIcon;
  title: string;
  text: string;
  /** Product cut-out on a white background (shown contained, never cropped). */
  image?: string;
  /** Spans two columns from the sm breakpoint; image sits beside the text on md+. */
  wide?: boolean;
  href?: string;
  cta?: string;
};

function RangeCard({ icon: Icon, title, text, image, wide, href, cta }: RangeItem) {
  const cls = `group flex h-full overflow-hidden rounded-3xl border border-slate-200 bg-white transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_28px_60px_-34px_rgba(129,16,255,0.5)] ${
    wide ? "flex-col md:flex-row" : "flex-col"
  }`;
  const body = (
    <>
      {image && (
        <div
          className={`relative shrink-0 bg-slate-50 ${wide ? "h-48 md:order-last md:h-auto md:w-[42%]" : "h-44"}`}
        >
          <Image
            src={getAssetPath(image)}
            alt=""
            fill
            sizes={wide ? "(min-width: 768px) 320px, 100vw" : "(min-width: 1024px) 400px, 100vw"}
            className="object-contain p-6 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col p-6 md:p-7">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 transition-colors duration-300 group-hover:bg-ink group-hover:text-signal-300 group-hover:ring-ink">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <h3 className="mt-5 text-xl font-bold text-ink">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{text}</p>
        {href && (
          <span className="lq-link mt-auto w-fit pt-5 text-brand-700">
            {cta ?? "Learn more"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
    </>
  );
  return (
    <TiltCard max={5} className="h-full rounded-3xl">
      {href ? (
        <Link href={href} className={cls}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </TiltCard>
  );
}

/** "What's in the range": subcategory cards. `children` renders between the heading and the grid. */
export function RangeGrid({
  title,
  highlight,
  lede,
  items,
  children,
}: {
  title: string;
  highlight?: string;
  lede?: string;
  items: RangeItem[];
  children?: React.ReactNode;
}) {
  const cols = items.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3";
  return (
    <section className="lq-section bg-white">
      <div className="lq-container">
        <SectionHeading eyebrow="What's in the range" title={title} highlight={highlight} lede={lede} />
        {children}
        <Stagger className={`mt-10 grid grid-flow-row-dense gap-5 ${cols}`}>
          {items.map((item) => (
            <StaggerItem key={item.title} className={item.wide ? "sm:col-span-2" : ""}>
              <RangeCard {...item} />
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/** "Order online": the live store items for this category (id="range" for the hero button). */
export function OrderOnline({
  category,
  products,
  supplementary,
  className = "bg-slate-50",
}: {
  /** Lower-case noun used in copy, e.g. "barcode scanners". */
  category: string;
  products: PublicProduct[];
  supplementary?: SupplementaryCard[];
  className?: string;
}) {
  const empty = products.length === 0 && !supplementary?.length;
  return (
    <section id="range" className={`lq-section scroll-mt-20 ${className}`}>
      <div className="lq-container">
        <SectionHeading
          eyebrow="Order online"
          title="Buy direct from"
          highlight="our shop"
          lede={`Add ${category} to your cart and check out online, or ask us for volume pricing.`}
          action={
            <Link href="/products/shop" className="lq-btn lq-btn-outline lq-btn-sm">
              Browse the full shop <ArrowUpRight className="lq-arrow" />
            </Link>
          }
        />
        <Reveal className="mt-10">
          {empty ? (
            <div className="lq-card flex flex-col items-center px-6 py-14 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                <PackageSearch className="h-7 w-7" aria-hidden="true" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-ink">Nothing listed online just yet</h3>
              <p className="mt-2 max-w-md text-[15px] leading-relaxed text-slate-600">
                Tell us what you need and we&apos;ll come back with the right {category} and pricing.
              </p>
              <Link href="/request-quote" className="lq-btn lq-btn-dark mt-6">
                Request a quote <ArrowRight className="lq-arrow" />
              </Link>
            </div>
          ) : (
            <ProductGrid products={products} supplementary={supplementary} />
          )}
        </Reveal>
      </div>
    </section>
  );
}
