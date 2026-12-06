import Image from "next/image";

export const BRAND_NAME = "LogiQ-On Tech";

/**
 * The official LogiQ-On Tech logo, taken from logiqon.com.au. Its white pill keeps the
 * wordmark readable on dark and light backgrounds, so there is one version for both.
 * Size it with a height class; keep it at least h-11 so the wordmark stays legible.
 */
export default function Logo({ className = "h-12", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/logiq-on-tech-logo.svg"
      alt={BRAND_NAME}
      width={832}
      height={393}
      unoptimized
      priority={priority}
      className={`w-auto max-w-none drop-shadow-[0_6px_14px_rgba(85,11,170,0.28)] ${className}`}
    />
  );
}
