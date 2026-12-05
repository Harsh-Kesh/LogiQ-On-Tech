export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, MonitorPlay, Presentation, Projector, ScreenShare, Wrench } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { OrderOnline, RangeGrid, type RangeItem } from "@/components/products/CategorySections";
import { getPublishedProducts } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "Digital Display Solutions",
  description:
    "Interactive flat panels, wireless collaboration, digital signage and projectors for corporate, education and retail, with consulting and installation from Logiqon.",
};

const RANGE: RangeItem[] = [
  {
    icon: Presentation,
    title: "Interactive displays",
    text: "Interactive 4K flat panels up to 86\", with germ-resistant and eye-care screens for education.",
  },
  {
    icon: ScreenShare,
    title: "Wireless collaboration",
    text: "Plug-and-play presenting for up to 32 people with no software or drivers. Connect over USB, USB-C or HDMI in Full HD, with split-screen.",
    image: "/images/products/digital-signage/benq-wdc10.jpg",
    wide: true,
  },
  {
    icon: MonitorPlay,
    title: "Digital signage",
    text: "Ultra-slim bezels, 4K and colour calibration, with mounting, daisy-chaining and mobile carts.",
  },
  {
    icon: Projector,
    title: "Projectors",
    text: "Smart projectors with wireless casting, cloud file access and built-in apps.",
  },
  {
    icon: Wrench,
    title: "Installation services",
    text: "Consulting, management and installation for offices, warehouses, retail, medical, education and food service.",
  },
];

export default async function DigitalSignagePage() {
  // ponytail: assumes a store category with this slug; until one exists the empty state shows.
  const products = await getPublishedProducts("digital-signage");

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="Digital displays that"
        highlight="work as hard as you"
        lede="Interactive flat panels for corporate and education, wireless collaboration, digital signage and projectors, with consulting and installation from our team."
        image="/images/stitch/ad72f7bcdad0.png"
        imageAlt="Store assistant showing a customer products on a large interactive display"
        crumbs={[{ label: "Products", href: "/products" }, { label: "Digital Display Solutions" }]}
      >
        <a href="#range" className="lq-btn lq-btn-primary">
          Shop displays <ArrowDown aria-hidden="true" />
        </a>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <RangeGrid
        title="Screens for every"
        highlight="room and storefront"
        lede="From classrooms and meeting rooms to shopfronts and warehouses, we design, mount and install the whole setup."
        items={RANGE}
      />

      <OrderOnline category="displays" products={products} />
    </>
  );
}
