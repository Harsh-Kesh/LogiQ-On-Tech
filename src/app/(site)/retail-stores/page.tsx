import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  MonitorPlay,
  PackageOpen,
  Printer,
  Radio,
  ScanLine,
  ShoppingBag,
  Smartphone,
  Tag,
  type LucideIcon,
} from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Reveal, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { getAssetPath } from "@/lib/nav";

export const metadata: Metadata = {
  title: "Retail Stores",
  description:
    "Retail store technology from LogiQ-On Tech: item-level RFID with gStore, SOLUM electronic shelf labels, digital signage, barcode scanners, mobile computers, point-of-sale printers and click & collect support.",
};

const GSTORE = "/solutions/retail-rfid-solutions/gstore-greyorange";

type Tile = {
  icon: LucideIcon;
  kicker: string;
  title: string;
  desc: string;
  href: string;
  image?: { src: string; alt: string };
  className: string;
};

const TILES: Tile[] = [
  {
    icon: Radio,
    kicker: "Item-level RFID",
    title: "Know what's on the floor, the back room and in transit",
    desc: "Fixed overhead and handheld RFID readers, tags and printers count every item in minutes. Pair them with gStore for real-time stock and AI-driven store tasks.",
    href: "/products/rfid-solutions",
    image: { src: "/scraped/images/gstore/OverheadRFID_2.webp", alt: "Overhead RFID reader and handheld RFID scanner in a fashion store" },
    className: "sm:col-span-2 lg:col-span-4 lg:row-span-2",
  },
  {
    icon: Tag,
    kicker: "Electronic shelf labels",
    title: "Prices right, every shelf",
    desc: "SOLUM ESLs change prices across the store in moments, with no paper tickets.",
    href: "/solutions#esl",
    image: { src: "/images/photos/retail-shelf-labels.jpg", alt: "Shelf price labels across a fresh produce display" },
    className: "lg:col-span-2",
  },
  {
    icon: MonitorPlay,
    kicker: "Displays & signage",
    title: "Screens that sell",
    desc: "Interactive displays and digital signage, designed, mounted and installed by our team.",
    href: "/products/digital-signage",
    image: { src: "/images/photos/retail-interactive-display.jpg", alt: "Shopper browsing the product range on a large in-store touchscreen" },
    className: "lg:col-span-2",
  },
  {
    icon: ScanLine,
    kicker: "Scanners & mobile computers",
    title: "Answers in every associate's hand",
    desc: "Barcode scanners and rugged mobile computers for price checks, stock lookups and receiving.",
    href: "/products/barcode-scanners",
    image: { src: "/images/photos/retail-associate-scan.jpg", alt: "Store associate checking stock on a tablet beside a clothing rail" },
    className: "lg:col-span-2",
  },
  {
    icon: Printer,
    kicker: "Point-of-sale printers",
    title: "Receipts and labels, fast",
    desc: "Receipt, label and tag printers that keep the counter and the back room moving.",
    href: "/products/label-printing/desktop-printers",
    className: "lg:col-span-2",
  },
  {
    icon: ShoppingBag,
    kicker: "Click & collect",
    title: "Store fulfilment without the scramble",
    desc: "Mobile computers guide picks, printers label orders and gStore orchestrates pick-up and ship-from-store.",
    href: "/products/mobile-computers",
    className: "sm:col-span-2 lg:col-span-2",
  },
];

const DAY = [
  {
    icon: PackageOpen,
    time: "Deliveries",
    title: "Stock in, fast",
    desc: "Handheld RFID and barcode scanners receive cartons quickly and accurately, so stock reaches the floor sooner.",
  },
  {
    icon: Tag,
    time: "Shelves",
    title: "Prices and gaps handled",
    desc: "Electronic shelf labels update prices centrally while replenishment alerts flag gaps before shoppers notice.",
  },
  {
    icon: Smartphone,
    time: "Shop floor",
    title: "Staff with answers",
    desc: "Associates check stock and locations on a mobile device, and interactive displays help shoppers explore the range.",
  },
  {
    icon: ShoppingBag,
    time: "Online orders",
    title: "Orders out the door",
    desc: "Click & collect and ship-from-store orders are picked, labelled and handed over accurately.",
  },
];

