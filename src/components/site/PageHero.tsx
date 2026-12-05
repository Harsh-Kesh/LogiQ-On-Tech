import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { getAssetPath } from "@/lib/nav";
import { Reveal, SplitWords, TiltCard } from "./motion";

type Crumb = { label: string; href?: string };

interface PageHeroProps {
  eyebrow: string;
  title: string;
  /** Words appended to the title in the brand gradient. */
  highlight?: string;
  lede?: string;
  /** Optional photo shown in a 3D-tilt frame on the right (below on mobile). */
  image?: string;
  imageAlt?: string;
  /** Breadcrumb trail after "Home". The last item is the current page. */
  crumbs?: Crumb[];
  /** Buttons / extra content under the lede. */
  children?: React.ReactNode;
}

/**
 * Dark hero for every inner page. The fixed header sits over it (transparent), so
 * pages must not add their own top padding. Compact on purpose — content starts fast.
 */
export default function PageHero({ eyebrow, title, highlight, lede, image, imageAlt = "", crumbs, children }: PageHeroProps) {
  return (
    <section className="lq-dark relative overflow-hidden pb-14 pt-[calc(var(--lq-header-h)+40px)] md:pb-20 md:pt-[calc(var(--lq-header-h)+56px)]">
      <div aria-hidden="true" className="lq-grid-bg absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div aria-hidden="true" className="lq-floor opacity-40" />
      <div aria-hidden="true" className="lq-glow -left-24 -top-24 h-96 w-96 bg-brand-600/60" />
      <div aria-hidden="true" className="lq-glow right-0 top-1/3 h-80 w-80 bg-signal-500/30" />

      <div className={`lq-container relative grid items-center gap-12 ${image ? "lg:grid-cols-[1.15fr_1fr]" : ""}`}>
        <div className={image ? "" : "max-w-4xl"}>
          {crumbs && (
            <nav aria-label="Breadcrumb" className="mb-6">
              <ol className="flex flex-wrap items-center gap-1.5 text-sm text-slate-400">
                <li>
                  <Link href="/" className="hover:text-white">
                    Home
                  </Link>
                </li>
                {crumbs.map((c, i) => (
                  <li key={c.label} className="flex items-center gap-1.5">
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    {c.href && i < crumbs.length - 1 ? (
                      <Link href={c.href} className="hover:text-white">
                        {c.label}
                      </Link>
                    ) : (
                      <span aria-current="page" className="text-slate-200">
                        {c.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <Reveal immediate y={12}>
            <p className="lq-eyebrow">{eyebrow}</p>
          </Reveal>
          <SplitWords as="h1" immediate text={title} highlight={highlight} className="lq-h1 mt-5" delay={0.1} />
          {lede && (
            <Reveal immediate delay={0.35}>
              <p className="lq-lead mt-6 max-w-2xl">{lede}</p>
            </Reveal>
          )}
          {children && (
            <Reveal immediate delay={0.5} className="mt-8 flex flex-wrap gap-3">
              {children}
            </Reveal>
          )}
        </div>

        {image && (
          <Reveal immediate delay={0.25} y={40}>
            <TiltCard className="rounded-[28px]" max={8}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] ring-1 ring-white/15 shadow-[0_40px_80px_-30px_rgba(129,16,255,0.55)]">
                <Image
                  src={getAssetPath(image)}
                  alt={imageAlt}
                  fill
                  priority
                  sizes="(min-width: 1024px) 45vw, 100vw"
                  quality={85}
                  className="object-cover"
                />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-tr from-ink/50 via-transparent to-transparent" />
              </div>
            </TiltCard>
          </Reveal>
        )}
      </div>
    </section>
  );
}
