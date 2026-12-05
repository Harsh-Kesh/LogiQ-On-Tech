import { Reveal, SplitWords } from "./motion";

/** Eyebrow + animated heading + optional lede (and an optional action on the right). */
export function SectionHeading({
  eyebrow,
  title,
  highlight,
  lede,
  align = "left",
  action,
  className = "",
}: {
  eyebrow?: string;
  title: string;
  highlight?: string;
  lede?: string;
  align?: "left" | "center";
  action?: React.ReactNode;
  className?: string;
}) {
  const center = align === "center";
  return (
    <div
      className={`flex flex-col gap-6 ${center ? "items-center text-center" : "md:flex-row md:items-end md:justify-between"} ${className}`}
    >
      <div className={center ? "max-w-3xl" : "max-w-3xl"}>
        {eyebrow && (
          <Reveal y={10}>
            <p className="lq-eyebrow">{eyebrow}</p>
          </Reveal>
        )}
        <SplitWords text={title} highlight={highlight} className="lq-h2 mt-4" />
        {lede && (
          <Reveal delay={0.15}>
            <p className={`lq-lead mt-5 ${center ? "mx-auto max-w-2xl" : "max-w-2xl"}`}>{lede}</p>
          </Reveal>
        )}
      </div>
      {action && <Reveal delay={0.2} className="shrink-0">{action}</Reveal>}
    </div>
  );
}
