export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Layers, ShoppingCart } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Reveal, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { PRODUCT_CATEGORIES } from "@/lib/data/site";
import { getAssetPath } from "@/lib/nav";
import { getPublishedCategories } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "Products",
  description:
    "Barcode scanners, rugged mobile computers, RFID, wireless networks, label printers and digital displays, supplied, installed and supported by Logiqon.",
};

// Store category slugs already covered by a card below, so a published item under one of
// them doesn't spawn a duplicate "also online" link. Anything else (e.g. a category the
// Owner has just published an item under for the first time) is listed in the shop strip.
const COVERED_SLUGS = new Set([
  "barcode-scanners",
  "mobile-computers",
  "rfid-tracking",
  "rfid-tags",
  "rfid-readers",
  "label-printing",
  "desktop-printers",
  "industrial-printers",
  "labels-ribbons",
  "wireless-solutions",
  "digital-signage",
]);

// Zig-zag bento on lg: one wide card per row, alternating sides.
const WIDE = new Set([0, 3, 4]);

export default async function ProductsPage() {
  const extraCategories = (await getPublishedCategories()).filter((c) => !COVERED_SLUGS.has(c.slug));

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="Hardware that keeps your"
        highlight="supply chain moving"
        lede="Barcode scanners, rugged mobile computers, RFID, wireless networks, label printers and digital displays, specified, supplied and supported by one team."
        image="/images/stitch/ea517d840311.png"
        imageAlt="Warehouse worker scanning a carton on a conveyor with a rugged mobile computer"
        crumbs={[{ label: "Products" }]}
      >
        <Link href="/products/shop" className="lq-btn lq-btn-primary">
          Shop online <ArrowRight className="lq-arrow" />
        </Link>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <section className="lq-section bg-slate-50">
        <div className="lq-container">
          <SectionHeading
            eyebrow="Our range"
            title="Six categories,"
            highlight="one team behind them"
            lede="Pick a category to see what's in the range and order online."
          />

          <Stagger className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PRODUCT_CATEGORIES.map((c, i) => (
              <StaggerItem key={c.key} className={WIDE.has(i) ? "lg:col-span-2" : ""}>
                <TiltCard max={5} className="h-full rounded-[28px]">
                  <Link
                    href={c.href}
                    className="lq-dark group relative flex h-full min-h-[440px] flex-col justify-end overflow-hidden rounded-[28px] ring-1 ring-slate-900/10 shadow-[0_24px_60px_-36px_rgba(15,23,42,0.45)] transition-shadow duration-300 hover:shadow-[0_32px_70px_-30px_rgba(129,16,255,0.55)]"
                  >
                    <Image
                      src={getAssetPath(c.image)}
                      alt=""
                      fill
                      sizes={WIDE.has(i) ? "(min-width: 1024px) 820px, (min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"}
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink via-ink/80 to-ink/5" />
                    <span className="absolute left-6 top-6 rounded-full bg-white/90 px-3 py-1 font-heading text-xs font-bold tabular-nums text-ink backdrop-blur">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute right-6 top-6 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white ring-1 ring-white/25 backdrop-blur transition-all duration-300 group-hover:rotate-45 group-hover:bg-white group-hover:text-ink"
                    >
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                    <div className="relative max-w-xl p-6 md:p-7">
                      <p className="font-heading text-sm font-semibold text-signal-300">{c.short}</p>
                      <h3 className="lq-h3 mt-2 text-white">{c.title}</h3>
                      <p className="mt-3 text-[15px] leading-relaxed text-slate-200">{c.description}</p>
                      <ul className="mt-5 flex flex-wrap gap-2">
                        {c.items.map((it) => (
                          <li key={it} className="lq-chip">
                            {it}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </Link>
                </TiltCard>
              </StaggerItem>
            ))}
          </Stagger>

          <Reveal className="mt-5 grid gap-5 md:grid-cols-[1.4fr_1fr]">
            <div className="lq-dark relative flex flex-col gap-5 overflow-hidden rounded-[28px] p-6 md:flex-row md:items-center md:justify-between md:p-8">
              <div aria-hidden="true" className="lq-glow -right-16 -top-20 h-56 w-56 bg-brand-600/50" />
              <div className="relative flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-signal-400/10 text-signal-300 ring-1 ring-signal-400/30">
                  <ShoppingCart className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-bold text-white">Prefer to order online?</h3>
                  <p className="mt-1 text-[15px] text-slate-300">Browse the shop, add to cart and check out in minutes.</p>
                  {extraCategories.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Also available online">
                      {extraCategories.map((cat) => (
                        <li key={cat.id}>
                          <Link href={`/products/shop/${cat.slug}`} className="lq-chip min-h-[44px] hover:border-white/40">
                            {cat.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <Link href="/products/shop" className="lq-btn lq-btn-primary relative shrink-0">
                Shop now <ArrowRight className="lq-arrow" />
              </Link>
            </div>

            <Link
              href="/solutions"
              className="group flex items-center justify-between gap-4 rounded-[28px] border border-slate-200 bg-white p-6 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_28px_60px_-34px_rgba(129,16,255,0.5)] md:p-8"
            >
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                  <Layers className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-xl font-bold text-ink">Need more than hardware?</h3>
                  <p className="mt-1 text-[15px] text-slate-600">See how our solutions bring devices, software and data together.</p>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 text-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-ink group-hover:text-white"
              >
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
