"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import type { Industry } from "@/lib/data/site";
import { Parallax, Reveal, TiltCard } from "@/components/site/motion";

/**
 * Sticky scroll-spy list (desktop) beside one panel per industry. Panel ids match the
 * industry keys so links like /industries#retail land on the right section.
 */
export default function IndustryExplorer({ industries }: { industries: Industry[] }) {
  const [active, setActive] = useState(industries[0]?.key);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    industries.forEach((i) => {
      const el = document.getElementById(i.key);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [industries]);

  return (
    <>
      {/* Mobile / tablet: jump chips */}
      <nav aria-label="Industries" className="sticky top-[var(--lq-header-h)] z-40 transition-[top] duration-300 [.lq:has(>header.-translate-y-full)_&]:top-0 border-b border-slate-200 bg-white/90 backdrop-blur lg:hidden">
        <ul className="lq-noscroll lq-container flex gap-2 overflow-x-auto py-3">
          {industries.map((i) => (
            <li key={i.key} className="shrink-0">
              <a
                href={`#${i.key}`}
                aria-current={active === i.key ? "true" : undefined}
                className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold transition-colors ${
                  active === i.key ? "bg-ink text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {i.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="lq-container lq-section grid gap-12 lg:grid-cols-[280px_1fr] xl:gap-20">
        {/* Desktop: sticky scroll-spy */}
        <nav aria-label="Industries" className="hidden lg:block">
          <ol className="sticky top-[calc(var(--lq-header-h)+32px)] space-y-1">
            {industries.map((i, n) => {
              const on = active === i.key;
              return (
                <li key={i.key}>
                  <a
                    href={`#${i.key}`}
                    aria-current={on ? "true" : undefined}
                    className={`group flex items-center gap-4 rounded-2xl px-4 py-3 transition-colors ${
                      on ? "bg-ink text-white" : "text-slate-600 hover:bg-slate-100 hover:text-ink"
                    }`}
                  >
                    <span className={`font-heading text-xs font-bold tabular-nums ${on ? "text-signal-300" : "text-slate-400"}`}>
                      {String(n + 1).padStart(2, "0")}
                    </span>
                    <span className="font-heading text-[15px] font-semibold leading-snug">{i.title}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="space-y-20 md:space-y-28">
          {industries.map((ind, n) => (
            <section
              key={ind.key}
              id={ind.key}
              aria-labelledby={`${ind.key}-title`}
              className="scroll-mt-[calc(var(--lq-header-h)+24px)]"
            >
              <Reveal>
                <TiltCard max={5} className="rounded-[28px]">
                  <div className="relative aspect-[16/9] overflow-hidden rounded-[28px] bg-ink">
                    <Parallax distance={30} className="absolute -inset-y-10 inset-x-0">
                      <Image
                        src={getAssetPath(ind.image)}
                        alt=""
                        fill
                        sizes="(min-width:1024px) 60vw, 100vw"
                        className="object-cover"
                      />
                    </Parallax>
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-6 md:p-8">
                      <p className="max-w-md font-heading text-xl font-bold leading-snug text-white md:text-2xl">{ind.tagline}</p>
                      <span
                        aria-hidden="true"
                        className="font-heading text-6xl font-extrabold leading-none text-white/15 md:text-8xl"
                      >
                        {String(n + 1).padStart(2, "0")}
                      </span>
                    </div>
                  </div>
                </TiltCard>
              </Reveal>

              <div className="mt-8 grid gap-8 md:grid-cols-[1.3fr_1fr] md:gap-12">
                <Reveal>
                  <h2 id={`${ind.key}-title`} className="lq-h3 text-[28px] md:text-[32px]">
                    {ind.title}
                  </h2>
                  <p className="mt-4 text-[17px] leading-relaxed text-slate-600">{ind.description}</p>
                  <div className="mt-6 flex flex-wrap gap-2">
                    {ind.products.map((p) => (
                      <Link key={p.href + p.label} href={p.href} className="lq-btn lq-btn-outline lq-btn-sm">
                        {p.label} <ArrowUpRight />
                      </Link>
                    ))}
                  </div>
                </Reveal>
                <Reveal delay={0.1}>
                  <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6">
                    <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-slate-500">Where we help</h3>
                    <ul className="mt-4 space-y-3">
                      {ind.uses.map((u) => (
                        <li key={u} className="flex items-start gap-3 text-[15px] font-medium text-ink">
                          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          {u}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
