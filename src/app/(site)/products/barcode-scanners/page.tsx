export const dynamic = 'force-dynamic';

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowRight, Scan, ScanBarcode, ScanLine, ShieldCheck, Watch } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { OrderOnline, RangeGrid, type RangeItem } from "@/components/products/CategorySections";
import { getPublishedProducts } from "@/lib/store-catalog";

export const metadata: Metadata = {
  title: "Barcode Scanners",
  description:
    "General purpose, rugged, portable, wearable and fixed-mount barcode scanners that read 1D barcodes and 2D/QR codes, supplied and supported by LogiQ-On Tech across Australia.",
};

const RANGE: RangeItem[] = [
  {
    icon: ScanBarcode,
    title: "General purpose",
    text: "Everyday scanners for retail, wholesale and inventory work that read 1D and 2D codes. Many models come with extended replacement warranties.",
    image: "/images/products/barcode-scanners/zebra-ds2200.jpg",
    wide: true,
  },
  {
    icon: ShieldCheck,
    title: "Rugged",
    text: "Built for warehouses and manufacturing, with models that read barcodes from 10m+ away, even in extreme temperatures.",
  },
  {
    icon: ScanLine,
    title: "Portable",
    text: "Scan on the floor or on the move, as a companion to your wired scanners or as a standalone device.",
  },
  {
    icon: Watch,
    title: "Wearable",
    text: "Ring and wrist-mounted scanners that connect over Bluetooth or Wi-Fi and keep both hands free.",
  },
  {
    icon: Scan,
    title: "Fixed mount",
    text: "Compact scanners for checkpoint scanning that take up minimal space.",
  },
];

export default async function BarcodeScannersPage() {
  const products = await getPublishedProducts("barcode-scanners");

  return (
    <>
      <PageHero
        eyebrow="Products"
        title="Barcode scanners for"
        highlight="every workflow"
        lede="From handhelds to wearables, we supply scanners that read 1D barcodes and 2D/QR codes for retail, wholesale, hospitality, transport, manufacturing, education and government, backed by aftersales support."
        image="/images/pexels/products-barcode-scan.jpg"
        imageAlt="Shop worker scanning a QR code on a product with a handheld scanner"
        crumbs={[{ label: "Products", href: "/products" }, { label: "Barcode Scanners" }]}
      >
        <a href="#range" className="lq-btn lq-btn-primary">
          Shop scanners <ArrowDown aria-hidden="true" />
        </a>
        <Link href="/contact" className="lq-btn lq-btn-ghost">
          Talk to an expert <ArrowRight className="lq-arrow" />
        </Link>
      </PageHero>

      <RangeGrid
        title="A scanner for"
        highlight="every environment"
        lede="Shop floor, warehouse or loading dock: choose the form factor that suits how your team works."
        items={RANGE}
      />

      <OrderOnline category="barcode scanners" products={products} />
    </>
  );
}
