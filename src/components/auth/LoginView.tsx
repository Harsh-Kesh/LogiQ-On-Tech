"use client";

import { useEffect, useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { ArrowRight, Lock, Mail } from "lucide-react";
import { emailError } from "@/lib/validation";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import AuthShell, { AuthAlert } from "@/components/auth/AuthShell";

/** Where to go after sign-in: the page that sent the user here, if it is a console page on this site. */
function nextPath(role?: string): string {
  const fallback = role === "PLATFORM_OWNER" ? "/dashboard/owner" : "/dashboard/vendor";
  try {
    const raw = new URLSearchParams(window.location.search).get("callbackUrl");
    if (!raw) return fallback;
    const url = new URL(decodeURI(raw), window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/dashboard")) return fallback;
    return url.pathname + url.search;
  } catch {
    return fallback;
  }
}

export default function LoginView() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("changed") === "password") {
      setNotice("Password changed. Sign in with your new password.");
    }
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const errs = {
      email: emailError(email.trim()) || undefined,
      password: password ? undefined : "Enter your password.",
    };
    setFieldErrors(errs);
    if (errs.email || errs.password) return;
    setLoading(true);
    setErrorMsg("");

    try {
      const res = await signIn("credentials", { redirect: false, email: email.trim(), password });
      if (!res?.ok) {
        setErrorMsg(
          res?.error && res.error !== "CredentialsSignin" ? res.error : "That email and password don't match. Check them and try again."
        );
        setLoading(false);
        return;
      }
      const session = await fetch("/api/auth/session").then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (session?.user?.mfaEnabled && !session?.user?.mfaVerified) {
        window.location.href = "/auth/mfa-verify";
        return;
      }
      // Full navigation so middleware sees the new session cookie.
      window.location.href = nextPath(session?.user?.role);
    } catch {
      setErrorMsg("We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Sign in" subtitle="Use your LogiQ-On Tech console account.">
      {notice && !errorMsg && <AuthAlert tone="success">{notice}</AuthAlert>}
      {errorMsg && <AuthAlert tone="error">{errorMsg}</AuthAlert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Input
          label="Email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onBlur={() => email && setFieldErrors((p) => ({ ...p, email: emailError(email.trim()) || undefined }))}
          error={fieldErrors.email}
          leftIcon={<Mail className="h-4 w-4" />}
          className="min-h-[44px]"
        />
        <div>
          <Input
            label="Password"
            type="password"
            required
            maxLength={128}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            leftIcon={<Lock className="h-4 w-4" />}
            className="min-h-[44px]"
          />
          <div className="mt-2 text-right">
            <Link href="/auth/forgot-password" className="text-sm font-semibold text-brand-700 hover:text-brand-800 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>
        <Button type="submit" size="lg" isLoading={loading} className="w-full" rightIcon={!loading ? <ArrowRight className="h-4 w-4" /> : undefined}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthShell>
  );
}
