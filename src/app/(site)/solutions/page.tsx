import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MonitorSmartphone, Smartphone, TerminalSquare } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { SectionHeading } from "@/components/site/ui";
import { Stagger, StaggerItem, TiltCard } from "@/components/site/motion";
import { getAssetPath } from "@/lib/nav";
import SolutionsExplorer from "./SolutionsExplorer";

export const metadata: Metadata = {
  title: "Solutions",
  description:
    "LogiQ-On Tech solutions: Zebra Intelligent Cabinets, stocktaking software, SOLUM electronic shelf labels, BLE and RTLS asset tracking, and gStore retail RFID, plus MDM and terminal emulation deployment.",
};

const SERVICES = [
  {
    icon: Smartphone,
    title: "Mobile Device Management (MDM)",
    desc: "We enrol, configure, secure and update your fleet from one console, so devices arrive ready to work and stay that way.",
    logos: [
      { file: "soti-a.png", name: "SOTI" },
      { file: "42gears-1.png", name: "42Gears" },
      { file: "inanti-a1.png", name: "Ivanti" },
    ],
  },
  {
    icon: TerminalSquare,
    title: "Terminal Emulation (TE) & screen modernisation",
    desc: "Keep the host systems that already work and give your team a modern screen. We deploy terminal emulation and turn green-screen apps into clean, touch-friendly interfaces.",
    logos: [{ file: "inanti-a1.png", name: "Ivanti" }],
  },
];

export default function SolutionsPage() {
  return (
    <>
      <PageHero
        eyebrow="Solutions"
        title="Technology that fits"
        highlight="the way you work."
        lede="Hardware, software and services from LogiQ-On Tech, chosen for your operation and deployed by our own team: from smart device cabinets to item-level RFID in store."
        crumbs={[{ label: "Solutions" }]}
      >
        <a href="#explore" className="lq-btn lq-btn-primary">
          Explore solutions <ArrowRight className="lq-arrow" aria-hidden="true" />
        </a>
        <Link href="/request?type=demo" className="lq-btn lq-btn-ghost">
          Request a demo
        </Link>
      </PageHero>

      <section id="explore" className="lq-section scroll-mt-16 bg-slate-50">
        <div className="lq-container">
          <SectionHeading
            eyebrow="Five solution areas"
            title="Pick a starting point."
            lede="Each area works on its own or alongside the rest. Tell us the problem and we'll recommend the mix that fits."
            className="mb-10 md:mb-14"
          />
          <SolutionsExplorer />
        </div>
      </section>

      <section className="lq-dark lq-section relative overflow-hidden">
        <div aria-hidden="true" className="lq-grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" />
        <div aria-hidden="true" className="lq-glow -right-24 top-0 h-80 w-80 bg-brand-600/50" />
        <div className="lq-container relative grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <SectionHeading
            eyebrow="Deployment services"
            title="Devices that arrive ready,"
            highlight="and stay that way."
            lede="Hardware is only half the job. LogiQ-On Tech deploys Mobile Device Management and Terminal Emulation so your fleet is secure, consistent and easy to use from day one."
          />
          <Stagger className="grid gap-5 sm:grid-cols-2">
            {SERVICES.map((s) => (
              <StaggerItem key={s.title}>
                <TiltCard className="h-full rounded-3xl" max={6}>
                  <div className="lq-glass flex h-full flex-col rounded-3xl p-6">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-signal-500 text-white">
                      <s.icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 text-xl font-bold text-white">{s.title}</h3>
                    <p className="mt-3 text-[15px] leading-relaxed text-slate-300">{s.desc}</p>
                    <div className="mt-auto flex flex-wrap gap-2 pt-6">
                      {s.logos.map((l) => (
                        <span key={l.file} className="grid h-11 place-items-center rounded-xl bg-white px-3">
                          <Image
                            src={getAssetPath(`/images/partners/${l.file}`)}
                            alt={l.name}
                            width={90}
                            height={30}
                            className="h-auto max-h-6 w-auto object-contain"
                          />
                        </span>
                      ))}
                    </div>
                  </div>
                </TiltCard>
              </StaggerItem>
            ))}
            <StaggerItem className="sm:col-span-2">
              <Link
                href="/partners"
                className="group flex min-h-[56px] items-center justify-between gap-4 rounded-2xl border border-white/15 px-5 py-3 text-white transition-colors hover:border-white/40 hover:bg-white/5"
              >
                <span className="flex items-center gap-3 text-[15px] font-semibold">
                  <MonitorSmartphone className="h-5 w-5 text-signal-300" aria-hidden="true" />
                  See every brand we work with
                </span>
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </StaggerItem>
          </Stagger>
        </div>
      </section>
    </>
  );
}
