"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <p className="mb-1 text-sm font-semibold tracking-widest text-brand uppercase">OwnStream</p>
      <h1 className="mb-6 text-2xl font-bold">Creator login</h1>
      {step === "email" ? (
        <form onSubmit={requestCode} className="space-y-4">
          <Field label="Email">
            <Input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full" disabled={busy}>
            {busy ? "Sending…" : "Send login code"}
          </Button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="text-sm text-muted">We sent a 6-digit code to {email}.</p>
          {devCode && (
            <p className="rounded-lg bg-warn/15 px-3 py-2 text-sm text-warn">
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
              className="text-center font-mono text-2xl tracking-[0.5em]"
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button className="w-full" disabled={busy || code.length !== 6}>
            {busy ? "Checking…" : "Log in"}
          </Button>
          <button type="button" className="w-full text-sm text-muted hover:text-ink" onClick={() => setStep("email")}>
            Use a different email
          </button>
        </form>
      )}
    </main>
  );
}
