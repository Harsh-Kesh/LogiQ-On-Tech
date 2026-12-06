"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ArrowUp, Mail, MapPin, Phone } from "lucide-react";
import { FOOTER_COLUMNS, NAV_LINKS } from "@/lib/nav";
import { COMPANY } from "@/lib/data/site";
import Logo from "@/components/site/Logo";
import { Magnetic, Reveal } from "@/components/site/motion";
import SocialLinks from "./SocialLinks";

// Pages that are themselves a contact form don't need the "talk to us" banner.
const NO_CTA = ["/contact", "/request", "/request-demo", "/request-quote", "/products/shop/checkout"];

const COMPANY_LINKS = NAV_LINKS.filter((l) => l.key !== "home" && l.key !== "shop");

export default function Footer() {
  const pathname = usePathname() || "/";
  const showCta = !NO_CTA.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <footer className="lq-dark relative overflow-hidden">
      <div aria-hidden="true" className="lq-grid-bg absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <div aria-hidden="true" className="lq-glow -left-40 top-20 h-96 w-96 bg-brand-600/50" />
      <div aria-hidden="true" className="lq-glow -right-32 top-[30%] h-80 w-80 bg-signal-500/30" />

      {showCta && (
        <div className="lq-container relative pt-16 md:pt-24">
          <Reveal>
            <div className="relative overflow-hidden rounded-[32px] p-[1px] [background:linear-gradient(120deg,rgba(148,60,237,.8),rgba(51,231,245,.6),rgba(255,255,255,.08))]">
              <div className="relative overflow-hidden rounded-[31px] bg-ink-800 px-6 py-12 sm:px-12 md:py-16">
                <div aria-hidden="true" className="lq-floor opacity-50" />
                <div className="relative grid items-center gap-10 lg:grid-cols-[1.4fr_1fr]">
                  <div>
                    <p className="lq-eyebrow">Free discovery session</p>
                    <h2 className="lq-h2 mt-4 max-w-2xl">
                      Can your business afford to be <span className="lq-gradient-text">left behind?</span>
                    </h2>
                    <p className="lq-lead mt-5 max-w-xl">
                      Tell us how your floor runs today. We&apos;ll map the gaps and show you the hardware, software and
                      wireless that close them — no obligation.
                    </p>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
                    <Magnetic>
                      <Link href="/contact" className="lq-btn lq-btn-primary h-14 px-8 text-base">
                        Book a discovery session <ArrowRight className="lq-arrow" />
                      </Link>
                    </Magnetic>
                    <a href={COMPANY.phoneHref} className="lq-btn lq-btn-ghost h-14 px-8 text-base">
                      <Phone /> {COMPANY.phone}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      )}

      <div className="lq-container relative pb-8 pt-16 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.5fr_repeat(4,1fr)] lg:gap-8">
          <div className="max-w-sm">
            <Link href="/" className="group inline-block" aria-label="Logiqon home">
              <Logo tone="light" />
            </Link>
            <p className="mt-5 text-[15px] leading-relaxed text-slate-300">
              Bespoke supply chain, warehouse and retail technology — sourced, installed and supported across Australia
              since {COMPANY.since}.
            </p>
            <SocialLinks tone="light" className="mt-6" />
          </div>

          {[{ heading: "Company", links: COMPANY_LINKS }, ...FOOTER_COLUMNS].map((col) => (
            <nav key={col.heading} aria-label={col.heading}>
              <h3 className="font-heading text-sm font-bold uppercase tracking-[0.14em] text-white">{col.heading}</h3>
              <ul className="mt-5 space-y-3">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[15px] text-slate-300 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-14 grid gap-4 border-t border-white/10 pt-10 md:grid-cols-3">
          {COMPANY.locations.map((loc) => (
            <a
              key={loc.key}
              href={loc.mapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex gap-4 rounded-2xl p-3 -m-3 transition-colors hover:bg-white/5"
            >
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-signal-400" />
              <span className="text-[15px] leading-relaxed text-slate-300">
                <span className="block font-heading font-bold text-white">
                  {loc.label} <span className="font-medium text-slate-400">· {loc.role}</span>
                </span>
                {loc.address.join(", ")}
              </span>
            </a>
          ))}
          <div className="space-y-2 text-[15px]">
            <a href={COMPANY.phoneHref} className="flex items-center gap-3 text-slate-300 hover:text-white">
              <Phone className="h-5 w-5 text-signal-400" /> {COMPANY.phone} · {COMPANY.altPhone}
            </a>
            <a href={`mailto:${COMPANY.email}`} className="flex items-center gap-3 text-slate-300 hover:text-white">
              <Mail className="h-5 w-5 text-signal-400" /> {COMPANY.email}
            </a>
          </div>
        </div>
      </div>

      {/* Oversized wordmark */}
      <div aria-hidden="true" className="relative select-none">
        <p className="lq-container bg-[image:var(--lq-grad)] bg-clip-text pb-[0.12em] pt-6 text-center font-heading text-[clamp(4rem,17vw,15rem)] font-extrabold leading-[1.05] tracking-[-0.05em] text-transparent">
          logiqon
        </p>
      </div>

      <div className="relative border-t border-white/10">
        <div className="lq-container flex flex-col items-start justify-between gap-4 py-6 text-sm text-slate-400 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {COMPANY.name}. All rights reserved. Prices in AUD · Australia-wide service.
          </p>
          <div className="flex flex-wrap items-center gap-x-6">
            {/* Customers check out as guests; this is the owner's way into the console. */}
            <Link href="/auth/login" className="inline-flex min-h-[44px] items-center font-semibold text-slate-300 hover:text-white">
              Staff sign-in
            </Link>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-slate-300 hover:text-white"
          >
            Back to top <ArrowUp className="h-4 w-4" />
          </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
