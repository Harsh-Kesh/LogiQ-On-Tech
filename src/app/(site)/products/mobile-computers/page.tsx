export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, Forklift, Hand, PackageCheck, Plug, Smartphone, Tablet } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { OrderOnline, RangeGrid, type RangeItem } from "@/components/products/CategorySections";
import { getPublishedProducts } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "Rugged Mobile Computers",
  description:
    "Rugged handheld, vehicle-mount, wearable and tablet computers, stocktake kits and accessories, configured and supported by LogiQ-On Tech for warehouse, transport and field operations.",
};

const RANGE: RangeItem[] = [
  {
    icon: Smartphone,
    title: "Handheld",
    text: "Multiple scanning modes and 5G connectivity, built to take drops and temperature extremes in their stride.",
  },
  {
    icon: Forklift,
    title: "Vehicle mount",
    text: "Ultra-rugged vehicle-mount computers, available on Android or Windows.",
  },
  {
    icon: Hand,
    title: "Wearable",
    text: "Hands-free edge computing that keeps workers moving and both hands on the job.",
  },
  {
    icon: Tablet,
    title: "Tablets",
    text: "Rugged tablets for distribution centres, retail, warehousing, transport, oil and gas, manufacturing, healthcare and field work.",
  },
  {
    icon: PackageCheck,
    title: "Stocktake Ready Kit",
    text: "Out-of-the-box 1D, 2D and RFID scanning with Easy Pack software that integrates with your existing systems.",
  },
  {
    icon: Plug,
    title: "Accessories",
    text: "Vehicle brackets, charging cradles, holsters and more to complete every deployment.",
  },
];

export default async function MobileComputersPage() {
  const products = await getPublishedProducts("mobile-computers");

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="Rugged mobile computers"
        highlight="built for the floor"
        lede="We consult on rugged mobility, then supply the right devices, configurations, accessories and vehicle mounts, or build a bespoke solution around the way you work."
        image="/images/photos/mobile-computer.jpg"
        imageAlt="Warehouse worker scanning a pallet with a handheld scanner and tablet"
        crumbs={[{ label: "Products", href: "/products" }, { label: "Mobile Computers" }]}
      >
        <a href="#range" className="lq-btn lq-btn-primary">
          Shop mobile computers <ArrowDown aria-hidden="true" />
        </a>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <RangeGrid
        title="Devices for"
        highlight="every shift"
        lede="Handhelds, vehicle mounts, wearables and tablets, plus the kits and accessories that make them work on day one."
        items={RANGE}
      />

      <OrderOnline category="mobile computers" products={products} />
    </>
  );
}
