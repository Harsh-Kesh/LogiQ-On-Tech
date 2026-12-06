import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Handshake, Lightbulb, Radio } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Reveal, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { ScrollText } from "@/components/site/home/ScrollEffects";
import { COMPANY } from "@/lib/data/site";
import { PARTNER_LOGOS } from "@/lib/data/partners";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Since 2020 LogiQ-On Tech has delivered tailored barcode, RFID, wireless and mobile technology for supply chain, retail, logistics and warehousing businesses across Australia and New Zealand.",
};

const PILLARS = [
  {
    icon: Handshake,
    title: "The LogiQ-On Tech difference",
    body: "We respect our clients and partners, and we work as one team with hardware makers, solution specialists and software developers. The goal is simple: solutions that are efficient and productive from day one.",
    chips: ["Collaborative", "Partner-agnostic", "Productive from day one"],
  },
  {
    icon: Lightbulb,
    title: "How we innovate",
    body: "Proven hardware, infrastructure and wireless capability, seen with a fresh perspective. We customise around your operation so your business modernises while you keep control of the systems that matter.",
    chips: ["Customised", "Hardware & infrastructure", "You stay in control"],
  },
  {
    icon: Radio,
    title: "Delivering the wireless future",
    body: "Retailers and distributors are asked to deliver faster for less. RFID, optical barcode recognition, machine learning and NFC give you the inventory accuracy, speed and control to do it — from Android stocktake apps to autonomous inventory platforms.",
    chips: ["RFID", "Optical recognition", "Machine learning", "NFC", "MDM", "Terminal emulation"],
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Tailored technology for"
        highlight="Australian supply chains."
        lede={`Since ${COMPANY.since}, LogiQ-On Tech has helped supply chain, retail, logistics and warehousing businesses run on technology built around the way they work.`}
        image="/images/photos/about-team.jpg"
        imageAlt="Two colleagues talking through a plan on a warehouse floor"
        crumbs={[{ label: "About Us" }]}
      >
        <Link href="/contact" className="lq-btn lq-btn-primary">
          Talk to our team <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      {/* Story */}
      <section className="lq-section bg-white">
        <div className="lq-container grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <Reveal>
            <p className="lq-eyebrow">Our story</p>
            <ul className="mt-8 space-y-5">
              {[
                ["Since", String(COMPANY.since)],
                ["Offices", COMPANY.locations.map((l) => l.label).join(" & ")],
                ["Technology partners", String(PARTNER_LOGOS.length)],
                ["Serving", "Australia & New Zealand"],
              ].map(([k, v]) => (
                <li key={k} className="flex items-baseline justify-between gap-6 border-b border-slate-200 pb-4">
                  <span className="text-[15px] text-slate-500">{k}</span>
                  <span className="text-right font-heading text-lg font-bold text-ink">{v}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <div>
            <ScrollText
              className="font-heading text-[clamp(1.6rem,3vw,2.4rem)] font-bold leading-[1.25] tracking-tight text-ink"
              text="We started with a shared vision: give growing businesses technology that is tailored to them, not squeezed into a box."
            />
            <Reveal delay={0.1}>
              <p className="mt-8 text-[17px] leading-relaxed text-slate-600">
                LogiQ-On Tech is a services and products provider for supply chain and logistics. We source, install and
                support barcode scanning, rugged mobile computers, RFID, label printing, digital displays and the
                wireless networks that tie them together — and we measure ourselves by our clients&apos; success and
                growth.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="lq-dark lq-section relative overflow-hidden">
        <div aria-hidden="true" className="lq-grid-bg absolute inset-0 opacity-60" />
        <div aria-hidden="true" className="lq-glow -right-32 top-0 h-[28rem] w-[28rem] bg-brand-600/40" />
        <div className="lq-container relative">
          <SectionHeading eyebrow="What drives us" title="Three ideas behind" highlight="every project." />
          <Stagger className="mt-12 grid gap-5 lg:grid-cols-3">
            {PILLARS.map((p, i) => (
              <StaggerItem key={p.title} className="h-full">
                <TiltCard max={6} className="h-full rounded-[28px]">
                  <article className="lq-glass flex h-full flex-col rounded-[28px] p-7 md:p-8">
                    <div className="flex items-center justify-between">
                      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-signal-500 text-white shadow-[0_12px_30px_-10px_rgba(51,231,245,0.6)]">
                        <p.icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <span aria-hidden="true" className="font-heading text-5xl font-extrabold text-white/10">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <h3 className="mt-6 text-2xl font-bold text-white">{p.title}</h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-slate-300">{p.body}</p>
                    <ul className="mt-auto flex flex-wrap gap-2 pt-6">
                      {p.chips.map((c) => (
                        <li key={c} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200">
                          {c}
                        </li>
                      ))}
                    </ul>
                  </article>
                </TiltCard>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Next steps */}
      <section className="lq-section-sm bg-white">
        <div className="lq-container grid gap-5 md:grid-cols-2">
          {[
            { href: "/partners", eyebrow: "Our ecosystem", title: `Meet our ${PARTNER_LOGOS.length} technology partners` },
            { href: "/industries", eyebrow: "Who we help", title: "See how we work across industries" },
          ].map((c) => (
            <Reveal key={c.href}>
              <Link
                href={c.href}
                className="group flex items-center justify-between gap-6 rounded-[28px] border border-slate-200 bg-slate-50 p-7 transition-colors hover:border-brand-300 hover:bg-brand-50/60 md:p-8"
              >
                <span>
                  <span className="block text-sm font-semibold text-brand-700">{c.eyebrow}</span>
                  <span className="mt-1 block font-heading text-xl font-bold text-ink md:text-2xl">{c.title}</span>
                </span>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform duration-300 group-hover:rotate-45">
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
