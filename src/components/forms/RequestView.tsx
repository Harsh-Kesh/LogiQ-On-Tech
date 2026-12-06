"use client";

import { useState, type FocusEvent, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, CheckCircle2, Mail, MapPin, Phone } from "lucide-react";
import { submitWebsiteForm } from "@/lib/website-form";
import { auPhoneError, cleanText, emailError, personNameError, textError } from "@/lib/validation";
import { COMPANY } from "@/lib/data/site";

type RequestType = "demo" | "quote";
type Errors = Record<string, string>;

// Option lists — keep in sync with src/app/api/contact/route.ts.
const CATEGORIES = ["Mobile Computers", "Barcode Scanners", "Label Printing", "RFID Solutions", "Wireless Infrastructure", "Digital Display / ESL", "Not sure yet"];
const TIMELINES = ["Within 1 month", "1–3 months", "3–6 months", "Just exploring"];
const INDUSTRIES = ["Warehousing & 3PL", "Retail", "Manufacturing", "Food & Beverage / Cold Chain", "Healthcare", "Transport & Distribution", "Other"];

function validate(form: HTMLFormElement, type: RequestType): Errors {
  const d = new FormData(form);
  const v = (k: string) => cleanText(d.get(k));
  const pick = (k: string, list: string[], label: string) => (list.includes(v(k)) ? null : `Select a ${label}.`);
  const checks: Record<string, string | null> = {
    name: personNameError(v("name"), "Full name"),
    company: textError(v("company"), "Company", { max: 120 }),
    email: emailError(v("email")),
    phone: auPhoneError(v("phone")),
    message: textError(String(d.get("message") ?? "").trim(), "Message", { required: false, max: 5000 }),
    ...(type === "quote"
      ? {
          category: pick("category", CATEGORIES, "category"),
          quantity: textError(v("quantity"), "Quantity", { required: false, max: 100 }),
          timeline: pick("timeline", TIMELINES, "timeline"),
        }
      : { industry: pick("industry", INDUSTRIES, "industry") }),
  };
  return Object.fromEntries(Object.entries(checks).filter(([, m]) => m)) as Errors;
}

const INTERESTS = [
  "Mobile Computing",
  "Barcode Scanning",
  "RFID",
  "Wireless Infrastructure",
  "ESL / Digital Signage",
  "Software / Stock-Taking",
];

// Shared field styles (public-site design system).
const LABEL = "block text-sm font-semibold text-ink";
const CONTROL =
  "mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 text-[15px] text-ink placeholder:text-slate-500 transition-[border-color,box-shadow] duration-200 hover:border-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 aria-[invalid=true]:border-red-600 aria-[invalid=true]:focus:ring-red-600/15";
const INPUT = `${CONTROL} min-h-[48px]`;
const TEXTAREA = `${CONTROL} min-h-[120px] resize-y py-3`;
const ROW = "grid gap-5 sm:grid-cols-2";
const Req = () => (
  <span className="text-brand-600" aria-hidden="true">
    *
  </span>
);

const QUOTE_STEPS = [
  { title: "We confirm scope", desc: "A specialist calls to confirm quantities, sites and any compliance needs." },
  { title: "We price the full roll-out", desc: "Hardware, software, installation and training, quoted as one package." },
  { title: "You get a written quote", desc: "Typically within 2 business days for standard hardware categories." },
];

const DEMO_POINTS = [
  "30–45 minute session, in person or online",
  "Hardware and software matched to your areas of interest",
  "No obligation: a scoped quote only follows if you ask for one",
  "A LogiQ-On Tech specialist confirms your slot within one business day",
];

