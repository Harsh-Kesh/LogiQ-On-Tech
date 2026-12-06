import type { Metadata } from "next";
import { Suspense } from "react";
import PageHero from "@/components/site/PageHero";
import RequestView from "@/components/forms/RequestView";

export const metadata: Metadata = {
  title: "Request a Demo or Quote",
  description: "Book a live demo or get a scoped quote for LogiQ-On Tech's barcode, RFID, wireless and retail technology.",
};

export default function RequestPage() {
  return (
    <>
      <PageHero
        eyebrow="Get started"
        title="See it live, or"
        highlight="get it priced."
        lede="One form, two outcomes: book a working demo on your own stock, or get a scoped quote for the hardware and roll-out you need."
        crumbs={[{ label: "Request a demo or quote" }]}
      />

      <section className="lq-section bg-slate-50">
        <div className="lq-container">
          <Suspense fallback={null}>
            <RequestView />
          </Suspense>
        </div>
      </section>
    </>
  );
}
