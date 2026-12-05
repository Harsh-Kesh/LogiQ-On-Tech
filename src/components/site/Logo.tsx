"use client";

import { useId } from "react";
import Image from "next/image";

/**
 * Logiqon logo. Interim mark until the client supplies the final logo.
 *
 * To use the client's logo: put the file in /public/brand/ and fill in LOGO_IMAGE
 * (one light-background and one dark-background version). Every header, footer and
 * mobile-menu instance switches over, sized to the same box (max 40px tall).
 */
const LOGO_IMAGE: { onLight: string; onDark: string; width: number; height: number } | null = null;

export const BRAND_NAME = "Logiqon";

/** The square mark: a scan lens / "Q" with a tag at its centre. */
export function LogoMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  // Unique gradient ids: several marks render per page and some sit in hidden menus.
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366F1" />
          <stop offset="0.55" stopColor="#3B82F6" />
          <stop offset="1" stopColor="#22D3EE" />
        </linearGradient>
        <linearGradient id={`${id}sh`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="46" height="46" rx="14" fill={`url(#${id}bg)`} />
      <rect x="1" y="1" width="46" height="46" rx="14" fill={`url(#${id}sh)`} />
      <circle cx="22" cy="22" r="10.5" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M29.5 29.5 L36.5 36.5" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" />
      <circle cx="22" cy="22" r="3" fill="#fff" />
    </svg>
  );
}

export default function Logo({ tone = "dark", className = "" }: { tone?: "dark" | "light"; className?: string }) {
  if (LOGO_IMAGE) {
    return (
      <Image
        src={tone === "light" ? LOGO_IMAGE.onDark : LOGO_IMAGE.onLight}
        alt={BRAND_NAME}
        width={LOGO_IMAGE.width}
        height={LOGO_IMAGE.height}
        priority
        className={`h-9 w-auto max-w-[180px] object-contain ${className}`}
      />
    );
  }
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={36} className="shrink-0 transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-105" />
      <span
        aria-hidden="true"
        className={`font-heading text-[23px] font-extrabold leading-none tracking-[-0.04em] ${tone === "light" ? "text-white" : "text-ink"}`}
      >
        logiq
        <span style={{ background: "linear-gradient(100deg,#6366f1,#3b82f6 48%,#22d3ee)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>on</span>
      </span>
      <span className="sr-only">{BRAND_NAME}</span>
    </span>
  );
}