export default function RequestView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [type, setType] = useState<RequestType>(searchParams.get("type") === "quote" ? "quote" : "demo");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const isQuote = type === "quote";

  function handleChange(value: string) {
    const next = value as RequestType;
    setType(next);
    setSubmitted(false);
    setErrors({});
    router.replace(next === "quote" ? "/request?type=quote" : "/request", { scroll: false });
  }

  // Re-check a field when the user leaves it (only once they've typed something).
  function handleBlur(e: FocusEvent<HTMLFormElement>) {
    const target = e.target as unknown as HTMLInputElement; // blur bubbles up from the field
    if (!target.name || !target.value) return;
    const msg = validate(e.currentTarget, type)[target.name];
    setErrors((prev) => {
      const next = { ...prev };
      if (msg) next[target.name] = msg;
      else delete next[target.name];
      return next;
    });
  }

  const fieldError = (k: string) =>
    errors[k] ? (
      <p id={`r-${k}-err`} className="mt-1.5 text-sm font-medium text-red-700">
        {errors[k]}
      </p>
    ) : null;
  const invalid = (k: string) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": errors[k] ? `r-${k}-err` : undefined,
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(e.currentTarget, type);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSending(true);
    setError(null);
    const err = await submitWebsiteForm(type, e.currentTarget);
    setSending(false);
    if (err) setError(err);
    else setSubmitted(true);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.45fr_1fr] lg:gap-12">
      <div className="rounded-[28px] bg-[linear-gradient(135deg,#943ced,#5770ff_55%,#33e7f5)] p-[2px] shadow-[0_30px_60px_-30px_rgb(129_16_255/0.45)]">
      <div className="rounded-[26px] bg-white p-6 sm:p-8 lg:p-10">
        <div role="group" aria-label="Request type" className="grid grid-cols-2 gap-1 rounded-full bg-brand-50 p-1 ring-1 ring-brand-100">
          {(
            [
              { value: "demo", label: "Request a Demo" },
              { value: "quote", label: "Request a Quote" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={type === opt.value}
              onClick={() => handleChange(opt.value)}
              className={`min-h-[44px] rounded-full px-3 font-heading text-[15px] font-bold transition-[background-color,color,box-shadow] duration-200 ${
                type === opt.value ? "bg-[linear-gradient(100deg,#943ced,#8110ff_50%,#5770ff)] text-white shadow-[0_8px_20px_-8px_rgb(129_16_255/0.6)]" : "text-brand-800 hover:text-brand-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {submitted ? (
          <div role="status" className="flex flex-col items-center py-10 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-signal-500 text-white shadow-lg shadow-brand-600/30">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </span>
            <h3 className="mt-6 text-2xl font-bold text-ink">{isQuote ? "Quote request received" : "Demo request received"}</h3>
            <p className="mt-3 max-w-md text-base leading-relaxed text-slate-600">
              {isQuote
                ? "A specialist will confirm scope and send a written quote, typically within 2 business days."
                : "A LogiQ-On Tech specialist will confirm your slot within one business day."}
            </p>
            <button type="button" className="lq-btn lq-btn-outline mt-8" onClick={() => setSubmitted(false)}>
              Submit another request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} onBlur={handleBlur} noValidate className="mt-8 grid gap-5">
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px" }} />
            <div className={ROW}>
              <div>
                <label htmlFor="r-name" className={LABEL}>Full name <Req /></label>
                <input type="text" id="r-name" name="name" placeholder="Jordan Smith" required maxLength={100} autoComplete="name" className={INPUT} {...invalid("name")} />
                {fieldError("name")}
              </div>
              <div>
                <label htmlFor="r-company" className={LABEL}>Company <Req /></label>
                <input type="text" id="r-company" name="company" placeholder="Your business name" required maxLength={120} autoComplete="organization" className={INPUT} {...invalid("company")} />
                {fieldError("company")}
              </div>
            </div>
            <div className={ROW}>
              <div>
                <label htmlFor="r-email" className={LABEL}>Work email <Req /></label>
                <input type="email" id="r-email" name="email" placeholder="you@company.com.au" required maxLength={254} autoComplete="email" inputMode="email" className={INPUT} {...invalid("email")} />
                {fieldError("email")}
              </div>
              <div>
                <label htmlFor="r-phone" className={LABEL}>Phone</label>
                <input type="tel" id="r-phone" name="phone" placeholder="04xx xxx xxx" maxLength={20} autoComplete="tel" inputMode="tel" className={INPUT} {...invalid("phone")} />
                {fieldError("phone")}
              </div>
            </div>

            {isQuote ? (
              <>
                <div>
                  <label htmlFor="r-category" className={LABEL}>Product / solution category</label>
                  <select id="r-category" name="category" defaultValue="Mobile Computers" className={INPUT} {...invalid("category")}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                  {fieldError("category")}
                </div>
                <div className={ROW}>
                  <div>
                    <label htmlFor="r-qty" className={LABEL}>Approximate quantity</label>
                    <input type="text" id="r-qty" name="quantity" placeholder="e.g. 25 handhelds" maxLength={100} className={INPUT} {...invalid("quantity")} />
                    {fieldError("quantity")}
                  </div>
                  <div>
                    <label htmlFor="r-timeline" className={LABEL}>Timeline</label>
                    <select id="r-timeline" name="timeline" defaultValue="Within 1 month" className={INPUT} {...invalid("timeline")}>
                      {TIMELINES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                    {fieldError("timeline")}
                  </div>
                </div>
                <div>
                  <label htmlFor="r-message" className={LABEL}>Anything else we should know?</label>
                  <textarea id="r-message" name="message" placeholder="Site locations, current systems, compliance requirements…" maxLength={5000} className={TEXTAREA} {...invalid("message")} />
                  {fieldError("message")}
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="r-industry" className={LABEL}>Industry</label>
                  <select id="r-industry" name="industry" defaultValue="Warehousing & 3PL" className={INPUT} {...invalid("industry")}>
                    {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                  </select>
                  {fieldError("industry")}
                </div>
                <fieldset>
                  <legend className={LABEL}>Areas of interest</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {INTERESTS.map((label) => (
                      <label
                        key={label}
                        className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 text-[15px] text-slate-700 transition-colors duration-200 hover:border-slate-400 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:text-ink has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-500/15"
                      >
                        <input type="checkbox" name="interests" value={label} className="h-[18px] w-[18px] shrink-0 accent-brand-600" /> {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="r-message" className={LABEL}>What would you like the demo to cover?</label>
                  <textarea id="r-message" name="message" placeholder="e.g. RFID stocktake accuracy for a 3-store retail chain" maxLength={5000} className={TEXTAREA} {...invalid("message")} />
                  {fieldError("message")}
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <button type="submit" className="lq-btn lq-btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60" disabled={sending}>
              {sending ? "Sending…" : isQuote ? "Request a Quote" : "Request a Demo"}
              {!sending && <ArrowRight className="lq-arrow" aria-hidden="true" />}
            </button>
            <p className="text-sm text-slate-500">
              Fields marked <span className="text-brand-600">*</span> are required.
            </p>
          </form>
        )}
      </div>
      </div>

      <aside className="grid gap-6 lg:sticky lg:top-28">
        <div className="lq-dark relative overflow-hidden rounded-[28px] p-6 sm:p-8">
          <div aria-hidden="true" className="lq-glow -right-16 -top-16 h-56 w-56 bg-brand-600/60" />
          <div aria-hidden="true" className="lq-glow -bottom-20 -left-10 h-48 w-48 bg-signal-500/40" />
          <div className="relative">
          <p className="lq-eyebrow">{isQuote ? "How quoting works" : "What to expect"}</p>
          <h2 className="mt-4 font-heading text-2xl font-bold text-white sm:text-3xl">
            {isQuote ? "One number, everything included." : "A demo built around your stock, not a script."}
          </h2>
          {isQuote ? (
            <ol className="mt-6 grid gap-4">
              {QUOTE_STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-signal-500 font-heading text-sm font-bold text-white">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-white">{s.title}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-slate-300">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="mt-6 grid gap-3">
              {DEMO_POINTS.map((p) => (
                <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-slate-200">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-signal-500/20 text-signal-300">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          )}
          </div>
        </div>

        <div className="rounded-[28px] border border-brand-100 bg-gradient-to-br from-brand-50 via-white to-signal-50 p-6">
          <h3 className="text-lg font-bold text-ink">Prefer to talk first?</h3>
          <ul className="mt-4 grid gap-1">
            <li>
              <a href={COMPANY.phoneHref} className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-[15px] font-semibold text-ink transition-colors hover:bg-white">
                <Phone className="h-[18px] w-[18px] text-brand-600" aria-hidden="true" />
                {COMPANY.phone}
              </a>
            </li>
            <li>
              <a href={`mailto:${COMPANY.email}`} className="flex min-h-[44px] items-center gap-3 rounded-xl px-2 text-[15px] font-semibold text-ink transition-colors hover:bg-white">
                <Mail className="h-[18px] w-[18px] text-brand-600" aria-hidden="true" />
                {COMPANY.email}
              </a>
            </li>
          </ul>
          <div className="mt-4 grid gap-4 border-t border-brand-100 pt-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {COMPANY.locations.map((l) => (
              <address key={l.key} className="flex gap-3 text-[15px] not-italic leading-relaxed text-slate-600">
                <MapPin className="mt-1 h-[18px] w-[18px] shrink-0 text-brand-600" aria-hidden="true" />
                <span>
                  <strong className="block text-ink">
                    {l.label} <span className="font-normal text-slate-500">· {l.role}</span>
                  </strong>
                  {l.address.join(", ")}
                </span>
              </address>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
