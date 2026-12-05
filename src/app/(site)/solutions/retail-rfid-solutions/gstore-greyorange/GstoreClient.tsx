"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useReducedMotion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { getAssetPath } from "@/lib/nav";

/** Muted looping demo video with a pause control (WCAG 2.2.2). Starts paused for reduced motion. */
export function LoopVideo({ src, label, className = "" }: { src: string; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reduce) v.pause();
    else v.play().catch(() => setPlaying(false));
  }, [reduce, src]);

  return (
    <div className="relative h-full w-full">
      <video
        ref={ref}
        src={getAssetPath(src)}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={label}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={`h-full w-full object-cover ${className}`}
      />
      <button
        type="button"
        onClick={() => {
          const v = ref.current;
          if (!v) return;
          if (v.paused) v.play().catch(() => undefined);
          else v.pause();
        }}
        aria-label={playing ? `Pause video: ${label}` : `Play video: ${label}`}
        className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full bg-ink/70 text-white backdrop-blur transition-colors hover:bg-ink"
      >
        {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

const FEATURES = [
  {
    stat: ">99%",
    title: "Inventory accuracy with real-time visibility",
    desc: "gStore doesn't just show what you have. Store maps pinpoint exactly where it is, down to the aisle and shelf.",
    video: "/images/gstore/videos/visibility-mobile.mp4",
  },
  {
    stat: "40%",
    title: "Boost in on-floor availability with intelligent replenishment",
    desc: "Inventory that thinks for itself. Real-time shelf data and threshold-based task triggers alert associates before stock runs out.",
    video: "/images/gstore/videos/replenishment-mobile.mp4",
  },
  {
    stat: "2x",
    title: "Associate productivity",
    desc: "A mobile app that matches your team's pace. Guided pick and stock paths plus live inventory updates turn every associate into a sales expert.",
    video: "/images/gstore/videos/tasks-mobile.mp4",
  },
  {
    stat: "50%",
    title: "Fewer cancellations with accurate omnichannel fulfilment",
    desc: "From buy online, pick up in store (BOPIS) to ship-from-store, gStore orchestrates fulfilment tasks so orders are picked fast and delivered on time.",
    video: "/images/gstore/videos/bopis-mobile.mp4",
  },
];

/** Outcome list (tabs) beside a phone showing the matching gStore screen recording. */
export function FeatureTabs() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const f = FEATURES[active];

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + FEATURES.length) % FEATURES.length;
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
      <div role="tablist" aria-label="gStore outcomes" aria-orientation="vertical" className="grid gap-3">
        {FEATURES.map((item, i) => {
          const on = i === active;
          return (
            <button
              key={item.title}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`gs-tab-${i}`}
              aria-selected={on}
              aria-controls="gs-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={onKey}
              className={`group relative w-full rounded-3xl border p-5 text-left transition-[background-color,border-color,box-shadow] duration-300 sm:p-6 ${
                on
                  ? "border-ember-200 bg-white shadow-[0_24px_48px_-28px_rgb(194_65_12/0.45)]"
                  : "border-transparent hover:border-orange-200 hover:bg-white/60"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute left-0 top-6 h-10 w-1 rounded-r-full bg-ember-500 transition-opacity duration-300 ${on ? "opacity-100" : "opacity-0"}`}
              />
              <span className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-5">
                <span className="w-24 shrink-0 font-heading text-4xl font-extrabold tracking-tight text-ember-600">{item.stat}</span>
                <span>
                  <span className="block font-heading text-lg font-bold leading-snug text-ink">{item.title}</span>
                  <span className="mt-1.5 block text-[15px] leading-relaxed text-slate-700">{item.desc}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div id="gs-panel" role="tabpanel" aria-labelledby={`gs-tab-${active}`} className="mx-auto w-[250px] sm:w-[280px]">
        <div className="rounded-[44px] bg-ink p-2.5 shadow-[0_40px_80px_-30px_rgb(194_65_12/0.55)] ring-1 ring-ink/10">
          <div className="aspect-[9/19] overflow-hidden rounded-[36px] bg-ink">
            <LoopVideo key={f.video} src={f.video} label={`gStore app: ${f.title.toLowerCase()}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
