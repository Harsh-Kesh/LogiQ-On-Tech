"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import type { Partner } from "@/lib/data/partners";

/**
 * Partner slideshow: native scroll-snap track (swipe / trackpad / keyboard all work),
 * cards curve away in 3D from the centre one, autoplay with a pause control (WCAG 2.2.2).
 */
export default function PartnerCarousel({ partners, interval = 2200 }: { partners: Partner[]; interval?: number }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  // Logos sit off-screen sideways, so lazy loading only fetched each one as it slid in (a visible
  // pop-in on later slides). Fetch them all once the section is within a screen or so of view.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Curve the cards: --d = signed distance from centre (in card widths), --a = |--d|.
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const center = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let bestD = Infinity;
      el.querySelectorAll<HTMLElement>("[data-card]").forEach((card, i) => {
        const d = (card.offsetLeft + card.offsetWidth / 2 - center) / card.offsetWidth;
        const c = Math.max(-2.5, Math.min(2.5, d));
        card.style.setProperty("--d", c.toFixed(3));
        card.style.setProperty("--a", Math.abs(c).toFixed(3));
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d);
          best = i;
        }
      });
      setIndex(best);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const goTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const cards = el.querySelectorAll<HTMLElement>("[data-card]");
    const n = cards.length;
    const card = cards[((i % n) + n) % n];
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, behavior: "smooth" });
  }, []);

  useEffect(() => {
    // Only the Pause button (and reduced motion) stops autoplay. Pausing on hover/focus made it look
    // broken: after clicking Next, focus stayed inside and the show never resumed.
    if (!playing || !inView) return;
    const id = window.setTimeout(() => goTo(index + 1), interval);
    return () => window.clearTimeout(id);
  }, [playing, inView, index, interval, goTo]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Technology partners"
    >
      <ul
        ref={trackRef}
        className="lq-noscroll relative flex snap-x snap-mandatory gap-5 overflow-x-auto px-[calc(50%-150px)] py-10 sm:px-[calc(50%-170px)]"
      >
        {partners.map((p, i) => (
          <li
            key={p.file}
            data-card
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${partners.length}: ${p.name}`}
            className="w-[300px] shrink-0 snap-center sm:w-[340px]"
            style={{ "--d": 0, "--a": 0 } as React.CSSProperties}
          >
            <article
              className={`lq-coverflow h-full rounded-[28px] bg-white p-6 text-ink ${
                i === index
                  ? "shadow-[0_30px_70px_-20px_rgba(148,60,237,0.7)] ring-2 ring-brand-400"
                  : "shadow-[0_20px_50px_-30px_rgba(0,0,0,0.6)] ring-1 ring-white/10"
              }`}
            >
              <div className="grid h-40 place-items-center overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                <Image
                  src={getAssetPath(`/images/partners/${p.file}`)}
                  alt={`${p.name} logo`}
                  width={280}
                  height={167}
                  // Small PNGs (13–38 KB): serve as-is, no on-demand resize on a cold server.
                  unoptimized
                  loading={near || i < 3 ? "eager" : "lazy"}
                  className="h-full w-auto max-w-full object-contain"
                />
              </div>
              <p className="mt-5 inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
                {p.tag}
              </p>
              <h3 className="mt-3 text-xl font-bold">{p.name}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{p.desc}</p>
            </article>
          </li>
        ))}
      </ul>

      <div className="lq-container flex items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <p className="font-heading text-sm font-bold tabular-nums text-slate-300" aria-live="polite">
            <span className="text-white">{String(index + 1).padStart(2, "0")}</span> / {String(partners.length).padStart(2, "0")}
          </p>
          <div className="hidden h-[3px] w-40 overflow-hidden rounded-full bg-white/10 sm:block" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-500 to-signal-400 transition-[width] duration-500"
              style={{ width: `${((index + 1) / partners.length) * 100}%` }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white transition-colors hover:bg-white/10"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label="Previous partner"
            className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white transition-colors hover:bg-white/10"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next partner"
            className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink transition-transform hover:scale-105"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
