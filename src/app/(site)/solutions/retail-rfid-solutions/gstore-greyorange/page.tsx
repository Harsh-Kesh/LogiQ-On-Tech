import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BrainCircuit, Quote, Users, Zap } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { Counter, Reveal, SplitWords, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { BUZZ_ARTICLE_URL, BUZZ_POSTS } from "@/lib/data/site";
import { getAssetPath } from "@/lib/nav";
import { FeatureTabs, LoopVideo } from "./GstoreClient";

export const metadata: Metadata = {
  title: "gStore by GreyOrange | Retail RFID",
  description:
    "gStore by GreyOrange, delivered in Australia and New Zealand by LogiQ-On Tech: RFID-powered, AI-driven store inventory with real-time visibility, smart replenishment and faster fulfilment.",
};

const AI_POINTS = [
  {
    icon: BrainCircuit,
    title: "AI-powered decisioning",
    desc: "Smart tasking and intelligent replenishment that keep shelves full, associates focused and sales climbing.",
  },
  {
    icon: Zap,
    title: "Real-time optimisation",
    desc: "Always-on visibility and pick-pathing to ensure on-time fulfilment and smooth store execution.",
  },
  {
    icon: Users,
    title: "Human and digital orchestration",
    desc: "Virtual store associates and digital stylists for real-time clienteling that elevates the customer experience.",
  },
];

const STATS = [
  { value: 99, caption: "inventory accuracy across 200+ stores for a leading specialty retailer" },
  { value: 20, caption: "sales uplift just weeks after go-live at a global fashion brand's flagship store" },
  { value: 45, caption: "immediate boost in operational productivity for a top U.S. retailer" },
];

const VIEWS = [
  {
    title: "40% lift in sales per associate with actionable insights",
    desc: "gStore gives you the store's pulse in real time, from sales to compliance to merchandising.",
    video: "/images/gstore/videos/insights-bg.mp4",
    pills: [
      "AI-driven recommendations",
      "Drill-down analytics from country to store level",
      "Compliance alerts",
      "Stock management analytics",
      "Visual merchandising insights",
    ],
  },
  {
    title: "360° real-time view for store managers",
    desc: "From customers to inventory to associates, managers know exactly what's going on, and where.",
    video: "/images/gstore/videos/manager-view-bg.mp4",
    pills: [
      "Shop floor compliance",
      "Customer walk-in overview",
      "Live inventory view and heatmaps",
      "Task allocation and workforce insights",
      "AI-driven merchandising",
    ],
  },
];

const ENTERPRISE = [
  {
    title: "Hybrid overhead + handheld RFID",
    desc: "gStore is the only platform to support both types of RFID, for unmatched accuracy and operational flexibility in a single store.",
    image: "/images/gstore/feature-hybrid-rfid.webp",
    alt: "Overhead RFID reader and handheld RFID scanner in a fashion store",
  },
  {
    title: "Modular, scalable and hardware-agnostic",
    desc: "Deploy across regions, formats or tech maturity levels. Works in RFID and non-RFID environments and integrates with POS, ERP and OMS systems.",
    image: "/scraped/images/gstore/Homeimage_1.webp",
    alt: "Store manager and associate reviewing stock on a tablet in a fashion store",
  },
  {
    title: "Rapid deployment, instant adoption",
    desc: "Go live in less than 4 weeks. Train associates in 1 hour with a mobile-first design and one-click actions, then scale to hundreds of stores without disruption.",
    image: "/images/gstore/feature-rapid-deployment.jpg",
    alt: "Associate checking a jacket on a mannequin with live stock details overlaid",
  },
];

// LogiQ-On Buzz articles on retail RFID (their intro images carry no old branding).
const READING = BUZZ_POSTS.filter((p) => p.id === 510 || p.id === 501);

const warmEyebrow = "font-heading text-[13px] font-bold uppercase tracking-[0.14em] text-ember-700";

export default function GstoreGreyOrangePage() {
  return (
    <>
      <PageHero
        eyebrow="Retail RFID · gStore by GreyOrange"
        title="Your inventory is about to get way more"
        highlight="intelligent."
        lede="gStore is the unified retail SaaS app that makes inventory self-aware and RFID-enabled stores autonomous. LogiQ-On Tech partners with GreyOrange to bring it to retailers in Australia and New Zealand."
        image="/scraped/images/gstore/Readyset_1.jpg"
        imageAlt="Store associate using gStore on a tablet, with product stock and locations shown on screen"
        crumbs={[{ label: "Solutions", href: "/solutions" }, { label: "gStore by GreyOrange" }]}
      >
        <Link href="/request?type=demo" className="lq-btn lq-btn-primary">
          Request a demo <ArrowRight className="lq-arrow" aria-hidden="true" />
        </Link>
        <a href="#outcomes" className="lq-btn lq-btn-ghost">
          See what it does
        </a>
      </PageHero>

      {/* AI you can see */}
      <section className="lq-section bg-gradient-to-br from-orange-50 via-amber-50 to-orange-50">
        <div className="lq-container grid items-center gap-12 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <Reveal y={10}>
              <Image
                src={getAssetPath("/images/partners/GreyOrange-logo-R.png")}
                alt="GreyOrange"
                width={180}
                height={48}
                className="h-9 w-auto"
              />
            </Reveal>
            <SplitWords text="This is the AI you can see." className="lq-h2 mt-6 text-ink" />
            <Reveal delay={0.1}>
              <p className="mt-3 font-heading text-xl font-bold text-ember-700">This is hyper-intelligent inventory with gStore.</p>
              <p className="mt-5 text-base leading-relaxed text-slate-700 sm:text-lg">
                Built by GreyOrange, the global leader in AI-driven warehouse orchestration, gStore enables:
              </p>
            </Reveal>
            <Stagger className="mt-6 grid gap-4">
              {AI_POINTS.map((p) => (
                <StaggerItem key={p.title}>
                  <div className="flex gap-4 rounded-2xl border border-orange-100 bg-white/70 p-4 transition-[background-color,box-shadow] duration-300 hover:bg-white hover:shadow-lg hover:shadow-orange-900/5">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-ember-500 to-amber-500 text-white">
                      <p.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-ink">{p.title}</h3>
                      <p className="mt-1 text-[15px] leading-relaxed text-slate-700">{p.desc}</p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
          <Reveal delay={0.15} y={40}>
            <TiltCard className="rounded-[32px]" max={7}>
              <div className="rounded-[32px] border border-orange-100 bg-white p-6 shadow-[0_40px_80px_-40px_rgb(194_65_12/0.45)] sm:p-10">
                <Image
                  src={getAssetPath("/images/gstore/collection.png")}
                  alt="gStore on a desktop, laptop, tablet and phone, showing fitting-room requests, store maps and associate tasks"
                  width={945}
                  height={556}
                  sizes="(min-width: 1024px) 45vw, 100vw"
                  className="h-auto w-full"
                />
              </div>
            </TiltCard>
          </Reveal>
        </div>
      </section>

      {/* Proven performance */}
      <section className="lq-section bg-white">
        <div className="lq-container">
          <div className="mx-auto max-w-3xl text-center">
            <Reveal y={10}>
              <p className={warmEyebrow}>Proven performance</p>
            </Reveal>
            <SplitWords text="Results retailers can see on day one." className="lq-h2 mt-4 text-ink" />
            <Reveal delay={0.1}>
              <p className="lq-lead mx-auto mt-5 max-w-2xl">Reported by GreyOrange from gStore customers around the world.</p>
            </Reveal>
          </div>
          <Stagger className="mt-10 grid gap-5 md:mt-14 md:grid-cols-3">
            {STATS.map((s) => (
              <StaggerItem key={s.value}>
                <TiltCard className="h-full rounded-3xl" max={8}>
                  <div className="h-full rounded-3xl border border-orange-100 bg-gradient-to-br from-orange-50 to-amber-50 p-7 text-center sm:p-8">
                    <Counter value={s.value} suffix="%" className="font-heading text-6xl font-extrabold tracking-tight text-ember-600 sm:text-7xl" />
                    <p className="mx-auto mt-4 max-w-xs text-base leading-relaxed text-slate-700">{s.caption}</p>
                  </div>
                </TiltCard>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Outcomes */}
      <section id="outcomes" className="lq-section scroll-mt-16 bg-gradient-to-b from-amber-50 to-orange-50">
        <div className="lq-container">
          <div className="mb-10 max-w-3xl md:mb-14">
            <Reveal y={10}>
              <p className={warmEyebrow}>On the shop floor</p>
            </Reveal>
            <SplitWords text="What happens when your store runs on gStore" className="lq-h2 mt-4 text-ink" />
            <Reveal delay={0.1}>
              <p className="lq-lead mt-5">
                Real-time inventory data, guided workflows and AI-powered recommendations come together to change how work gets
                done on the sales floor. Pick an outcome to see it in the app.
              </p>
            </Reveal>
          </div>
          <FeatureTabs />
        </div>
      </section>

      {/* Insights + manager view */}
      <section className="lq-section bg-white">
        <Stagger className="lq-container grid gap-6 lg:grid-cols-2">
          {VIEWS.map((v) => (
            <StaggerItem key={v.title}>
              <article className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-orange-100 bg-gradient-to-br from-orange-50 to-amber-50 transition-shadow duration-300 hover:shadow-[0_32px_64px_-32px_rgb(194_65_12/0.4)]">
                <div className="aspect-video overflow-hidden bg-ink">
                  <LoopVideo src={v.video} label={v.title} className="transition-transform duration-700 group-hover:scale-[1.03]" />
                </div>
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <h2 className="lq-h3 text-ink">{v.title}</h2>
                  <p className="mt-3 text-base leading-relaxed text-slate-700">{v.desc}</p>
                  <ul className="mt-5 flex flex-wrap gap-2">
                    {v.pills.map((p) => (
                      <li key={p} className="rounded-full border border-orange-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-ember-800">
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Enterprise-grade */}
      <section className="lq-section bg-gradient-to-br from-orange-50 via-amber-50 to-orange-50">
        <div className="lq-container">
          <div className="mx-auto mb-10 max-w-3xl text-center md:mb-14">
            <Reveal y={10}>
              <p className={warmEyebrow}>Built for retail at scale</p>
            </Reveal>
            <SplitWords text="Enterprise-grade and store-ready by design" className="lq-h2 mt-4 text-ink" />
          </div>
          <Stagger className="grid gap-5 md:grid-cols-3">
            {ENTERPRISE.map((f) => (
              <StaggerItem key={f.title}>
                <TiltCard className="h-full rounded-[28px]" max={6}>
                  <article className="group h-full overflow-hidden rounded-[28px] border border-orange-100 bg-white">
                    <div className="relative h-52 overflow-hidden">
                      <Image
                        src={getAssetPath(f.image)}
                        alt={f.alt}
                        fill
                        sizes="(min-width: 768px) 33vw, 100vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    </div>
                    <div className="p-6">
                      <h3 className="text-xl font-bold text-ink">{f.title}</h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-slate-700">{f.desc}</p>
                    </div>
                  </article>
                </TiltCard>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Video + Fabletics */}
      <section className="lq-section bg-white">
        <div className="lq-container grid items-center gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
          <Reveal>
            <div className="aspect-video overflow-hidden rounded-[28px] border border-orange-100 bg-ink shadow-[0_40px_80px_-40px_rgb(194_65_12/0.45)]">
              <iframe
                className="h-full w-full"
                src="https://www.youtube-nocookie.com/embed/-uJI-yQG3Ow"
                title="gStore by GreyOrange video"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <figure className="relative rounded-[28px] border border-orange-100 bg-gradient-to-br from-orange-50 to-amber-50 p-7 sm:p-9">
              <Quote className="h-10 w-10 text-ember-500" aria-hidden="true" />
              <p className={`${warmEyebrow} mt-4`}>Customer story</p>
              <p className="mt-2 font-heading text-lg font-bold text-ink">
                Fabletics drives 20% sales lift with 97% on-floor availability
              </p>
              <blockquote className="mt-4 text-base leading-relaxed text-slate-800 sm:text-lg">
                &ldquo;Our teams instantly know what&apos;s missing, and where, so we always have the right stock in the right place to
                generate the most sales. It all adds up to smoother operations and a better customer experience.&rdquo;
              </blockquote>
              <figcaption className="mt-6 flex flex-wrap items-center gap-4 border-t border-orange-200 pt-5">
                <Image
                  src={getAssetPath("/images/gstore/fabletics-logo.png")}
                  alt="Fabletics"
                  width={204}
                  height={26}
                  className="h-5 w-auto"
                />
                <span className="text-[15px] text-slate-700">
                  <strong className="text-ink">Ron Harries</strong>, Senior Vice President, Head of Retail
                </span>
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* Further reading */}
      {READING.length > 0 && (
        <section className="lq-section-sm bg-gradient-to-br from-orange-50 to-amber-50">
          <div className="lq-container">
            <Reveal y={10}>
              <h2 className="font-heading text-2xl font-bold text-ink sm:text-3xl">Planning a retail RFID roll-out?</h2>
            </Reveal>
            <Stagger className="mt-6 grid gap-5 md:grid-cols-2">
              {READING.map((p) => (
                <StaggerItem key={p.id}>
                  <a
                    href={BUZZ_ARTICLE_URL(p.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex h-full gap-4 overflow-hidden rounded-3xl border border-orange-100 bg-white p-3 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgb(194_65_12/0.45)] sm:gap-5"
                  >
                    <span className="relative w-28 shrink-0 overflow-hidden rounded-2xl sm:w-40">
                      <Image
                        src={getAssetPath(p.image)}
                        alt=""
                        fill
                        sizes="160px"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col py-2 pr-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-ember-700">LogiQ-On Buzz · {p.tag}</span>
                      <span className="mt-1.5 font-heading text-lg font-bold leading-snug text-ink">{p.title}</span>
                      <span className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{p.teaser}</span>
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-bold text-ink">
                        Read article <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">(opens in a new tab)</span>
                      </span>
                    </span>
                  </a>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>
      )}
    </>
  );
}
