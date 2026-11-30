"use client";

import { useState, type FormEvent } from "react";
import { emailError } from "@/lib/validation";

export default function LoginForm({ emailPlaceholder }: { emailPlaceholder: string }) {
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const email = emailError(String(d.get("email") ?? "").trim());
    const password = String(d.get("password") ?? "") ? undefined : "Password is required.";
    setErrors({ email: email || undefined, password });
    if (!email && !password) setSubmitted(true);
  }

  const errText = { color: "#b91c1c" };
  const errBorder = (bad?: string) => (bad ? { borderColor: "#b91c1c" } : undefined);

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="l-email">Email address</label>
        <input type="email" id="l-email" name="email" placeholder={emailPlaceholder} required maxLength={254} autoComplete="email" inputMode="email" aria-invalid={!!errors.email} style={errBorder(errors.email)} />
        {errors.email && <p className="field-hint" style={errText}>{errors.email}</p>}
      </div>
      <div className="field">
        <label htmlFor="l-pass">Password</label>
        <input type="password" id="l-pass" name="password" placeholder="••••••••" required maxLength={128} autoComplete="current-password" aria-invalid={!!errors.password} style={errBorder(errors.password)} />
        {errors.password && <p className="field-hint" style={errText}>{errors.password}</p>}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 400, color: "var(--ink-soft)" }}>
          <input type="checkbox" style={{ width: "auto" }} /> Remember me
        </label>
        <a href="#" style={{ fontSize: 13.5, fontWeight: 600, color: "var(--indigo)" }}>Forgot password?</a>
      </div>
      <button type="submit" className="btn btn-primary btn-block btn-lg">Sign In</button>
      {submitted && (
        <div className="form-inline-success">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          Signed in — redirecting to your dashboard.
        </div>
      )}
    </form>
  );
}
