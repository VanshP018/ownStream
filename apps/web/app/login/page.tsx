"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { CenteredShell } from "@/components/shell";
import { Button, ErrorText, Field, Input } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ devCode?: string }>("POST", "/api/auth/request-code", { email });
      setDevCode(res.devCode);
      setStep("code");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await api<{ needsOnboarding: boolean }>("POST", "/api/auth/verify", { email, code });
      router.push(res.needsOnboarding ? "/onboarding" : "/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <CenteredShell glow>
      <h1 className="display text-3xl">
        <span className="text-gradient">{step === "email" ? "Welcome back" : "Check your inbox"}</span>
      </h1>
      <p className="mt-2 mb-7 text-sm text-muted">
        {step === "email" ? "Sign in or create your creator account. No password needed." : `We sent a 6-digit code to ${email}.`}
      </p>
      {step === "email" ? (
        <form onSubmit={requestCode} className="space-y-4">
          <Field label="Email">
            <Input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full py-3" disabled={busy}>
            {busy ? "Sending…" : "Continue with email"}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          {devCode && (
            <p className="rounded-2xl border border-warn/25 bg-warn/10 px-4 py-2.5 text-sm text-warn">
              Dev mode, your code is <b className="font-mono">{devCode}</b>
            </p>
          )}
          <Field label="Code">
            <Input
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="py-4 text-center font-mono text-3xl tracking-[0.6em]"
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full py-3" disabled={busy || code.length !== 6}>
            {busy ? "Checking…" : "Log in"}
          </Button>
          <button type="button" className="w-full text-sm text-muted hover:text-ink" onClick={() => setStep("email")}>
            Use a different email
          </button>
        </form>
      )}
    </CenteredShell>
  );
}
