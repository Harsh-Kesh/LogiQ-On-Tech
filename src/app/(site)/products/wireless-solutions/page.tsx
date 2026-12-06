export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList, MapPinned, Radar, Router, Waypoints } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Stagger, StaggerItem } from "@/components/site/motion";
import { OrderOnline, RangeGrid, type RangeItem } from "@/components/products/CategorySections";
import { getPublishedProducts } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "Wireless Solutions",
  description:
    "Wireless site surveys plus Wi-Fi access points, antennas and PoE switching from Cambium Networks, RUCKUS and Extreme Networks, designed by LogiQ-On Tech for warehousing, logistics and supply chain.",
};

const RANGE: RangeItem[] = [
  {
    icon: Radar,
    title: "Wireless site surveys",
    text: "Predictive modelling and real-world measurements to design reliable indoor and outdoor coverage, delivered with a clear report and next steps.",
    image: "/images/products/wireless/site-survey.png",
  },
  {
    icon: Router,
    title: "Wireless hardware",
    text: "Wi-Fi access points and antennas with gigabit-plus bandwidth, and PoE switches from Cambium Networks, RUCKUS (CommScope) and Extreme Networks, from entry-level up to 100+ port stackable enterprise switches.",
    image: "/images/products/wireless/wireless-hardware.jpg",
  },
];

const STEPS = [
  {
    icon: Waypoints,
    title: "Predictive modelling",
    text: "We model your site before anything is installed to predict coverage and plan access point placement.",
  },
  {
    icon: MapPinned,
    title: "On-site measurement",
    text: "Real-world measurements confirm how signal behaves across your building, indoors and out.",
  },
  {
    icon: ClipboardList,
    title: "Report and next steps",
    text: "You receive a survey report with the recommended design and clear next steps for your network.",
  },
];

export default async function WirelessSolutionsPage() {
  // ponytail: assumes a store category with this slug; until one exists the empty state shows.
  const products = await getPublishedProducts("wireless-solutions");

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="Wireless networks"
        highlight="you can count on"
        lede="Wireless data and tracking for warehousing, logistics and supply chain, designed from a proper site survey and built on enterprise-grade hardware."
        image="/images/products/wireless/site-survey-services.jpg"
        imageAlt="Wi-Fi coverage heatmap of a building floor plan from a wireless site survey"
        crumbs={[{ label: "Products", href: "/products" }, { label: "Wireless Solutions" }]}
      >
        <Link href="/request-quote" className="lq-btn lq-btn-primary">
          Book a site survey <ArrowRight className="lq-arrow" />
        </Link>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <RangeGrid
        title="Survey first,"
        highlight="then build it right"
        lede="Every network starts with understanding your site. Then we supply the hardware to match."
        items={RANGE}
      />

      <section className="lq-dark lq-section relative overflow-hidden">
        <div aria-hidden="true" className="lq-grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div aria-hidden="true" className="lq-glow -right-24 top-0 h-80 w-80 bg-brand-600/40" />
        <div className="lq-container relative">
          <SectionHeading
            eyebrow="Wireless site surveys"
            title="How a survey"
            highlight="works"
            lede="Three steps from floor plan to a network design you can act on."
          />
          <Stagger className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <StaggerItem key={title} className="h-full">
                <div className="lq-glass group h-full rounded-3xl p-7 transition-[transform,background-color] duration-300 hover:-translate-y-1 hover:bg-white/10">
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-signal-400/10 text-signal-300 ring-1 ring-signal-400/30">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="font-heading text-4xl font-extrabold text-white/15 transition-colors group-hover:text-signal-300/60" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-6 text-xl font-bold text-white">
                    <span className="sr-only">Step {i + 1}: </span>
                    {title}
                  </h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-300">{text}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      <OrderOnline category="wireless hardware" products={products} />
    </>
  );
}
