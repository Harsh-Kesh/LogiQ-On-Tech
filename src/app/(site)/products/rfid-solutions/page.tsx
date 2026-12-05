export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Antenna, ArrowDown, ArrowRight, LocateFixed, Printer, RadioTower, ScanLine, Tags } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { Reveal, TiltCard } from "@/components/site/motion";
import { OrderOnline, RangeGrid, type RangeItem } from "@/components/products/CategorySections";
import type { SupplementaryCard } from "@/components/products/ProductGrid";
import { getAssetPath } from "@/lib/nav";
import { getPublishedProducts } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "RFID Solutions",
  description:
    "Mobile and fixed RFID readers, antennas, RFID printers and tags, retail RFID with gStore and BLE/RTLS asset tracking, supplied by Logiqon across Australia and New Zealand.",
};

const GSTORE_HREF = "/solutions/retail-rfid-solutions/gstore-greyorange";

// gStore isn't an Item Master SKU — it's a SaaS platform that routes to a dedicated
// solutions page, so it's kept as a non-transactional supplementary card rather than
// migrated into the orderable catalogue.
const SUPPLEMENTARY: SupplementaryCard[] = [
  {
    id: "gstore-greyorange",
    brand: "GreyOrange",
    title: "gStore",
    description:
      "Unified retail SaaS platform pairing hybrid overhead and handheld RFID with real-time inventory intelligence and guided store workflows.",
    image: "/images/gstore/feature-hybrid-rfid.webp",
    href: GSTORE_HREF,
    ctaLabel: "View gStore Platform",
  },
];

const RANGE: RangeItem[] = [
  {
    icon: LocateFixed,
    title: "Asset management",
    text: "Track assets in real time with Bluetooth Low Energy (BLE) and real-time location systems (RTLS).",
  },
  {
    icon: ScanLine,
    title: "Mobile RFID",
    text: "Handheld and wearable RFID readers, including combined 1D, 2D and RFID devices.",
  },
  {
    icon: RadioTower,
    title: "Fixed RFID",
    text: "Fixed and mountable readers that connect over Wi-Fi or Bluetooth, some with 5G, GPS and private cellular.",
  },
  {
    icon: Antenna,
    title: "Antennas",
    text: "Rugged, compact antennas that extend read range where you need it.",
  },
  {
    icon: Printer,
    title: "RFID printers",
    text: "Encode tags as you print, tag on-metal items, or print on the go with mobile RFID printers.",
  },
  {
    icon: Tags,
    title: "RFID tags",
    text: "Pre-tested, premium-spec tags for every application.",
  },
];

export default async function RfidSolutionsPage() {
  const products = await getPublishedProducts("rfid-tracking");

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="RFID solutions for"
        highlight="total visibility"
        lede="Readers, antennas, printers and tags for logistics, retail, healthcare and manufacturing, supplied and supported across Australia and New Zealand."
        image="/images/stitch/87e3e6a9b1e0.png"
        imageAlt="Warehouse worker passing a carton under an overhead RFID reader"
        crumbs={[{ label: "Products", href: "/products" }, { label: "RFID Solutions" }]}
      >
        <a href="#range" className="lq-btn lq-btn-primary">
          Shop RFID <ArrowDown aria-hidden="true" />
        </a>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <RangeGrid
        title="Everything you need to"
        highlight="tag, read and track"
        lede="Start with retail RFID from gStore, or build your own system from readers, antennas, printers and tags."
        items={RANGE}
      >
        <Reveal className="mt-10">
          <TiltCard max={4} className="rounded-[28px]">
            <Link
              href={GSTORE_HREF}
              className="lq-dark group relative grid overflow-hidden rounded-[28px] ring-1 ring-white/10 md:grid-cols-[1.1fr_1fr]"
            >
              <div aria-hidden="true" className="lq-glow -left-20 -top-24 h-72 w-72 bg-ember-500/40" />
              <div className="relative flex flex-col p-7 md:p-10">
                <Image
                  src={getAssetPath("/images/gstore/greyorange-logo-white.png")}
                  alt="GreyOrange"
                  width={188}
                  height={59}
                  className="h-8 w-auto"
                />
                <p className="mt-6 font-heading text-sm font-bold uppercase tracking-[0.14em] text-ember-400">
                  Retail RFID · gStore
                </p>
                <h3 className="lq-h3 mt-3 text-white">&ldquo;Like Google Maps for your store inventory&rdquo;</h3>
                <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-slate-300">
                  gStore pairs hybrid overhead and handheld RFID with real-time inventory intelligence and guided store
                  workflows, so teams always know what&apos;s in stock and where.
                </p>
                <span className="lq-link mt-6 w-fit text-ember-300">
                  Explore gStore <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <div className="relative min-h-[220px] overflow-hidden">
                <Image
                  src={getAssetPath("/images/gstore/feature-hybrid-rfid.webp")}
                  alt="Overhead RFID reader and handheld RFID scanner in a clothing store"
                  fill
                  sizes="(min-width: 768px) 560px, 100vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-ink/60 via-transparent to-transparent max-md:bg-gradient-to-b" />
              </div>
            </Link>
          </TiltCard>
        </Reveal>
      </RangeGrid>

      <OrderOnline category="RFID hardware" products={products} supplementary={SUPPLEMENTARY} />
    </>
  );
}
