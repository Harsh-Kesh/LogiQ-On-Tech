"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, MapPin, Radio, ScanLine, Server, Tag, type LucideIcon } from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import { Reveal } from "@/components/site/motion";

type Solution = {
  id: string;
  label: string;
  kicker: string;
  title: string;
  lede: string;
  points: string[];
  cta: { label: string; href: string };
  icon: LucideIcon;
  image?: { src: string; alt: string; contain?: boolean };
  logos?: { src: string; alt: string }[];
  ember?: boolean;
};

const SOLUTIONS: Solution[] = [
  {
    id: "hardware",
    label: "Hardware solutions",
    kicker: "Zebra Intelligent Cabinets",
    title: "Smart, secure homes for your mobile devices",
    lede: "Zebra Intelligent Cabinets store and charge shared mobile computers in one secure unit, so devices stay organised, accounted for and ready for the next shift.",
    points: [
      "Secure storage and charging in one cabinet",
      "Sizes to suit a small team or a large fleet",
      "Set up alongside your device management, so every device is ready to work",
    ],
    cta: { label: "Explore mobile computers", href: "/products/mobile-computers" },
    icon: Server,
    image: {
      src: "/scraped/images/Products/Solutions/Intelligent_Cabinets/ZEBRA Intelligent Cabinets.jpg",
      alt: "Three Zebra Intelligent Cabinets in different sizes, holding charging mobile computers",
      contain: true,
    },
  },
  {
    id: "software",
    label: "Software solutions",
    kicker: "Stocktaking software",
    title: "Stocktakes done on the device in your hand",
    lede: "Our stocktaking software runs on rugged Android mobile computers for warehouse, retail and hospitality counts. Scan, count, review and send results without paper or re-keying.",
    points: [
      "Quick scan and item count with barcode, description, location and quantity",
      "Search, filter and review counts before you submit",
      "Send results by email, USB transfer or FTP",
    ],
    cta: { label: "Ask for a demo", href: "/request?type=demo" },
    icon: ScanLine,
    image: {
      src: "/images/photos/stocktake.jpg",
      alt: "Warehouse worker checking stock on a tablet with a handheld scanner",
    },
  },
  {
    id: "esl",
    label: "Electronic shelf labels",
    kicker: "SOLUM ESL",
    title: "Price changes across the store in moments",
    lede: "SOLUM electronic shelf labels update from one central system, so every shelf shows the right price at the right time, without printing or swapping paper tickets.",
    points: [
      "Instant, accurate price changes across every aisle",
      "Promotions start and finish exactly when planned",
      "Supplied, installed and supported by LogiQ-On Tech",
    ],
    cta: { label: "See retail store technology", href: "/retail-stores" },
    icon: Tag,
    image: {
      src: "/images/photos/retail-shelf-labels.jpg",
      alt: "Shelf price labels across a fresh produce display",
    },
    logos: [{ src: "/images/partners/solum-logo-ra.png", alt: "SOLUM" }],
  },
  {
    id: "asset",
    label: "Asset solutions",
    kicker: "BLE & RTLS tracking",
    title: "Know where your critical assets are, right now",
    lede: "Bluetooth Low Energy (BLE) tags and real-time location systems (RTLS) show where equipment, tools and high-value stock are across your site, with partners such as Cisco Spaces and HID.",
    points: [
      "Live location for equipment, tools and stock",
      "Less time spent searching for shared assets",
      "Location history to support audits and utilisation reviews",
    ],
    cta: { label: "Explore RFID & tracking", href: "/products/rfid-solutions" },
    icon: MapPin,
    logos: [
      { src: "/scraped/images/Products/Solutions/asset-management/Cisco-spaces.png", alt: "Cisco Spaces" },
      { src: "/scraped/images/Products/Solutions/asset-management/HID.png", alt: "HID" },
    ],
  },
  {
    id: "retail-rfid",
    label: "Retail RFID",
    kicker: "gStore by GreyOrange",
    title: "Store inventory that knows where everything is",
    lede: "gStore combines overhead and handheld RFID with AI-driven tasks, giving store teams accurate, real-time stock down to the aisle and shelf.",
    points: [
      "Hybrid overhead and handheld RFID in one platform",
      "Replenishment tasks raised before shelves run empty",
      "Go live in less than four weeks",
    ],
    cta: { label: "Explore gStore", href: "/solutions/retail-rfid-solutions/gstore-greyorange" },
    icon: Radio,
    image: {
      src: "/scraped/images/gstore/OverheadRFID_2.webp",
      alt: "Overhead RFID reader and a handheld RFID scanner in a fashion store",
    },
    ember: true,
  },
];

