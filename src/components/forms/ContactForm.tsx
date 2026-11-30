"use client";

import { useState, type FocusEvent, type FormEvent } from "react";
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

const errStyle = { borderColor: "#b91c1c" };
const errText = { color: "#b91c1c" };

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
    errors[k] ? <p id={`c-${k}-err`} className="field-hint" style={errText}>{errors[k]}</p> : null;
  const invalid = (k: string) => ({
    "aria-invalid": !!errors[k],
    "aria-describedby": errors[k] ? `c-${k}-err` : undefined,
    style: errors[k] ? errStyle : undefined,
  });

  if (submitted) {
    return (
      <div className="form-card">
        <div className="form-success">
          <div className="form-success-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <h3>Message sent</h3>
          <p>Thanks for reaching out — we&apos;ll reply within one business day.</p>
          <button type="button" className="btn btn-ghost" onClick={() => setSubmitted(false)}>
            Send another message
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="form-card">
      <h3 style={{ fontSize: 20, marginBottom: 24 }}>Send us a message</h3>
      <form onSubmit={handleSubmit} onBlur={handleBlur} noValidate>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-10000px" }} />
        <div className="field-row">
          <div className="field">
            <label htmlFor="c-name">Full name <span className="req">*</span></label>
            <input type="text" id="c-name" name="name" placeholder="Jordan Smith" required maxLength={100} autoComplete="name" {...invalid("name")} />
            {fieldError("name")}
          </div>
          <div className="field">
            <label htmlFor="c-company">Company</label>
            <input type="text" id="c-company" name="company" placeholder="Your business name" maxLength={120} autoComplete="organization" {...invalid("company")} />
            {fieldError("company")}
          </div>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="c-email">Email <span className="req">*</span></label>
            <input type="email" id="c-email" name="email" placeholder="you@company.com.au" required maxLength={254} autoComplete="email" inputMode="email" {...invalid("email")} />
            {fieldError("email")}
          </div>
          <div className="field">
            <label htmlFor="c-phone">Phone</label>
            <input type="tel" id="c-phone" name="phone" placeholder="04xx xxx xxx" maxLength={20} autoComplete="tel" inputMode="tel" {...invalid("phone")} />
            {fieldError("phone")}
          </div>
        </div>
        <div className="field">
          <label htmlFor="c-topic">What can we help with?</label>
          <select id="c-topic" name="topic" defaultValue="General enquiry" {...invalid("topic")}>
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
          {fieldError("topic")}
        </div>
        <div className="field">
          <label htmlFor="c-message">Message <span className="req">*</span></label>
          <textarea id="c-message" name="message" placeholder="Tell us a bit about your operation…" required minLength={10} maxLength={5000} {...invalid("message")} />
          {fieldError("message")}
        </div>
        {error && <p role="alert" style={{ color: "#b91c1c", fontSize: 14, marginBottom: 12 }}>{error}</p>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={sending}>
          {sending ? "Sending…" : "Send Message"}
        </button>
      </form>
    </div>
  );
}
