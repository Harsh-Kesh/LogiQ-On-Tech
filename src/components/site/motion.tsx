"use client";

// Motion primitives for the public site. All respect prefers-reduced-motion via
// <MotionProvider> (reducedMotion="user") plus explicit checks where transforms follow the pointer.

import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import {
  MotionConfig,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Scroll progress (0→1) of an element through the viewport, measured live with
 * getBoundingClientRect on every scroll frame. Used instead of motion's useScroll({ target }),
 * whose cached offsets go stale when GSAP pins (pin-spacers) shift the layout above.
 * p = 0 when the element's top sits at start × viewport height; p = 1 when its bottom sits at end × viewport height.
 */
export function useViewportProgress(ref: React.RefObject<HTMLElement>, start = 1, end = 0) {
  const progress = useMotionValue(0);
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = (start * vh - r.top) / (start * vh - end * vh + r.height);
      progress.set(Math.min(1, Math.max(0, p)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ref, start, end, progress]);
  return progress;
}

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/** Fade + rise into view once. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
  as = "div",
  immediate = false,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  as?: "div" | "section" | "li" | "span" | "article";
  /** Play on page load via CSS (above the fold), instead of on scroll. */
  immediate?: boolean;
}) {
  if (immediate) {
    const Tag = as;
    return (
      <Tag
        className={`lq-anim-in ${className ?? ""}`}
        style={{ animationDelay: `${delay}s`, "--lq-y": `${y}px` } as React.CSSProperties}
      >
        {children}
      </Tag>
    );
  }
  const M = motion[as];
  return (
    <M
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, delay, ease: EASE }}
    >
      {children}
    </M>
  );
}

/** Parent that staggers its <StaggerItem> children into view. */
export function Stagger({ children, className, gap = 0.08 }: { children: ReactNode; className?: string; gap?: number }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.12 }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 26 },
        show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Heading whose words slide up out of a mask. `highlight` is appended in the brand gradient.
 * Screen readers get the plain sentence via aria-label.
 */
export function SplitWords({
  text,
  highlight,
  as = "h2",
  className,
  delay = 0,
  immediate = false,
}: {
  text: string;
  highlight?: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  delay?: number;
  /** Animate on mount (hero) instead of when scrolled into view. */
  immediate?: boolean;
}) {
  const Tag = as as ElementType;
  const ref = useRef<HTMLElement>(null);
  const show = useInView(ref, { once: true, amount: 0.3 });
  const words = [
    ...text.split(" ").filter(Boolean).map((w) => ({ w, hl: false })),
    ...(highlight ? highlight.split(" ").filter(Boolean).map((w) => ({ w, hl: true })) : []),
  ];
  return (
    <Tag ref={ref} className={className} aria-label={highlight ? `${text} ${highlight}` : text}>
      {words.map(({ w, hl }, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] -mb-[0.12em] align-top">
          {immediate ? (
            <span
              className={`lq-anim-word inline-block ${hl ? "lq-gradient-text" : ""}`}
              style={{ animationDelay: `${delay + i * 0.045}s` }}
            >
              {w}
            </span>
          ) : (
            <motion.span
              className={`inline-block ${hl ? "lq-gradient-text" : ""}`}
              initial={{ y: "110%" }}
              animate={show ? { y: "0%" } : { y: "110%" }}
              transition={{ duration: 0.8, delay: delay + i * 0.045, ease: EASE }}
            >
              {w}
            </motion.span>
          )}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}

function usePointerFine() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setFine(mq.matches);
    const on = () => setFine(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return fine;
}

/** 3D tilt toward the pointer with a moving glare. Static on touch / reduced motion. */
export function TiltCard({
  children,
  className,
  max = 10,
  glare = true,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
  glare?: boolean;
}) {
  const reduce = useReducedMotion();
  const fine = usePointerFine();
  const active = fine && !reduce;
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [max, -max]), { stiffness: 220, damping: 20 });
  const ry = useSpring(useTransform(px, [0, 1], [-max, max]), { stiffness: 220, damping: 20 });
  const glareBg = useTransform(
    [px, py],
    ([x, y]: number[]) => `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.28), transparent 55%)`
  );

  return (
    <motion.div
      className={`group/tilt relative [transform-style:preserve-3d] ${className ?? ""}`}
      style={active ? { rotateX: rx, rotateY: ry, transformPerspective: 1000 } : undefined}
      onPointerMove={(e) => {
        if (!active) return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        px.set(0.5);
        py.set(0.5);
      }}
    >
      {children}
      {active && glare && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/tilt:opacity-100"
          style={{ background: glareBg }}
        />
      )}
    </motion.div>
  );
}

/** Pulls its child gently toward the pointer. */
export function Magnetic({ children, strength = 0.25, className }: { children: ReactNode; strength?: number; className?: string }) {
  const reduce = useReducedMotion();
  const fine = usePointerFine();
  const x = useSpring(0, { stiffness: 260, damping: 18 });
  const y = useSpring(0, { stiffness: 260, damping: 18 });
  return (
    <motion.div
      className={`inline-block ${className ?? ""}`}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || !fine) return;
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * strength);
        y.set((e.clientY - (r.top + r.height / 2)) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up to `value` the first time it scrolls into view. */
export function Counter({
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  duration = 1.6,
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;
    const fmt = (v: number) => `${prefix}${v.toFixed(decimals)}${suffix}`;
    if (reduce) {
      el.textContent = fmt(value);
      return;
    }
    const controls = animate(0, value, { duration, ease: EASE, onUpdate: (v) => (el.textContent = fmt(v)) });
    return () => controls.stop();
  }, [inView, value, prefix, suffix, decimals, duration, reduce]);
  return (
    <span ref={ref} className={className}>
      {prefix}
      {(0).toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** Moves its child vertically as the page scrolls past (positive = slower than scroll). */
export function Parallax({ children, distance = 60, className }: { children: ReactNode; distance?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useViewportProgress(ref, 1, 0);
  const y = useTransform(progress, [0, 1], [distance, -distance]);
  return (
    <motion.div ref={ref} className={className} style={{ y }}>
      {children}
    </motion.div>
  );
}

/** Thin gradient bar at the top of the viewport showing read progress. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left"
      style={{ scaleX, background: "linear-gradient(90deg,#6366f1,#3b82f6,#22d3ee)" }}
    />
  );
}

/** Muted looping video that only plays while on screen (and never under reduced motion). */
export function AutoVideo({ src, className, poster, label }: { src: string; className?: string; poster?: string; label?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else v.pause();
    });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      className={className}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