/** Floor-plan style visual for the asset panel: pulsing location pins + partner logos. */
function AssetVisual({ logos }: { logos: { src: string; alt: string }[] }) {
  const pins = [
    { top: "22%", left: "18%" },
    { top: "58%", left: "34%" },
    { top: "30%", left: "62%" },
    { top: "66%", left: "78%" },
  ];
  return (
    <div className="relative h-full w-full bg-gradient-to-br from-brand-50 via-white to-signal-50">
      <div aria-hidden="true" className="lq-grid-bg absolute inset-0 opacity-80" />
      <div aria-hidden="true" className="absolute inset-[12%] rounded-2xl border-2 border-dashed border-brand-200" />
      {pins.map((p, i) => (
        <span key={i} aria-hidden="true" className="absolute -translate-x-1/2 -translate-y-1/2" style={p}>
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-400/50" style={{ animationDelay: `${i * 0.4}s` }} />
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-600/40">
            <MapPin className="h-4 w-4" />
          </span>
        </span>
      ))}
      <div className="absolute inset-x-0 bottom-4 flex justify-center gap-3">
        {logos.map((l) => (
          <span key={l.alt} className="grid h-16 w-28 place-items-center rounded-xl bg-white p-2 shadow-md ring-1 ring-slate-200">
            <Image src={getAssetPath(l.src)} alt={l.alt} width={120} height={72} className="h-auto max-h-12 w-auto object-contain" />
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Sticky scroll-spy list (desktop) beside large solution panels. On mobile the list
 * becomes a swipeable row of jump links above the stacked panels.
 */
export default function SolutionsExplorer() {
  const [active, setActive] = useState(SOLUTIONS[0].id);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" }
    );
    SOLUTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const activeIndex = SOLUTIONS.findIndex((s) => s.id === active);

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-14">
      {/* Mobile jump links */}
      <nav aria-label="Solution areas" className="lq-noscroll -mx-5 flex gap-2 overflow-x-auto px-5 sm:-mx-7 sm:px-7 lg:hidden">
        {SOLUTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-ink"
          >
            <s.icon className="h-4 w-4 text-brand-600" aria-hidden="true" />
            {s.label}
          </a>
        ))}
      </nav>

      {/* Desktop scroll-spy */}
      <nav aria-label="Solution areas" className="hidden lg:block">
        <div className="sticky top-28">
          <ol className="relative grid gap-1.5 border-l-2 border-slate-200 pl-4">
            <span
              aria-hidden="true"
              className="absolute -left-[2px] top-0 h-1/5 w-[2px] rounded-full bg-gradient-to-b from-brand-500 to-signal-400 transition-transform duration-500 ease-out"
              style={{ transform: `translateY(${activeIndex * 100}%)` }}
            />
            {SOLUTIONS.map((s, i) => {
              const on = s.id === active;
              return (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    aria-current={on ? "true" : undefined}
                    className={`group flex min-h-[56px] items-center gap-3 rounded-2xl px-3 py-2 transition-colors duration-200 ${
                      on ? "bg-ink text-white shadow-lg shadow-ink/20" : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors ${
                        on ? (s.ember ? "bg-ember-500 text-white" : "bg-white/10 text-signal-300") : "bg-white text-brand-600 ring-1 ring-slate-200"
                      }`}
                    >
                      <s.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className={`block font-heading text-xs font-bold tabular-nums ${on ? "text-slate-300" : "text-slate-500"}`}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="block font-heading text-[15px] font-bold leading-tight">{s.label}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      </nav>

      {/* Panels */}
      <div className="grid gap-8 lg:gap-10">
        {SOLUTIONS.map((s, i) => (
          <Reveal key={s.id} as="article">
            <div
              id={s.id}
              className={`group scroll-mt-28 overflow-hidden rounded-[28px] border bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04),0_24px_48px_-28px_rgb(15_23_42/0.25)] transition-shadow duration-300 hover:shadow-[0_1px_2px_rgb(15_23_42/0.04),0_32px_64px_-28px_rgb(15_23_42/0.35)] ${
                s.ember ? "border-ember-200" : "border-slate-200"
              }`}
            >
              <div className="grid md:grid-cols-[1fr_1.05fr]">
                <div className={`relative h-60 overflow-hidden sm:h-72 md:order-2 md:h-auto md:min-h-[340px] ${s.image?.contain ? "bg-white" : "bg-slate-100"}`}>
                  {s.image ? (
                    <Image
                      src={getAssetPath(s.image.src)}
                      alt={s.image.alt}
                      fill
                      sizes="(min-width: 1024px) 40vw, (min-width: 768px) 50vw, 100vw"
                      className={`transition-transform duration-700 ease-out group-hover:scale-105 ${
                        s.image.contain ? "object-contain p-6" : "object-cover"
                      }`}
                    />
                  ) : (
                    <AssetVisual logos={s.logos ?? []} />
                  )}
                  <span
                    aria-hidden="true"
                    className={`absolute left-4 top-4 rounded-full px-3 py-1 font-heading text-xs font-bold tabular-nums shadow-sm ${
                      s.ember ? "bg-ember-600 text-white" : "bg-ink text-white"
                    }`}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>

                <div className="flex flex-col p-6 sm:p-8">
                  <p className={`font-heading text-[13px] font-bold uppercase tracking-[0.14em] ${s.ember ? "text-ember-700" : "text-brand-600"}`}>
                    {s.label} · {s.kicker}
                  </p>
                  <h3 className="lq-h3 mt-3 text-ink">{s.title}</h3>
                  <p className="mt-3 text-base leading-relaxed text-slate-700">{s.lede}</p>
                  <ul className="mt-5 grid gap-2.5">
                    {s.points.map((p) => (
                      <li key={p} className="flex gap-3 text-[15px] leading-snug text-slate-700">
                        <span
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
                            s.ember ? "bg-ember-100 text-ember-700" : "bg-brand-50 text-brand-600"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  {s.image && s.logos && (
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      {s.logos.map((l) => (
                        <span key={l.alt} className="grid h-12 place-items-center rounded-xl bg-slate-50 px-4 ring-1 ring-slate-200">
                          <Image src={getAssetPath(l.src)} alt={l.alt} width={110} height={36} className="h-auto max-h-7 w-auto object-contain" />
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-auto pt-6">
                    <Link
                      href={s.cta.href}
                      className={`lq-btn lq-btn-sm ${s.ember ? "bg-ember-700 text-white hover:bg-ember-800" : "lq-btn-dark"}`}
                    >
                      {s.cta.label} <ArrowRight className="lq-arrow" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
