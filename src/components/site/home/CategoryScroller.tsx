"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getAssetPath } from "@/lib/nav";
import type { ProductCategory } from "@/lib/data/site";
import { SplitWords, TiltCard } from "../motion";

/**
 * Desktop: the section pins and vertical scroll drives the card rail sideways (GSAP ScrollTrigger).
 * Mobile / reduced motion: a plain swipeable scroll-snap row.
 */
export default function CategoryScroller({ categories }: { categories: ProductCategory[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const rail = railRef.current!;
      const distance = () => rail.scrollWidth - rail.clientWidth;
      gsap.to(rail, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top top",
          end: () => `+=${distance()}`,
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`;
          },
        },
      });
    });
    return () => mm.revert();
  }, []);

  // The wrapper div matters: GSAP's pin moves <section> into a pin-spacer div. React must only ever
  // remove the wrapper, or leaving the page throws "removeChild ... not a child of this node".
  return (
    <div>
    <section ref={sectionRef} className="relative overflow-hidden bg-slate-50 lg:flex lg:h-screen lg:flex-col lg:justify-center">
      <div className="lq-container pt-16 lg:pt-[calc(var(--lq-header-h)+8px)]">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="lq-eyebrow">What we supply &amp; install</p>
            <SplitWords text="Six technology categories." highlight="One accountable partner." className="lq-h2 mt-4" />
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden h-[3px] w-40 overflow-hidden rounded-full bg-slate-200 lg:block" aria-hidden="true">
              <div ref={barRef} className="h-full origin-left scale-x-0 rounded-full bg-gradient-to-r from-brand-600 to-signal-500" />
            </div>
            <Link href="/products" className="lq-btn lq-btn-outline lq-btn-sm">
              All products <ArrowUpRight />
            </Link>
          </div>
        </div>
      </div>

      <div
        ref={railRef}
        className="lq-noscroll flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-16 pt-10 sm:px-7 lg:snap-none lg:overflow-visible lg:px-[max(40px,calc((100vw-1280px)/2+40px))] lg:pb-10"
      >
        {categories.map((c, i) => (
          <TiltCard key={c.key} max={6} className="w-[82vw] shrink-0 snap-center rounded-[28px] sm:w-[400px] lg:w-[420px]">
            <Link
              href={c.href}
              className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_24px_60px_-36px_rgba(15,23,42,0.35)] transition-shadow duration-300 hover:shadow-[0_30px_70px_-30px_rgba(129,16,255,0.45)]"
            >
              <div className="relative h-52 overflow-hidden lg:h-[clamp(160px,26vh,240px)]">
                <Image
                  src={getAssetPath(c.image)}
                  alt=""
                  fill
                  sizes="420px"
                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
                <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1 font-heading text-xs font-bold tabular-nums text-ink backdrop-blur">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="absolute bottom-4 left-5 font-heading text-sm font-semibold text-white/90">{c.short}</span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="lq-h3 flex items-start justify-between gap-4">
                  {c.title}
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-ink group-hover:text-white">
                    <ArrowUpRight className="h-5 w-5" />
                  </span>
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-slate-600">{c.description}</p>
                <ul className="mt-auto flex flex-wrap gap-2 pt-5">
                  {c.items.map((it) => (
                    <li key={it} className="lq-chip">
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            </Link>
          </TiltCard>
        ))}
      </div>
    </section>
    </div>
  );
}
