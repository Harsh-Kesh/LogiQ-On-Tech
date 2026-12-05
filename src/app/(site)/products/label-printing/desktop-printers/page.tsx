export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Factory, Printer, Receipt, Sticker, Truck } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Reveal } from "@/components/site/motion";
import { OrderOnline, RangeGrid, type RangeItem } from "@/components/products/CategorySections";
import DesktopPrintersClient from "@/components/products/DesktopPrintersClient";
import { getPublishedProducts } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "Desktop & Industrial Label Printers",
  description:
    "Compact desktop label printers from Bixolon, Honeywell and Zebra in direct thermal and thermal transfer, plus industrial, rugged mobile, speciality and point-of-sale printers, supplied and installed by Logiqon.",
  openGraph: {
    title: "Desktop & Industrial Label Printers — Logiqon",
    description:
      "Compare desktop barcode and label printers from leading manufacturers, with direct thermal and thermal transfer options for Australian businesses.",
    url: "https://logiqon.com.au/products/label-printing/desktop-printers",
    type: "website",
  },
};

const RANGE: RangeItem[] = [
  {
    icon: Printer,
    title: "Desktop printers",
    text: "Compact, affordable printers in direct thermal and thermal transfer that produce crisp 1D and 2D barcodes.",
    image: "/images/products/desktop-printers/zebra-zd421.jpg",
    wide: true,
    href: "#desktop-printers",
    cta: "Compare desktop models",
  },
  {
    icon: Factory,
    title: "Industrial printers",
    text: "Heavy-duty, programmable printers built for speed, with modular options as your volumes grow.",
  },
  {
    icon: Truck,
    title: "Rugged mobile printers",
    text: "Drop, dust and water-resistant printers for medical, field service, transport and retail.",
  },
  {
    icon: Sticker,
    title: "Speciality printers",
    text: "Android-based printers for speciality labelling applications.",
  },
  {
    icon: Receipt,
    title: "Point of sale",
    text: "Receipt printers and accessories for the counter and checkout.",
  },
];

export default async function DesktopPrintersPage() {
  const products = await getPublishedProducts("label-printing");

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="Label printers,"
        highlight="supplied and installed"
        lede="We supply and install label printers for warehousing, retail, supply chain and logistics, plus speciality and point-of-sale receipt printers."
        image="/scraped/images/Products/Label_Printing/label-printers.jpg"
        imageAlt="Courier holding a mobile label printer, beside an industrial label printer"
        crumbs={[{ label: "Products", href: "/products" }, { label: "Label Printing" }]}
      >
        <a href="#desktop-printers" className="lq-btn lq-btn-primary">
          Compare desktop printers <ArrowDown aria-hidden="true" />
        </a>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <RangeGrid
        title="A printer for"
        highlight="every label"
        lede="Shipping labels at the desk, compliance labels on the line, receipts at the counter: one supplier for all of it."
        items={RANGE}
      />

      <section id="desktop-printers" className="lq-section scroll-mt-20 bg-slate-50">
        <div className="lq-container">
          <SectionHeading
            eyebrow="Desktop printers"
            title="Compare desktop"
            highlight="printer models"
            lede="Direct thermal and thermal transfer models from Bixolon, Honeywell and Zebra. Filter the range, open the full specs, or ask for pricing."
            action={
              <Link href="/request?type=quote&category=desktop-printers" className="lq-btn lq-btn-outline lq-btn-sm">
                Request fleet pricing <ArrowUpRight className="lq-arrow" />
              </Link>
            }
          />
          <Reveal className="mt-10">
            <DesktopPrintersClient />
          </Reveal>
        </div>
      </section>

      <OrderOnline category="label printers" products={products} className="bg-white" />
    </>
  );
}
