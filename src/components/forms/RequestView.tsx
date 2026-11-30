"use client";

import { useState, type FocusEvent, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import SegmentedToggle from "@/components/SegmentedToggle";
import { submitWebsiteForm } from "@/lib/website-form";
import { auPhoneError, cleanText, emailError, personNameError, textError } from "@/lib/validation";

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
    errors[k] ? <p id={`r-${k}-err`} className="field-hint" style={{ color: "#b91c1c" }}>{errors[k]}</p> : null;
  const invalid = (k: string) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": errors[k] ? `r-${k}-err` : undefined,
    style: errors[k] ? { borderColor: "#b91c1c" } : undefined,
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
    <div className="split reverse">
      <div className="form-card">
        <SegmentedToggle
          value={type}
          onChange={handleChange}
          options={[
            { value: "demo", label: "Request a Demo" },
            { value: "quote", label: "Request a Quote" },
          ]}
        />

        {submitted ? (
          <div className="form-success">
            <div className="form-success-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
            <h3>{isQuote ? "Quote request received" : "Demo request received"}</h3>
            <p>
              {isQuote
                ? "A specialist will confirm scope and send a written quote, typically within 2 business days."
                : "A LogiQ-On specialist will confirm your slot within one business day."}
            </p>
            <button type="button" className="btn btn-ghost" onClick={() => setSubmitted(false)}>
              Submit another request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} onBlur={handleBlur} noValidate style={{ marginTop: 24 }}>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px" }} />
            <div className="field-row">
              <div className="field">
                <label htmlFor="r-name">Full name <span className="req">*</span></label>
                <input type="text" id="r-name" name="name" placeholder="Jordan Smith" required maxLength={100} autoComplete="name" {...invalid("name")} />
                {fieldError("name")}
              </div>
              <div className="field">
                <label htmlFor="r-company">Company <span className="req">*</span></label>
                <input type="text" id="r-company" name="company" placeholder="Your business name" required maxLength={120} autoComplete="organization" {...invalid("company")} />
                {fieldError("company")}
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="r-email">Work email <span className="req">*</span></label>
                <input type="email" id="r-email" name="email" placeholder="you@company.com.au" required maxLength={254} autoComplete="email" inputMode="email" {...invalid("email")} />
                {fieldError("email")}
              </div>
              <div className="field">
                <label htmlFor="r-phone">Phone</label>
                <input type="tel" id="r-phone" name="phone" placeholder="04xx xxx xxx" maxLength={20} autoComplete="tel" inputMode="tel" {...invalid("phone")} />
                {fieldError("phone")}
              </div>
            </div>

            {isQuote ? (
              <>
                <div className="field">
                  <label htmlFor="r-category">Product / solution category</label>
                  <select id="r-category" name="category" defaultValue="Mobile Computers" {...invalid("category")}>
                    {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                  {fieldError("category")}
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="r-qty">Approximate quantity</label>
                    <input type="text" id="r-qty" name="quantity" placeholder="e.g. 25 handhelds" maxLength={100} {...invalid("quantity")} />
                    {fieldError("quantity")}
                  </div>
                  <div className="field">
                    <label htmlFor="r-timeline">Timeline</label>
                    <select id="r-timeline" name="timeline" defaultValue="Within 1 month" {...invalid("timeline")}>
                      {TIMELINES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                    {fieldError("timeline")}
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="r-message">Anything else we should know?</label>
                  <textarea id="r-message" name="message" placeholder="Site locations, current systems, compliance requirements…" maxLength={5000} {...invalid("message")} />
                  {fieldError("message")}
                </div>
              </>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="r-industry">Industry</label>
                  <select id="r-industry" name="industry" defaultValue="Warehousing & 3PL" {...invalid("industry")}>
                    {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
                  </select>
                  {fieldError("industry")}
                </div>
                <div className="field">
                  <label>Areas of interest</label>
                  <div className="checkbox-grid">
                    {INTERESTS.map((label) => (
                      <label key={label} className="checkbox-inline">
                        <input type="checkbox" name="interests" value={label} style={{ width: "auto" }} /> {label}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="r-message">What would you like the demo to cover?</label>
                  <textarea id="r-message" name="message" placeholder="e.g. RFID stocktake accuracy for a 3-store retail chain" maxLength={5000} {...invalid("message")} />
                  {fieldError("message")}
                </div>
              </>
            )}

            {error && <p role="alert" style={{ color: "#b91c1c", fontSize: 14, marginBottom: 12 }}>{error}</p>}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={sending}>
              {sending ? "Sending…" : isQuote ? "Request a Quote" : "Request a Demo"}
            </button>
          </form>
        )}
      </div>

      <div>
        {isQuote ? (
          <>
            <span className="eyebrow">How quoting works</span>
            <h2 style={{ marginTop: 14 }}>One number, everything included.</h2>
            <div className="grid" style={{ marginTop: 24, gap: 16 }}>
              <div className="card" style={{ padding: 20 }}>
                <span className="tag">01</span>
                <h3 style={{ fontSize: 16 }}>We confirm scope</h3>
                <p>A specialist calls to confirm quantities, sites, and any compliance needs.</p>
              </div>
              <div className="card" style={{ padding: 20 }}>
                <span className="tag">02</span>
                <h3 style={{ fontSize: 16 }}>We price the full rollout</h3>
                <p>Hardware, software, installation, and training — quoted as one package.</p>
              </div>
              <div className="card" style={{ padding: 20 }}>
                <span className="tag">03</span>
                <h3 style={{ fontSize: 16 }}>You get a written quote</h3>
                <p>Typically within 2 business days for standard hardware categories.</p>
              </div>
            </div>
          </>
        ) : (
          <>
            <span className="eyebrow">What to expect</span>
            <h2 style={{ marginTop: 14 }}>A demo built around your stock, not a script.</h2>
            <ul className="checklist" style={{ marginTop: 24 }}>
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg> 30–45 minute session, in person or online</li>
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg> Hardware and software matched to your areas of interest</li>
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg> No obligation — a scoped quote only follows if you ask for one</li>
              <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg> A LogiQ-On specialist confirms your slot within one business day</li>
            </ul>
            <div className="card" style={{ marginTop: 28, padding: 22 }}>
              <span className="tag">Prefer to talk first?</span>
              <h3 style={{ fontSize: 17 }}>Call 1300 717 433</h3>
              <p>Or email info@logiqon.com.au</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
