"use client";

import { useState, type FocusEvent, type FormEvent } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { submitWebsiteForm } from "@/lib/website-form";
import { auPhoneError, cleanText, emailError, personNameError, textError } from "@/lib/validation";

// Keep in sync with TOPICS in src/app/api/contact/route.ts.
const TOPICS = [
  "General enquiry",
  "Barcode & RFID scanning",
  "Wireless site survey",
  "Electronic Shelf Labels / Digital Signage",
  "Partnership enquiry",
];

type Errors = Record<string, string>;

function validate(form: HTMLFormElement): Errors {
  const d = new FormData(form);
  const v = (k: string) => cleanText(d.get(k));
  const checks: Record<string, string | null> = {
    name: personNameError(v("name"), "Full name"),
    company: textError(v("company"), "Company", { required: false, max: 120 }),
    email: emailError(v("email")),
    phone: auPhoneError(v("phone")),
    topic: TOPICS.includes(v("topic")) ? null : "Select a topic.",
    message: textError(String(d.get("message") ?? "").trim(), "Message", { min: 10, max: 5000 }),
  };
  return Object.fromEntries(Object.entries(checks).filter(([, m]) => m)) as Errors;
}

const INPUT =
  "mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-ink placeholder:text-slate-400 transition-colors focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 aria-[invalid=true]:border-red-700";
const LABEL = "block text-sm font-semibold text-ink";

export default function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const found = validate(e.currentTarget);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSending(true);
    setError(null);
    const err = await submitWebsiteForm("contact", e.currentTarget);
    setSending(false);
    if (err) setError(err);
    else setSubmitted(true);
  }

  // Re-check a field when the user leaves it (only once they've typed something).
  function handleBlur(e: FocusEvent<HTMLFormElement>) {
    const target = e.target as unknown as HTMLInputElement; // blur bubbles up from the field
    if (!target.name || !target.value) return;
    const msg = validate(e.currentTarget)[target.name];
    setErrors((prev) => {
      const next = { ...prev };
      if (msg) next[target.name] = msg;
      else delete next[target.name];
      return next;
    });
  }

  const fieldError = (k: string) =>
    errors[k] ? <p id={`c-${k}-err`} className="mt-1.5 text-sm font-medium text-red-700">{errors[k]}</p> : null;
  const invalid = (k: string) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": errors[k] ? `c-${k}-err` : undefined,
  });

  const card = "rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.35)] sm:p-8";
  const req = <span className="text-red-700" aria-hidden="true">*</span>;

  if (submitted) {
    return (
      <div className={card} role="status">
        <div className="flex flex-col items-center py-10 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </span>
          <h3 className="mt-5 text-2xl font-bold text-ink">Message sent</h3>
          <p className="mt-2 max-w-sm text-[15px] text-slate-600">Thanks for reaching out — we&apos;ll reply within one business day.</p>
          <button type="button" className="lq-btn lq-btn-outline lq-btn-sm mt-6" onClick={() => setSubmitted(false)}>
            Send another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={card}>
      <h3 className="text-2xl font-bold text-ink">Send us a message</h3>
      <p className="mt-1 text-[15px] text-slate-500">Fields marked {req} are required.</p>
      <form onSubmit={handleSubmit} onBlur={handleBlur} noValidate className="mt-6 space-y-5">
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[10000px]" />
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="c-name" className={LABEL}>Full name {req}</label>
            <input type="text" id="c-name" name="name" placeholder="Jordan Smith" required maxLength={100} autoComplete="name" className={INPUT} {...invalid("name")} />
            {fieldError("name")}
          </div>
          <div>
            <label htmlFor="c-company" className={LABEL}>Company</label>
            <input type="text" id="c-company" name="company" placeholder="Your business name" maxLength={120} autoComplete="organization" className={INPUT} {...invalid("company")} />
            {fieldError("company")}
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="c-email" className={LABEL}>Email {req}</label>
            <input type="email" id="c-email" name="email" placeholder="you@company.com.au" required maxLength={254} autoComplete="email" inputMode="email" className={INPUT} {...invalid("email")} />
            {fieldError("email")}
          </div>
          <div>
            <label htmlFor="c-phone" className={LABEL}>Phone</label>
            <input type="tel" id="c-phone" name="phone" placeholder="04xx xxx xxx" maxLength={20} autoComplete="tel" inputMode="tel" className={INPUT} {...invalid("phone")} />
            {fieldError("phone")}
          </div>
        </div>
        <div>
          <label htmlFor="c-topic" className={LABEL}>What can we help with?</label>
          <select id="c-topic" name="topic" defaultValue="General enquiry" className={INPUT} {...invalid("topic")}>
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
          {fieldError("topic")}
        </div>
        <div>
          <label htmlFor="c-message" className={LABEL}>Message {req}</label>
          <textarea id="c-message" name="message" placeholder="Tell us a bit about your operation…" required minLength={10} maxLength={5000} rows={5} className={INPUT} {...invalid("message")} />
          {fieldError("message")}
        </div>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <button type="submit" className="lq-btn lq-btn-primary w-full" disabled={sending}>
          {sending ? (<><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Sending…</>) : (<>Send message <Send className="h-4 w-4" aria-hidden="true" /></>)}
        </button>
      </form>
    </div>
  );
}
