"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import { DESKTOP_PRINTERS, type DesktopPrinter } from "@/lib/data/desktop-printers";
import { getAssetPath } from "@/lib/nav";

const BRANDS = ["All", "Bixolon", "Honeywell", "Zebra"];
const TECHS = ["All", "Direct Thermal", "Thermal Transfer"];

const quoteHref = (model?: string) =>
  `/request?type=quote&category=desktop-printers${model ? `&model=${encodeURIComponent(model)}` : ""}`;

function techClass(tech: string) {
  if (tech.includes("&")) return "bg-slate-100 text-slate-700 ring-slate-200";
  if (tech.includes("Direct")) return "bg-brand-50 text-brand-700 ring-brand-100";
  return "bg-signal-50 text-signal-800 ring-signal-100";
}

function Pills({ label, options, value, onChange, allLabel }: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  allLabel: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="mr-1 font-heading text-[13px] font-bold uppercase tracking-[0.12em] text-slate-500">{label}</span>
      {options.map((o) => {
        const on = value === o;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o)}
            className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors duration-200 ${
              on ? "border-ink bg-ink text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand-400 hover:text-brand-700"
            }`}
          >
            {o === "All" ? allLabel : o}
          </button>
        );
      })}
    </div>
  );
}

export default function DesktopPrintersClient() {
  const [search, setSearch] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("All");
  const [selectedTech, setSelectedTech] = useState("All");
  const [active, setActive] = useState<DesktopPrinter | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Native <dialog> gives focus trapping, Escape-to-close and the top layer for free.
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (active && !d.open) d.showModal();
    if (!active && d.open) d.close();
  }, [active]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return DESKTOP_PRINTERS.filter((p) => {
      const matchesSearch =
        q === "" ||
        p.model.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.industries.some((ind) => ind.toLowerCase().includes(q));
      const matchesBrand = selectedBrand === "All" || p.brand === selectedBrand;
      const matchesTech =
        selectedTech === "All" || p.technology.includes(selectedTech) || selectedTech.includes(p.technology);
      return matchesSearch && matchesBrand && matchesTech;
    });
  }, [search, selectedBrand, selectedTech]);

  const filteredOn = search !== "" || selectedBrand !== "All" || selectedTech !== "All";
  const reset = () => {
    setSearch("");
    setSelectedBrand("All");
    setSelectedTech("All");
  };

  return (
    <>
      <div className="lq-card flex flex-col gap-5 p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[240px] flex-1">
            <span className="sr-only">Search desktop printers</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              maxLength={100}
              placeholder="Search by model, feature or industry"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-12 w-full rounded-full border border-slate-300 bg-white pl-12 pr-4 text-[15px] text-ink placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
            />
          </label>
          {filteredOn && (
            <button type="button" onClick={reset} className="lq-btn lq-btn-outline">
              Clear filters <X aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Pills label="Brand" options={BRANDS} value={selectedBrand} onChange={setSelectedBrand} allLabel="All brands" />
          <Pills label="Technology" options={TECHS} value={selectedTech} onChange={setSelectedTech} allLabel="All" />
        </div>
      </div>

      <p className="mt-6 text-[15px] text-slate-600" aria-live="polite">
        Showing <strong className="text-ink">{filtered.length}</strong> desktop printer model{filtered.length === 1 ? "" : "s"}
      </p>

      {filtered.length > 0 ? (
        <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <li
              key={p.id}
              className={`group flex flex-col overflow-hidden rounded-3xl border bg-white transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-34px_rgba(129,16,255,0.5)] ${
                p.highlighted ? "border-brand-200 ring-1 ring-brand-100" : "border-slate-200 hover:border-brand-200"
              }`}
            >
              <div className="relative h-52 bg-slate-50">
                <Image
                  src={getAssetPath(p.image)}
                  alt={`${p.brand} ${p.model}`}
                  fill
                  sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                  className="object-contain p-8 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                />
                <span className="lq-chip absolute left-4 top-4">{p.brand}</span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <span className={`w-fit rounded-full px-2.5 py-1 text-[13px] font-semibold ring-1 ${techClass(p.technology)}`}>
                  {p.technology}
                </span>
                <h3 className="mt-3 text-xl font-bold text-ink">{p.model}</h3>
                <p className="mt-1 text-[15px] font-semibold text-brand-700">{p.title}</p>
                <p className="mt-3 line-clamp-3 text-[15px] leading-relaxed text-slate-600">{p.description}</p>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
                  <div>
                    <dt className="text-slate-500">Resolution</dt>
                    <dd className="font-semibold text-ink">{p.specs.resolution}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Print width</dt>
                    <dd className="font-semibold text-ink">{p.specs.printWidth}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">Print speed</dt>
                    <dd className="font-semibold text-ink">{p.specs.printSpeed}</dd>
                  </div>
                </dl>
                <ul className="mt-4 flex flex-wrap gap-1.5">
                  {p.industries.map((ind) => (
                    <li key={ind} className="rounded-full bg-slate-100 px-2.5 py-1 text-[13px] text-slate-600">
                      {ind}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap gap-2 pt-6">
                  <button type="button" onClick={() => setActive(p)} className="lq-btn lq-btn-outline flex-1">
                    Full specs
                  </button>
                  <Link href={quoteHref(p.model)} className="lq-btn lq-btn-dark flex-1">
                    Get pricing
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="lq-card mt-5 flex flex-col items-center px-6 py-14 text-center">
          <h3 className="text-xl font-bold text-ink">No matching desktop printers</h3>
          <p className="mt-2 max-w-md text-[15px] text-slate-600">Try a different search, or clear the brand and technology filters.</p>
          <button type="button" onClick={reset} className="lq-btn lq-btn-dark mt-6">
            Reset all filters
          </button>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="printer-dialog-title"
        onClose={() => setActive(null)}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto max-h-[90vh] w-[min(640px,calc(100vw-32px))] overflow-y-auto rounded-3xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/70 backdrop:backdrop-blur-sm"
      >
        {active && (
          <div className="relative p-6 md:p-8">
            <button
              type="button"
              aria-label="Close"
              onClick={() => setActive(null)}
              className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-ink"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex flex-wrap items-center gap-2 pr-12">
              <span className="lq-chip">{active.brand}</span>
              <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ring-1 ${techClass(active.technology)}`}>
                {active.technology}
              </span>
            </div>
            <h2 id="printer-dialog-title" className="mt-4 text-2xl font-extrabold">
              {active.model}
            </h2>
            <p className="mt-1 text-[15px] text-slate-600">{active.title}</p>

            <div className="relative mt-6 h-56 rounded-2xl bg-slate-50">
              <Image
                src={getAssetPath(active.image)}
                alt={`${active.brand} ${active.model}`}
                fill
                sizes="580px"
                className="object-contain p-6 mix-blend-multiply"
              />
            </div>

            <h3 className="mt-6 text-base font-bold">Overview</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{active.description}</p>

            <h3 className="mt-6 text-base font-bold">Specifications</h3>
            <dl className="mt-3 grid grid-cols-1 gap-3 text-[15px] sm:grid-cols-2">
              {[
                ["Resolution", active.specs.resolution],
                ["Print speed", active.specs.printSpeed],
                ["Maximum print width", active.specs.printWidth],
                ["Ribbon capacity", active.specs.ribbonCapacity],
                ["Media handling", active.specs.mediaHandling],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-3">
                    <dt className="text-sm text-slate-500">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              <div className="rounded-xl bg-slate-50 p-3 sm:col-span-2">
                <dt className="text-sm text-slate-500">Supported interfaces</dt>
                <dd className="font-semibold">{active.specs.interfaces.join(" · ")}</dd>
              </div>
            </dl>

            <h3 className="mt-6 text-base font-bold">Industries</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {active.industries.map((ind) => (
                <li key={ind} className="lq-chip">
                  {ind}
                </li>
              ))}
            </ul>

            <Link href={quoteHref(active.model)} className="lq-btn lq-btn-primary mt-8 w-full">
              Request a quote <ArrowRight className="lq-arrow" />
            </Link>
          </div>
        )}
      </dialog>
    </>
  );
}