function BentoTile({ t }: { t: Tile }) {
  const big = t.className.includes("row-span-2");
  return (
    <StaggerItem className={t.className}>
      <TiltCard className="h-full rounded-[28px]" max={big ? 4 : 7}>
        <Link
          href={t.href}
          className={`group relative flex h-full min-h-[280px] flex-col justify-end overflow-hidden rounded-[28px] p-6 sm:p-7 ${
            t.image ? "bg-ink text-white" : "border border-slate-200 bg-gradient-to-br from-white to-brand-50 text-ink"
          } ${big ? "lg:min-h-[580px]" : ""}`}
        >
          {t.image && (
            <>
              <Image
                src={getAssetPath(t.image.src)}
                alt={t.image.alt}
                fill
                sizes={big ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
                className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink via-ink/75 to-ink/10" />
            </>
          )}
          <span
            className={`absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
              t.image ? "bg-white/15 text-white backdrop-blur" : "bg-ink text-white"
            }`}
          >
            <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
          </span>
          {!t.image && (
            <span className="absolute left-6 top-6 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-signal-500 text-white sm:left-7 sm:top-7">
              <t.icon className="h-6 w-6" aria-hidden="true" />
            </span>
          )}
          <div className="relative">
            <p className={`flex items-center gap-2 font-heading text-[13px] font-bold uppercase tracking-[0.14em] ${t.image ? "text-signal-300" : "text-brand-600"}`}>
              {t.image && <t.icon className="h-4 w-4" aria-hidden="true" />}
              {t.kicker}
            </p>
            <h3 className={`mt-2 font-bold ${big ? "lq-h2 max-w-xl" : "text-xl"}`}>{t.title}</h3>
            <p className={`mt-2 max-w-xl text-[15px] leading-relaxed ${t.image ? "text-slate-200" : "text-slate-600"}`}>{t.desc}</p>
          </div>
        </Link>
      </TiltCard>
    </StaggerItem>
  );
}

export default function RetailStoresPage() {
  return (
    <>
      <PageHero
        eyebrow="Retail stores"
        title="Store technology that keeps"
        highlight="shelves full and prices right."
        lede="From item-level RFID to electronic shelf labels, signage, scanners and printers, LogiQ-On Tech supplies, installs and supports the technology a modern store runs on."
        image="/images/pexels/retail-store-aisle.jpg"
        imageAlt="Shopper walking down a stocked supermarket aisle"
        crumbs={[{ label: "Retail stores" }]}
      >
        <Link href="/request?type=demo" className="lq-btn lq-btn-primary">
          Request a demo <ArrowRight className="lq-arrow" aria-hidden="true" />
        </Link>
        <Link href={GSTORE} className="lq-btn lq-btn-ghost">
          Explore gStore
        </Link>
      </PageHero>

      <section className="lq-section bg-white">
        <div className="lq-container">
          <SectionHeading
            eyebrow="Across the store"
            title="Everything a modern store runs on."
            lede="Pick one piece or bring it all together. We help you choose, then install, configure and support it."
          />
          <Stagger className="mt-10 grid gap-5 sm:grid-cols-2 md:mt-14 lg:grid-cols-6" gap={0.07}>
            {TILES.map((t) => (
              <BentoTile key={t.kicker} t={t} />
            ))}
          </Stagger>
        </div>
      </section>

      <section className="lq-dark lq-section relative overflow-hidden">
        <div aria-hidden="true" className="lq-grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div aria-hidden="true" className="lq-glow -left-24 bottom-0 h-80 w-80 bg-signal-500/30" />
        <div className="lq-container relative">
          <SectionHeading
            eyebrow="A day in the store"
            title="Where it helps,"
            highlight="from delivery to doorstep."
            align="center"
          />
          <Stagger className="relative mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div aria-hidden="true" className="absolute left-[12%] right-[12%] top-7 hidden h-px bg-gradient-to-r from-brand-500/0 via-signal-400/60 to-brand-500/0 lg:block" />
            {DAY.map((d, i) => (
              <StaggerItem key={d.title}>
                <div className="lq-glass relative h-full rounded-3xl p-6 transition-transform duration-300 hover:-translate-y-1">
                  <div className="flex items-center gap-3">
                    <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-signal-500 text-white shadow-lg shadow-brand-600/30">
                      <d.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="font-heading text-sm font-bold uppercase tracking-[0.14em] text-signal-300">
                      {String(i + 1).padStart(2, "0")} · {d.time}
                    </span>
                  </div>
                  <h3 className="mt-5 text-xl font-bold text-white">{d.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-300">{d.desc}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <section className="lq-section bg-white">
        <div className="lq-container">
          <Reveal>
            <div className="relative overflow-hidden rounded-[32px] border border-orange-100 bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100/60">
              <div aria-hidden="true" className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-ember-300/30 blur-3xl" />
              <div className="relative grid items-center gap-10 p-7 sm:p-10 lg:grid-cols-[1.3fr_1fr] lg:p-14">
                <div>
                  <Image
                    src={getAssetPath("/images/partners/GreyOrange-logo-R.png")}
                    alt="GreyOrange"
                    width={180}
                    height={48}
                    className="h-9 w-auto"
                  />
                  <p className="mt-6 font-heading text-[13px] font-bold uppercase tracking-[0.14em] text-ember-700">Retail RFID · gStore</p>
                  <h2 className="lq-h2 mt-3 text-ink">Inventory that thinks for itself.</h2>
                  <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg">
                    gStore by GreyOrange turns RFID data into live store inventory, with guided tasks that keep shelves full and
                    orders on time. LogiQ-On Tech brings it to retailers across Australia and New Zealand.
                  </p>
                  <ul className="mt-6 grid gap-2.5">
                    {["Hybrid overhead and handheld RFID", "Stock located down to the aisle and shelf", "Go live in less than four weeks"].map(
                      (p) => (
                        <li key={p} className="flex items-center gap-3 text-[15px] text-slate-800">
                          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ember-600 text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          {p}
                        </li>
                      )
                    )}
                  </ul>
                  <Link href={GSTORE} className="lq-btn mt-8 bg-ember-700 text-white shadow-lg shadow-ember-700/25 hover:bg-ember-800">
                    Explore gStore <ArrowRight className="lq-arrow" aria-hidden="true" />
                  </Link>
                </div>
                <TiltCard className="mx-auto w-full max-w-[260px] rounded-[40px]" max={10} glare={false}>
                  <Image
                    src={getAssetPath("/images/gstore/phone-zoom.png")}
                    alt="gStore app on a phone showing a product's stock by location"
                    width={956}
                    height={1920}
                    sizes="260px"
                    className="h-auto w-full drop-shadow-[0_30px_40px_rgba(194,65,12,0.25)]"
                  />
                </TiltCard>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
