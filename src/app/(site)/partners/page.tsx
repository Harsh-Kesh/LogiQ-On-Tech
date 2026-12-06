import type { Metadata } from "next";
import Image from "next/image";
import { Code2, Cpu, Puzzle } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Reveal, Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { PARTNER_LOGOS } from "@/lib/data/partners";
import { getAssetPath } from "@/lib/nav";
import PartnerDirectory from "./PartnerDirectory";

export const metadata: Metadata = {
  title: "Partners",
  description:
    "LogiQ-On Tech works with leading hardware makers, solution specialists and software developers, including Zebra, Honeywell, GreyOrange, Impinj, SOLUM and SOTI, so clients get one accountable partner.",
};

const logo = (name: string) => PARTNER_LOGOS.find((p) => p.name === name);

const KINDS = [
  {
    icon: Cpu,
    title: "Hardware makers",
    desc: "Rugged mobile computers, scanners, printers, readers, displays and networking from the brands supply chains rely on.",
    names: ["Zebra Technologies", "Honeywell", "Getac"],
  },
  {
    icon: Puzzle,
    title: "Solution specialists",
    desc: "Retail RFID, electronic shelf labels, RAIN RFID and location services from specialists in each field.",
    names: ["GreyOrange", "SOLUM ESL", "Impinj"],
  },
  {
    icon: Code2,
    title: "Software developers",
    desc: "Device management, terminal emulation, label design and warehouse software that make the hardware useful.",
    names: ["SOTI", "BarTender", "CartonCloud"],
  },
];

export default function PartnersPage() {
  return (
    <>
      <PageHero
        eyebrow="Partners"
        title="Leading brands,"
        highlight="one accountable partner."
        lede="LogiQ-On Tech works with leading hardware makers, solution specialists and software developers, so you get the right technology for the job and one team that answers for all of it."
        image="/images/pexels/partners-server-hardware.jpg"
        imageAlt="Network and server hardware in a data centre rack"
        crumbs={[{ label: "Partners" }]}
      />

      <section className="lq-section bg-white">
        <div className="lq-container">
          <SectionHeading
            eyebrow="How we partner"
            title="We pick the fit, then stand behind it."
            lede="We scope it, supply it, set it up and support it. If something isn't working, you call us, not five different vendors."
          />
          <Stagger className="mt-10 grid gap-5 md:mt-14 md:grid-cols-3">
            {KINDS.map((k) => (
              <StaggerItem key={k.title}>
                <TiltCard className="h-full rounded-3xl" max={6}>
                  <div className="lq-card flex h-full flex-col p-6 sm:p-7">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white">
                      <k.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 text-xl font-bold text-ink">{k.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{k.desc}</p>
                    <ul className="mt-auto flex flex-wrap gap-2 pt-6" aria-label={`Examples of ${k.title.toLowerCase()}`}>
                      {k.names.map((n) => {
                        const p = logo(n);
                        return p ? (
                          <li key={n} className="grid h-12 place-items-center rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200">
                            <Image
                              src={getAssetPath(`/images/partners/${p.file}`)}
                              alt={p.name}
                              width={100}
                              height={32}
                              className="h-auto max-h-7 w-auto max-w-[96px] object-contain"
                            />
                          </li>
                        ) : null;
                      })}
                    </ul>
                  </div>
                </TiltCard>
              </StaggerItem>
            ))}
          </Stagger>
          <Reveal>
            <p className="mt-8 max-w-3xl text-[15px] leading-relaxed text-slate-600">
              We also work with <strong className="text-ink">GS1 Australia</strong>, the not-for-profit standards body behind the
              barcodes used across Australian industries. It sets the standards; it doesn&apos;t sell hardware.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="lq-section bg-slate-50" aria-labelledby="directory-title">
        <div className="lq-container">
          <div className="mb-8 max-w-3xl md:mb-10">
            <Reveal y={10}>
              <p className="lq-eyebrow">Partner directory</p>
            </Reveal>
            <Reveal delay={0.05}>
              <h2 id="directory-title" className="lq-h2 mt-4 text-ink">
                Browse all {PARTNER_LOGOS.length} partners
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="lq-lead mt-5">Filter by category or search by name to see who we work with and what they do best.</p>
            </Reveal>
          </div>
          <PartnerDirectory />
        </div>
      </section>
    </>
  );
}
