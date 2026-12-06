import type { Metadata } from "next";
import Image from "next/image";
import { ArrowUpRight, Mic } from "lucide-react";
import PageHero from "@/components/site/PageHero";
import { Reveal, TiltCard } from "@/components/site/motion";
import { getAssetPath } from "@/lib/nav";
import { BUZZ_ARTICLE_URL, BUZZ_POSTS } from "@/lib/data/site";
import BuzzExplorer from "./BuzzExplorer";

export const metadata: Metadata = {
  title: "LogiQ-On Buzz",
  description:
    "News, case studies and the Talking Tech podcast from LogiQ-On Tech: RFID, retail, labelling, mobility and supply chain technology in Australia.",
};

export default function BuzzPage() {
  const [featured, ...rest] = BUZZ_POSTS;
  return (
    <>
      <PageHero
        eyebrow="LogiQ-On Buzz"
        title="News, stories &"
        highlight="Talking Tech."
        lede="Case studies, product know-how and conversations from our Talking Tech podcast with the people building smarter supply chains."
        crumbs={[{ label: "LogiQ-On Buzz" }]}
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-200">
          <Mic className="h-4 w-4 text-signal-300" aria-hidden="true" />
          {BUZZ_POSTS.filter((p) => p.tag === "Podcast").length} podcast episodes · {BUZZ_POSTS.length} posts
        </span>
      </PageHero>

      {/* Featured */}
      <section className="lq-section-sm bg-white">
        <div className="lq-container">
          <Reveal>
            <a
              href={BUZZ_ARTICLE_URL(featured.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="group grid overflow-hidden rounded-[32px] border border-slate-200 bg-slate-50 transition-shadow duration-300 hover:shadow-[0_40px_80px_-40px_rgba(129,16,255,0.5)] lg:grid-cols-[1.25fr_1fr]"
            >
              <TiltCard max={4} glare={false} className="relative">
                <div className="relative aspect-[16/10] h-full overflow-hidden lg:aspect-auto lg:min-h-[400px]">
                  <Image
                    src={getAssetPath(featured.image)}
                    alt=""
                    fill
                    priority
                    sizes="(min-width:1024px) 55vw, 100vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <span className="absolute left-5 top-5 rounded-full bg-white/90 px-3 py-1 font-heading text-xs font-bold uppercase tracking-wider text-ink backdrop-blur">
                    Latest
                  </span>
                </div>
              </TiltCard>
              <div className="flex flex-col justify-center p-7 md:p-10">
                <span className="lq-chip self-start">{featured.tag}</span>
                <h2 className="lq-h2 mt-5 text-[clamp(1.75rem,3vw,2.5rem)]">{featured.title}</h2>
                <p className="lq-lead mt-4">{featured.teaser}</p>
                <span className="mt-8 inline-flex items-center gap-2 font-heading text-base font-bold text-brand-700">
                  Read the post
                  <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </span>
              </div>
            </a>
          </Reveal>
        </div>
      </section>

      <section className="lq-section bg-white !pt-0">
        <div className="lq-container">
          <h2 className="sr-only">All posts</h2>
          <BuzzExplorer posts={rest} />
        </div>
      </section>
    </>
  );
}
