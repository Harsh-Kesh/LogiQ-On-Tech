import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  LifeBuoy,
  MousePointer2,
  PencilRuler,
  Rocket,
  ScanSearch,
  ShoppingBag,
} from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import { BUZZ_ARTICLE_URL, BUZZ_POSTS, INDUSTRIES, PRODUCT_CATEGORIES } from "@/lib/data/site";
import { PARTNER_LOGOS } from "@/lib/data/partners";
import HeroScene from "@/components/site/HeroScene";
import PartnerCarousel from "@/components/site/PartnerCarousel";
import CategoryScroller from "@/components/site/home/CategoryScroller";
import { CinematicReveal, IndustryPanels, ScrollText } from "@/components/site/home/ScrollEffects";
import { SectionHeading } from "@/components/site/ui";
import { AutoVideo, Counter, Magnetic, Parallax, Reveal, SplitWords, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";

export const metadata: Metadata = {
  title: { absolute: "LogiQ-On Tech — Supply Chain, Warehouse & Retail Technology" },
  description:
    "LogiQ-On Tech sources, installs and supports barcode, RFID, wireless, mobile computing, label printing and digital display technology for Australian warehouses, logistics and retail.",
};

const CAPABILITIES = [
  "Barcode scanning",
  "RFID tracking",
  "Wireless infrastructure",
  "Rugged mobile computing",
  "Label printing",
  "Digital signage",
  "Electronic shelf labels",
  "Device management",
];

const STEPS = [
  {
    icon: ScanSearch,
    title: "Discover",
    body: "A no-obligation discovery session. We walk the floor and map your processes, pain points and infrastructure before recommending anything.",
  },
  {
    icon: PencilRuler,
    title: "Design",
    body: "Wireless site surveys, device selection and system design built around your layout, your volumes and the systems you already run.",
  },
  {
    icon: Rocket,
    title: "Deploy",
    body: "Supply, installation, configuration and staff training delivered as one coordinated roll-out — hardware, software and wireless from one partner.",
  },
  {
    icon: LifeBuoy,
    title: "Support",
    body: "Mobile device management, terminal emulation, screen modernisation and ongoing support keep everything running long after go-live.",
  },
];

const GSTORE_STATS = [
  { value: 99, suffix: "%", label: "inventory accuracy across 200+ stores" },
  { value: 20, suffix: "%", label: "sales uplift weeks after go-live" },
  { value: 45, suffix: "%", label: "boost in operational productivity" },
];

export default function HomePage() {
  const [featured, ...recent] = BUZZ_POSTS.slice(0, 3);

  return (
    <>
      {/* ---------------- Hero ---------------- */}
      <section className="lq-dark relative flex min-h-[100svh] items-end overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_15%,rgba(129,16,255,0.4),transparent_60%),radial-gradient(ellipse_at_90%_80%,rgba(51,231,245,0.18),transparent_55%)]"
        />
        <HeroScene className="absolute inset-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/10 md:bg-gradient-to-r md:from-ink md:via-ink/75 md:to-ink/0"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />

        <div className="lq-container relative pb-14 pt-36 md:pb-20">
          <Reveal immediate y={12}>
            <p className="lq-eyebrow">Supply chain · Warehouse · Retail technology</p>
          </Reveal>
          <SplitWords
            as="h1"
            immediate
            delay={0.15}
            className="lq-h1 mt-6 max-w-[15ch] sm:max-w-4xl"
            text="Unlock greater supply chain efficiency with"
            highlight="bespoke tech & automation."
          />
          <Reveal immediate delay={0.55}>
            <p className="lq-lead mt-6 max-w-2xl">
              LogiQ-On Tech sources, installs and supports the barcode, RFID, wireless and mobile technology that keeps
              Australian warehouses, logistics and retail moving — from the first discovery session to go-live and beyond.
            </p>
          </Reveal>
          <Reveal immediate delay={0.7} className="mt-9 flex flex-wrap items-center gap-3">
            <Magnetic>
              <Link href="/contact" className="lq-btn lq-btn-primary h-14 px-8 text-base">
                Book a discovery session <ArrowRight className="lq-arrow" />
              </Link>
            </Magnetic>
            <Link href="/products/shop" className="lq-btn lq-btn-ghost h-14 px-8 text-base">
              <ShoppingBag /> Shop products
            </Link>
          </Reveal>
          <Reveal immediate delay={0.85}>
            <ul className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-[15px] text-slate-300">
              {["Since 2020", "Melbourne & Adelaide", `${PARTNER_LOGOS.length} technology partners`, "Australia & New Zealand"].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-signal-400 shadow-[0_0_12px_2px_rgba(51,231,245,0.6)]" />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <div aria-hidden="true" className="absolute bottom-8 right-8 hidden flex-col items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400 md:flex">
          <MousePointer2 className="h-4 w-4 animate-bounce" />
          <span className="[writing-mode:vertical-rl]">Scroll</span>
        </div>
      </section>

      {/* ---------------- Capability marquee ---------------- */}
      <div className="lq-marquee-wrap overflow-hidden border-b border-slate-200 bg-white py-6">
        <p className="sr-only">Capabilities: {CAPABILITIES.join(", ")}</p>
        <div className="lq-marquee" style={{ "--marquee-duration": "50s" } as React.CSSProperties} aria-hidden="true">
          {[...CAPABILITIES, ...CAPABILITIES].map((c, i) => (
            <span key={i} className="flex items-center gap-8 whitespace-nowrap px-4 font-heading text-2xl font-bold tracking-tight text-ink md:text-[32px]">
              <span className="h-3 w-3 rotate-45 rounded-[3px] bg-gradient-to-br from-brand-500 to-signal-400" />
              {c}
            </span>
          ))}
        </div>
      </div>

      {/* ---------------- Statement + numbers ---------------- */}
      <section className="lq-section bg-white">
        <div className="lq-container grid items-end gap-12 lg:grid-cols-[1fr_380px] lg:gap-16">
          <div>
            <Reveal y={10}>
              <p className="lq-eyebrow">Leading supply chain infrastructure</p>
            </Reveal>
            <ScrollText
              className="mt-6 font-heading text-[clamp(1.6rem,1.15rem+1.9vw,2.75rem)] font-bold leading-[1.2] tracking-[-0.025em] text-ink"
              text="Customers expect real-time tracking, instant despatch and on-demand delivery. We work with everyone from upper management to the floor staff to design and implement the barcoding, tracking, data capture, wireless and inventory systems that make it possible."
            />
          </div>
          <Stagger className="grid grid-cols-2 gap-3">
            {[
              { n: PARTNER_LOGOS.length, s: "", l: "Technology partners" },
              { n: 6, s: "", l: "Technology categories" },
              { n: 2020, s: "", l: "Delivering since" },
              { n: 2, s: "", l: "Offices · VIC & SA" },
            ].map((st) => (
              <StaggerItem key={st.l} className="rounded-3xl border border-slate-200 bg-slate-50 p-6">
                <Counter value={st.n} suffix={st.s} className="block font-heading text-4xl font-extrabold tracking-tight text-ink tabular-nums" />
                <span className="mt-2 block text-sm font-medium text-slate-600">{st.l}</span>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ---------------- Product categories (pinned horizontal scroll) ---------------- */}
      <CategoryScroller categories={PRODUCT_CATEGORIES} />

      {/* ---------------- How we work ---------------- */}
      <CinematicReveal
        image="/images/photos/industry-warehousing.jpg"
        alt="Warehouse team moving through a wide pallet-racking aisle"
        eyebrow="How we work"
        title="Client-led development,"
        highlight="delivered by LogiQ-On Tech."
        body="You set the vision for your operation. We bring the hardware, software and wireless expertise to make it real — and stay with you long after go-live."
      />

      <section className="lq-section bg-white">
        <div className="lq-container grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="lg:sticky lg:top-[calc(var(--lq-header-h)+40px)] lg:self-start">
            <SectionHeading
              eyebrow="From discovery to support"
              title="Four steps."
              highlight="Zero hand-offs."
              lede="One team owns your project from the first floor walk to everyday support — no vendors pointing at each other."
            />
            <Reveal delay={0.2} className="mt-8">
              <Link href="/about" className="lq-link text-ink">
                Why LogiQ-On Tech <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>
          </div>
          <ol className="relative">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="sticky mb-6 last:mb-0"
                style={{ top: `calc(var(--lq-header-h) + 32px + ${i * 22}px)` }}
              >
                <div className="relative overflow-hidden rounded-[28px] border border-slate-200 bg-white p-7 shadow-[0_30px_60px_-40px_rgba(15,23,42,0.45)] md:p-9">
                  <div aria-hidden="true" className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br from-brand-100 to-signal-100 opacity-70 blur-2xl" />
                  <div className="relative flex items-start gap-5">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-signal-500 text-white shadow-[0_12px_30px_-10px_rgba(129,16,255,0.7)]">
                      <s.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-bold tabular-nums text-brand-600">Step {String(i + 1).padStart(2, "0")}</p>
                      <h3 className="mt-1 text-2xl font-bold text-ink md:text-[28px]">{s.title}</h3>
                      <p className="mt-3 text-base leading-relaxed text-slate-600">{s.body}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- Industries ---------------- */}
      <section className="lq-section bg-slate-50">
        <div className="lq-container">
          <SectionHeading
            eyebrow="Industries"
            title="Built for the way"
            highlight="your industry works."
            action={
              <Link href="/industries" className="lq-btn lq-btn-outline">
                All industries <ArrowUpRight />
              </Link>
            }
          />
          <Reveal className="mt-10">
            <IndustryPanels industries={INDUSTRIES} />
          </Reveal>
        </div>
      </section>

      {/* ---------------- gStore (GreyOrange) ---------------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100 lq-section">
        <div aria-hidden="true" className="lq-glow -right-20 top-0 h-96 w-96 bg-orange-300/70" />
        <div aria-hidden="true" className="lq-glow -left-32 bottom-0 h-80 w-80 bg-amber-200/80" />
        <div className="lq-container relative grid items-center gap-14 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <Reveal y={12}>
              <div className="flex items-center gap-4">
                <Image
                  src={getAssetPath("/images/partners/GreyOrange-logo-R.png")}
                  alt="GreyOrange"
                  width={150}
                  height={40}
                  className="h-8 w-auto"
                />
                <span className="rounded-full bg-orange-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                  Featured platform
                </span>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <h2 className="lq-h2 mt-6 text-ink">
                Your inventory is about to get way more{" "}
                <span className="bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent">intelligent.</span>
              </h2>
            </Reveal>
            <Reveal delay={0.2}>
              <p className="lq-lead mt-5 max-w-xl !text-slate-700">
                gStore by GreyOrange is the unified retail app that makes inventory self-aware and RFID-enabled stores
                autonomous — like Google Maps for your store inventory. LogiQ-On Tech brings it to Australia and New Zealand.
              </p>
            </Reveal>
            <Stagger className="mt-9 grid grid-cols-3 gap-3">
              {GSTORE_STATS.map((s) => (
                <StaggerItem key={s.label} className="rounded-3xl border border-orange-200/70 bg-white/70 p-5 backdrop-blur">
                  <Counter value={s.value} suffix={s.suffix} className="block font-heading text-3xl font-extrabold tabular-nums text-orange-600 md:text-4xl" />
                  <span className="mt-2 block text-[13px] font-medium leading-snug text-slate-700 md:text-sm">{s.label}</span>
                </StaggerItem>
              ))}
            </Stagger>
            <p className="mt-3 text-[13px] text-slate-600">Results reported by GreyOrange retail customers.</p>
            <Reveal delay={0.2} className="mt-8 flex flex-wrap gap-3">
              <Link href="/solutions/retail-rfid-solutions/gstore-greyorange" className="lq-btn lq-btn-dark">
                Explore gStore <ArrowRight className="lq-arrow" />
              </Link>
              <a href={BUZZ_ARTICLE_URL(530)} target="_blank" rel="noopener noreferrer" className="lq-btn lq-btn-outline">
                See it in action <ArrowUpRight />
              </a>
            </Reveal>
          </div>

          <Reveal delay={0.15} y={50} className="relative pb-12 pl-6 sm:pl-12">
            <TiltCard max={7} className="rounded-[32px]">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[32px] bg-orange-200 shadow-[0_50px_100px_-40px_rgba(194,65,12,0.55)] ring-1 ring-orange-900/10">
                <AutoVideo
                  src="/images/gstore/videos/accuracy-bg.mp4"
                  className="absolute inset-0 h-full w-full object-cover"
                  label="gStore pinpointing items on a 3D store map"
                />
              </div>
            </TiltCard>
            <Parallax distance={40} className="absolute -bottom-2 left-0 w-[34%] min-w-[130px] max-w-[200px]">
              <div className="animate-float overflow-hidden rounded-[26px] bg-white p-1.5 shadow-[0_30px_60px_-20px_rgba(15,23,42,0.45)] ring-1 ring-black/5">
                <AutoVideo src="/images/gstore/videos/visibility-mobile.mp4" className="aspect-[9/16] w-full rounded-[20px] object-cover" />
              </div>
            </Parallax>
            <div className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-ink shadow-lg backdrop-blur">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-500 opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-600" />
              </span>
              Live RFID inventory
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------- Partners slideshow ---------------- */}
      <section className="lq-dark relative overflow-hidden py-16 md:py-24">
        <div aria-hidden="true" className="lq-grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
        <div aria-hidden="true" className="lq-glow left-1/2 top-1/3 h-96 w-[40rem] -translate-x-1/2 bg-brand-600/40" />
        <div className="lq-container relative">
          <SectionHeading
            eyebrow="Our ecosystem"
            title="Backed by the brands"
            highlight="that set the standard."
            lede="We partner with leading hardware makers, solution specialists and software developers — so you get the right technology, not just the one we happen to stock."
            action={
              <Link href="/partners" className="lq-btn lq-btn-ghost">
                All {PARTNER_LOGOS.length} partners <ArrowUpRight />
              </Link>
            }
          />
        </div>
        <div className="relative mt-4">
          <PartnerCarousel partners={PARTNER_LOGOS} />
        </div>
      </section>

      {/* ---------------- Buzz ---------------- */}
      <section className="lq-section bg-white">
        <div className="lq-container">
          <SectionHeading
            eyebrow="LogiQ-On Buzz"
            title="News, stories &"
            highlight="Talking Tech."
            action={
              <Link href="/buzz" className="lq-btn lq-btn-outline">
                All posts <ArrowUpRight />
              </Link>
            }
          />
          <Stagger className="mt-10 grid gap-5 lg:grid-cols-2 lg:grid-rows-2">
            {[featured, ...recent].map((p, i) => (
              <StaggerItem key={p.id} className={i === 0 ? "lg:row-span-2" : ""}>
                <a
                  href={BUZZ_ARTICLE_URL(p.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group relative flex h-full overflow-hidden rounded-[28px] border border-slate-200 bg-white transition-shadow duration-300 hover:shadow-[0_30px_60px_-30px_rgba(15,23,42,0.35)] ${
                    i === 0 ? "flex-col" : "flex-col sm:flex-row"
                  }`}
                >
                  <div className={`relative overflow-hidden ${i === 0 ? "aspect-[16/10]" : "aspect-[16/10] sm:aspect-auto sm:w-[44%] sm:shrink-0"}`}>
                    <Image
                      src={getAssetPath(p.image)}
                      alt=""
                      fill
                      sizes={i === 0 ? "(min-width:1024px) 600px, 100vw" : "(min-width:640px) 300px, 100vw"}
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-6 md:p-7">
                    <span className="lq-chip self-start">{p.tag}</span>
                    <h3 className={`mt-4 font-bold leading-snug text-ink ${i === 0 ? "text-2xl md:text-[28px]" : "text-lg md:text-xl"}`}>{p.title}</h3>
                    {i === 0 && <p className="mt-3 text-base leading-relaxed text-slate-600">{p.teaser}</p>}
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-heading text-sm font-bold text-brand-700">
                      Read the post <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      <span className="sr-only">(opens in a new tab)</span>
                    </span>
                  </div>
                </a>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>
    </>
  );
}
