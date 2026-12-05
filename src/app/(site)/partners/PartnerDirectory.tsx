"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { PARTNER_LOGOS } from "@/lib/data/partners";
import { getAssetPath } from "@/lib/nav";
import { TiltCard } from "@/components/site/motion";

// Partner tags are specific ("RAIN RFID", "Wi-Fi Design"); group them for the filter chips.
// A tag missing here becomes its own chip, so new partners still show up.
const GROUP: Record<string, string> = {
  "Mobility & RFID": "Mobility & devices",
  "Scanning & Printing": "Mobility & devices",
  "Rugged Devices": "Mobility & devices",
  Mobility: "Mobility & devices",
  Wearables: "Mobility & devices",
  Mounting: "Mobility & devices",
  "RAIN RFID": "RFID & location",
  RFID: "RFID & location",
  "RFID Antennas": "RFID & location",
  "Identity & RTLS": "RFID & location",
  Networking: "Networking & Wi-Fi",
  Wireless: "Networking & Wi-Fi",
  "Wi-Fi Design": "Networking & Wi-Fi",
  "Retail Software": "Retail & displays",
  "Shelf Labels": "Retail & displays",
  Displays: "Retail & displays",
  "Digital Signage": "Retail & displays",
  "Device Management": "Software",
  "Label Software": "Software",
  "WMS & TMS": "Software",
  Standards: "Standards & safety",
  "Racking Safety": "Standards & safety",
};
const groupOf = (tag: string) => GROUP[tag] ?? tag;
const GROUPS = Array.from(new Set(PARTNER_LOGOS.map((p) => groupOf(p.tag))));

export default function PartnerDirectory() {
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PARTNER_LOGOS.filter(
      (p) =>
        (!group || groupOf(p.tag) === group) &&
        (!q || `${p.name} ${p.tag} ${p.desc}`.toLowerCase().includes(q))
    );
  }, [group, query]);

  const chip = (label: string, value: string | null, count: number) => {
    const on = group === value;
    return (
      <button
        key={label}
        type="button"
        aria-pressed={on}
        onClick={() => setGroup(value)}
        className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-200 ${
          on ? "border-ink bg-ink text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-ink"
        }`}
      >
        {label}
        <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${on ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"}`}>
          {count}
        </span>
      </button>
    );
  };

  return (
    <div>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div role="group" aria-label="Filter partners by category" className="flex flex-wrap gap-2">
          {chip("All", null, PARTNER_LOGOS.length)}
          {GROUPS.map((g) => chip(g, g, PARTNER_LOGOS.filter((p) => groupOf(p.tag) === g).length))}
        </div>
        <div className="w-full shrink-0 lg:w-72">
          <label htmlFor="partner-search" className="block text-sm font-semibold text-ink">
            Search partners
          </label>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              id="partner-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name or speciality"
              className="block min-h-[48px] w-full rounded-full border border-slate-300 bg-white pl-11 pr-4 text-[15px] text-ink placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
            />
          </div>
        </div>
      </div>

      <p aria-live="polite" className="mt-6 text-sm text-slate-600">
        Showing <strong className="text-ink">{shown.length}</strong> of {PARTNER_LOGOS.length} partners
        {group ? ` in ${group}` : ""}
        {query.trim() ? ` matching “${query.trim()}”` : ""}
      </p>

      {shown.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base text-slate-700">No partners match that search.</p>
          <button
            type="button"
            onClick={() => {
              setGroup(null);
              setQuery("");
            }}
            className="lq-btn lq-btn-outline lq-btn-sm mt-4"
          >
            <X aria-hidden="true" /> Clear filters
          </button>
        </div>
      ) : (
        <motion.ul layout className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((p) => (
              <motion.li
                key={p.file}
                layout
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <TiltCard className="h-full rounded-3xl" max={7}>
                  <article className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition-[box-shadow,border-color] duration-300 group-hover/tilt:border-brand-200 group-hover/tilt:shadow-[0_24px_48px_-24px_rgb(15_23_42/0.3)]">
                    <div className="grid h-32 place-items-center overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                      <Image
                        src={getAssetPath(`/images/partners/${p.file}`)}
                        alt={`${p.name} logo`}
                        width={280}
                        height={167}
                        className="h-full w-auto max-w-full object-contain transition-transform duration-300 group-hover/tilt:scale-105"
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700">
                        {p.tag}
                      </span>
                      {p.tag === "Standards" && (
                        <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-700">
                          Standards body
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-ink">{p.name}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{p.desc}</p>
                  </article>
                </TiltCard>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}
    </div>
  );
}
