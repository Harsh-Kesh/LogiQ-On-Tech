"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import { BUZZ_ARTICLE_URL, type BuzzPost } from "@/lib/data/site";

/** Tag filter chips over a grid of Buzz posts (posts open on the current site in a new tab). */
export default function BuzzExplorer({ posts }: { posts: BuzzPost[] }) {
  const tags = ["All", ...Array.from(new Set(posts.map((p) => p.tag)))];
  const [tag, setTag] = useState("All");
  const shown = tag === "All" ? posts : posts.filter((p) => p.tag === tag);

  return (
    <div>
      <div role="group" aria-label="Filter posts by topic" className="lq-noscroll -mx-5 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
        {tags.map((t) => {
          const count = t === "All" ? posts.length : posts.filter((p) => p.tag === t).length;
          const on = t === tag;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => setTag(t)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors ${
                on ? "bg-ink text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t}
              <span className={`text-xs tabular-nums ${on ? "text-signal-300" : "text-slate-400"}`}>{count}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">
        {shown.length} posts shown
      </p>

      <motion.ul layout className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {shown.map((p) => (
            <motion.li
              key={p.id}
              layout
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <a
                href={BUZZ_ARTICLE_URL(p.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(129,16,255,0.45)]"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                  <Image
                    src={getAssetPath(p.image)}
                    alt=""
                    fill
                    sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <span className="lq-chip self-start">{p.tag}</span>
                  <h3 className="mt-4 font-heading text-lg font-bold leading-snug text-ink">{p.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{p.teaser}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 font-heading text-sm font-bold text-brand-700">
                    Read the post <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </span>
                </div>
              </a>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
