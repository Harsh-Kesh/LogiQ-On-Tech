"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useTransform, type MotionValue } from "motion/react";
import { useViewportProgress } from "../motion";
import { ArrowUpRight } from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import type { Industry } from "@/lib/data/site";

/* ---------- Statement whose words light up as you scroll through it ---------- */

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.18, 1]);
  return (
    <motion.span style={{ opacity }} className="inline">
      {children}{" "}
    </motion.span>
  );
}

export function ScrollText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const scrollYProgress = useViewportProgress(ref, 0.85, 0.45);
  const words = text.split(" ");
  return (
    <p ref={ref} className={className} aria-label={text}>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
            {w}
          </Word>
        ))}
      </span>
    </p>
  );
}

/* ---------- Full-bleed image that grows out of a rounded card as you scroll ---------- */

export function CinematicReveal({
  image,
  alt,
  eyebrow,
  title,
  highlight,
  body,
}: {
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  highlight: string;
  body: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const scrollYProgress = useViewportProgress(ref, 1, 1);
  const scale = useTransform(scrollYProgress, [0, 0.75], [0.72, 1]);
  const radius = useTransform(scrollYProgress, [0, 0.75], [48, 0]);
  const zoom = useTransform(scrollYProgress, [0, 1], [1.25, 1]);
  const textY = useTransform(scrollYProgress, [0.35, 0.9], [60, 0]);
  const textOpacity = useTransform(scrollYProgress, [0.35, 0.8], [0, 1]);

  return (
    <div ref={ref} className="relative h-[150vh] bg-white">
      <div className="sticky top-0 flex h-screen items-center justify-center overflow-hidden">
        <motion.div style={{ scale, borderRadius: radius }} className="relative h-full w-full overflow-hidden">
          <motion.div style={{ scale: zoom }} className="absolute inset-0">
            <Image src={getAssetPath(image)} alt={alt} fill sizes="100vw" quality={85} className="object-cover" />
          </motion.div>
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/10" />
          <motion.div
            style={{ y: textY, opacity: textOpacity }}
            className="lq-dark absolute inset-x-0 bottom-0 !bg-transparent"
          >
            <div className="lq-container pb-16 md:pb-24">
              <p className="lq-eyebrow">{eyebrow}</p>
              <h2 className="lq-h2 mt-4 max-w-3xl text-white">
                {title} <span className="lq-gradient-text">{highlight}</span>
              </h2>
              <p className="lq-lead mt-5 max-w-2xl">{body}</p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

/* ---------- Expanding industry panels (hover / focus / tap) ---------- */

export function IndustryPanels({ industries }: { industries: Industry[] }) {
  const [active, setActive] = useState(0);
  return (
    <>
      {/* Desktop: horizontal accordion */}
      <div className="hidden h-[540px] gap-3 lg:flex">
        {industries.map((ind, i) => {
          const open = i === active;
          return (
            <div
              key={ind.key}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              className={`group relative overflow-hidden rounded-[28px] transition-[flex-grow] duration-700 ease-[cubic-bezier(.22,1,.36,1)] ${
                open ? "flex-[5]" : "flex-[1]"
              }`}
            >
              <Image
                src={getAssetPath(ind.image)}
                alt=""
                fill
                sizes="(min-width:1024px) 50vw, 100vw"
                className={`object-cover transition-transform duration-[1.2s] ${open ? "scale-100" : "scale-125"}`}
              />
              <div className={`absolute inset-0 transition-colors duration-500 ${open ? "bg-gradient-to-t from-ink/95 via-ink/40 to-transparent" : "bg-ink/65"}`} />
              {/* collapsed label */}
              <p
                className={`absolute inset-x-0 bottom-8 flex justify-center transition-opacity duration-300 ${open ? "opacity-0" : "opacity-100"}`}
                aria-hidden="true"
              >
                <span className="rotate-180 whitespace-nowrap font-heading text-lg font-bold text-white [writing-mode:vertical-rl]">
                  {ind.title}
                </span>
              </p>
              <div
                className={`absolute inset-x-0 bottom-0 p-8 text-white transition-all duration-500 ${
                  open ? "translate-y-0 opacity-100 delay-200" : "pointer-events-none translate-y-6 opacity-0"
                }`}
              >
                <p className="font-heading text-sm font-bold tabular-nums text-signal-300">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="mt-2 text-[28px] font-bold leading-tight">{ind.title}</h3>
                <p className="mt-2 max-w-md text-[15px] leading-relaxed text-slate-200">{ind.tagline}</p>
                <Link
                  href={`/industries#${ind.key}`}
                  tabIndex={open ? 0 : -1}
                  className="lq-btn lq-btn-ghost lq-btn-sm mt-5"
                >
                  How we help <ArrowUpRight />
                </Link>
              </div>
              {/* keyboard access to each panel */}
              {!open && (
                <button
                  type="button"
                  className="absolute inset-0"
                  aria-label={`Show ${ind.title}`}
                  onClick={() => setActive(i)}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile / tablet: swipe cards */}
      <div className="lq-noscroll -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 sm:-mx-7 sm:px-7 lg:hidden">
        {industries.map((ind) => (
          <Link
            key={ind.key}
            href={`/industries#${ind.key}`}
            className="relative h-[420px] w-[78vw] shrink-0 snap-center overflow-hidden rounded-[28px] sm:w-[360px]"
          >
            <Image src={getAssetPath(ind.image)} alt="" fill sizes="80vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/95 via-ink/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
              <h3 className="text-2xl font-bold leading-tight">{ind.title}</h3>
              <p className="mt-2 text-[15px] text-slate-200">{ind.tagline}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 font-heading text-sm font-bold text-signal-300">
                How we help <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
