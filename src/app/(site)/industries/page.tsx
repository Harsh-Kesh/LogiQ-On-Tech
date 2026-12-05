import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { INDUSTRIES } from "@/lib/data/site";
import IndustryExplorer from "./IndustryExplorer";

export const metadata: Metadata = {
  title: "Industries",
  description:
    "Barcode, RFID, wireless and mobile technology for warehousing, logistics, retail, manufacturing, healthcare, field service and education across Australia and New Zealand.",
};

export default function IndustriesPage() {
  return (
    <>
      <PageHero
        eyebrow="Industries"
        title="Built for the way"
        highlight="your industry works."
        lede="Every operation moves differently. We match the right scanners, mobile computers, RFID, printers, displays and wireless networks to the way your people and stock actually move."
        crumbs={[{ label: "Industries" }]}
      >
        <a href={`#${INDUSTRIES[0].key}`} className="lq-btn lq-btn-primary">
          Explore industries <ArrowRight className="lq-arrow" />
        </a>
        <Link href="/products" className="lq-btn lq-btn-ghost">
          Browse products
        </Link>
      </PageHero>

      <IndustryExplorer industries={INDUSTRIES} />
    </>
  );
}
