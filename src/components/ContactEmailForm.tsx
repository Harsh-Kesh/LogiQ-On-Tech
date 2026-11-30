"use client";

import { useState, type FormEvent } from "react";
import { submitWebsiteForm } from "@/lib/website-form";
import { emailError } from "@/lib/validation";

export default function ContactEmailForm() {
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const invalid = emailError(String(new FormData(e.currentTarget).get("email") ?? "").trim());
    setEmailErr(invalid);
    if (invalid) return;
    setSending(true);
    setError(null);
    const err = await submitWebsiteForm("callback", e.currentTarget);
    setSending(false);
    if (err) setError(err);
    else setSubmitted(true);
  }

  if (submitted) {
    return (
      <p className="gsap-animate mt-4 text-base font-bold text-slate-950">
        Thanks — we&apos;ll be in touch within one business day.
      </p>
    );
  }

  return (
    <>
    <form
      onSubmit={handleSubmit}
      noValidate
      className="gsap-animate flex flex-col sm:flex-row items-center gap-3 mt-4 w-full max-w-md mx-auto"
    >
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[10000px]" />
      <label htmlFor="hero-email" className="sr-only">
        Email address
      </label>
      <input
        id="hero-email"
        name="email"
        type="email"
        required
        maxLength={254}
        autoComplete="email"
        inputMode="email"
        placeholder="you@company.com.au"
        aria-invalid={!!emailErr}
        aria-describedby={emailErr ? "hero-email-err" : undefined}
        onBlur={(e) => e.target.value && setEmailErr(emailError(e.target.value.trim()))}
        className={`w-full bg-slate-50 border ${emailErr ? "border-red-600" : "border-slate-200"} text-slate-950 placeholder:text-slate-400 font-medium px-5 py-3.5 rounded-xl focus:bg-white focus:border-slate-950 focus:outline-none shadow-sm text-base transition-colors`}
      />
      <button
        type="submit"
        disabled={sending}
        className="w-full sm:w-auto px-7 py-3.5 bg-slate-950 hover:bg-slate-800 text-white font-bold text-base rounded-xl shadow-md transition-all duration-300 hover:scale-105 whitespace-nowrap disabled:opacity-60"
      >
        {sending ? "Sending…" : "Send"}
      </button>
    </form>
    {emailErr && <p id="hero-email-err" className="mt-2 text-sm font-semibold text-red-700 text-center">{emailErr}</p>}
    {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700 text-center">{error}</p>}
    </>
  );
}
