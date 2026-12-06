import type { Metadata } from "next";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import ContactForm from "@/components/forms/ContactForm";
import { Reveal, Stagger, StaggerItem } from "@/components/site/motion";
import { COMPANY } from "@/lib/data/site";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Talk to LogiQ-On Tech about barcode, RFID, wireless, mobile and retail technology. Offices in Melbourne and Adelaide. Call 1300 717 433.",
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact Us"
        title="Let's talk about"
        highlight="your operation."
        lede="Ask a question, book a site survey or start scoping a discovery session. A real person picks this up, not a queue."
        image="/images/pexels/contact-support-team.jpg"
        imageAlt="LogiQ-On Tech support team at work"
        crumbs={[{ label: "Contact Us" }]}
      />

      <section className="lq-section bg-slate-50">
        <div className="lq-container grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div>
            <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <StaggerItem>
                <a
                  href={COMPANY.phoneHref}
                  className="group flex h-full flex-col rounded-[28px] bg-ink p-6 text-white transition-transform duration-300 hover:-translate-y-1"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-signal-500">
                    <Phone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-5 text-sm text-slate-300">Call us</span>
                  <span className="whitespace-nowrap font-heading text-2xl font-bold">{COMPANY.phone}</span>
                  <span className="mt-1 text-sm text-slate-300">or {COMPANY.altPhone}</span>
                </a>
              </StaggerItem>
              <StaggerItem>
                <a
                  href={`mailto:${COMPANY.email}`}
                  className="group flex h-full flex-col rounded-[28px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-brand-300"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                    <Mail className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-5 text-sm text-slate-500">Email us</span>
                  <span className="break-words font-heading text-xl font-bold text-ink">{COMPANY.email}</span>
                  <span className="mt-1 text-sm text-slate-500">We reply within one business day.</span>
                </a>
              </StaggerItem>
            </Stagger>

            <Reveal className="mt-10">
              <h2 className="lq-h3">Visit us</h2>
            </Reveal>
            <Stagger className="mt-5 space-y-4">
              {COMPANY.locations.map((l) => (
                <StaggerItem key={l.key}>
                  <a
                    href={l.mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-5 rounded-[28px] border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(129,16,255,0.45)]"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-ink transition-colors group-hover:bg-ink group-hover:text-white">
                      <MapPin className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="flex-1">
                      <span className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-heading text-xl font-bold text-ink">{l.label}</span>
                        <span className="text-sm font-semibold text-brand-700">{l.role}</span>
                      </span>
                      {l.address.map((a) => (
                        <span key={a} className="block text-[15px] text-slate-600">
                          {a}
                        </span>
                      ))}
                      <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                        Get directions <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">(opens Google Maps in a new tab)</span>
                      </span>
                    </span>
                  </a>
                </StaggerItem>
              ))}
            </Stagger>
          </div>

          <Reveal delay={0.1} className="lg:sticky lg:top-[calc(var(--lq-header-h)+24px)] lg:self-start">
            <ContactForm />
          </Reveal>
        </div>
      </section>
    </>
  );
}
