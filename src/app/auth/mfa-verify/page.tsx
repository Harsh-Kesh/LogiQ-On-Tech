"use client";

import { useState, type FormEvent } from "react";
import { signOut, useSession } from "next-auth/react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import AuthShell, { AuthAlert } from "@/components/auth/AuthShell";

export default function MFAVerifyPage() {
  const { data: session, update } = useSession();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [codeError, setCodeError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setCodeError("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setCodeError("");
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/mfa/login-challenge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: code }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "That code didn't work. Codes change every 30 seconds: try the current one.");
        setLoading(false);
        return;
      }
      await update({ mfaVerified: true });
      // Full navigation (not router.push) so middleware evaluates the updated session cookie.
      const role = (session?.user as any)?.role;
      window.location.href = role === "PLATFORM_OWNER" ? "/dashboard/owner" : "/dashboard/vendor";
    } catch {
      setErrorMsg("We couldn't reach the server. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Two-step verification"
      subtitle="Enter the 6-digit code from Google Authenticator or Microsoft Authenticator."
      footer={
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/auth/login" })}
          className="min-h-[44px] font-semibold text-brand-700 hover:text-brand-800 hover:underline"
        >
          Use a different account
        </button>
      }
    >
      {errorMsg && <AuthAlert tone="error">{errorMsg}</AuthAlert>}
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <Input
          label="Verification code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          required
          autoFocus
          value={code}
          onChange={(e) => { setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6)); setCodeError(""); }}
          error={codeError}
          className="min-h-[52px] text-center font-mono text-2xl tracking-[0.5em]"
        />
        <Button type="submit" size="lg" isLoading={loading} className="w-full">
          {loading ? "Checking…" : "Verify and continue"}
        </Button>
      </form>
    </AuthShell>
  );
}
