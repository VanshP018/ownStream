"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";
import { Button, ErrorText } from "@/components/ui";

const RESEND_AFTER = 30; // seconds

export default function Login() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function sendCode() {
    const res = await api<{ devCode?: string }>("POST", "/api/auth/request-code", { email });
    setDevCode(res.devCode);
    setWait(RESEND_AFTER);
  }

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await sendCode();
      setCode("");
      setStep("code");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    try {
      await sendCode();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function verify(e?: React.FormEvent) {
    e?.preventDefault();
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
    <AuthShell>
      {step === "email" ? (
        <>
          <span className="card-site inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-[linear-gradient(135deg,#feeae1,#c0cef2)]" /> Creator account
          </span>
          <h1 className="mt-5 text-[2rem] leading-tight font-light tracking-[-0.035em] title-sheen">Sign in or sign up</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Use your email. We&rsquo;ll send a 6-digit code, so there&rsquo;s no password to remember.
          </p>

          <form onSubmit={requestCode} className="mt-8 space-y-4">
            <label className="block space-y-2">
              <span className="text-sm text-ink/90">Email address</span>
              <span className="flex items-center gap-3 rounded-2xl border border-line bg-white/[0.03] px-4 transition focus-within:border-[#ffb4a2]/50 focus-within:bg-white/[0.05] focus-within:ring-4 focus-within:ring-[#ffb4a2]/10">
                <svg viewBox="0 0 20 20" className="h-[18px] w-[18px] shrink-0 text-faint" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                  <rect x="2.5" y="4.5" width="15" height="11" rx="2.5" />
                  <path d="m3.5 6 6.5 4.5L16.5 6" strokeLinejoin="round" />
                </svg>
                <input
                  type="email"
                  required
                  autoFocus
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-transparent py-3.5 text-ink outline-none placeholder:text-faint"
                />
              </span>
            </label>
            <ErrorText>{error}</ErrorText>
            <Button className="btn-grad group w-full py-3.5 text-[15px] font-semibold" disabled={busy}>
              {busy ? "Sending code…" : "Continue with email"}
              {!busy && <Arrow />}
            </Button>
          </form>

          <div className="mt-8 flex items-center gap-3 border-t border-line pt-6 text-xs text-muted">
            <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-ok" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <rect x="4" y="8.5" width="12" height="8.5" rx="2" />
              <path d="M7 8.5V6.5a3 3 0 0 1 6 0v2" />
            </svg>
            <span>
              New here? Your account is created on first sign-in. By continuing you agree to our{" "}
              <Link href="/terms" className="text-ink/80 underline decoration-line-strong underline-offset-2 hover:text-ink">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-ink/80 underline decoration-line-strong underline-offset-2 hover:text-ink">
                Privacy Policy
              </Link>
              .
            </span>
          </div>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setError("");
            }}
            className="group inline-flex items-center gap-1.5 text-sm text-muted transition hover:text-ink"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M13 8H3m4-4L3 8l4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Change email
          </button>
          <h1 className="mt-5 text-[2rem] leading-tight font-light tracking-[-0.035em] title-sheen">Check your inbox</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            Enter the 6-digit code we sent to
            <span className="block truncate font-medium text-ink">{email}</span>
          </p>

          <form onSubmit={verify} className="mt-8 space-y-5">
            {devCode && (
              <p className="rounded-2xl border border-warn/25 bg-warn/10 px-4 py-2.5 text-sm text-warn">
                Dev mode, your code is <b className="font-mono">{devCode}</b>
              </p>
            )}
            <OtpInput value={code} onChange={setCode} />
            <ErrorText>{error}</ErrorText>
            <Button className="btn-grad group w-full py-3.5 text-[15px] font-semibold" disabled={busy || code.length !== 6}>
              {busy ? "Checking…" : "Verify and continue"}
              {!busy && <Arrow />}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            Didn&rsquo;t get it? Check spam, or{" "}
            {wait > 0 ? (
              <span className="text-faint tabular-nums">resend in {wait}s</span>
            ) : (
              <button type="button" onClick={resend} className="font-medium text-[#ffb4a2] hover:text-[#feeae1]">
                resend the code
              </button>
            )}
          </p>
        </>
      )}
    </AuthShell>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4 transition group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Six digit boxes backed by one real input (so paste, autofill and SMS/email code suggestions all work). */
function OtpInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <input
        aria-label="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 z-10 h-full w-full cursor-text text-[16px] text-transparent caret-transparent opacity-0 outline-none"
      />
      <div className="grid grid-cols-6 gap-2 sm:gap-2.5" aria-hidden>
        {Array.from({ length: 6 }, (_, k) => {
          const active = focused && (k === value.length || (value.length === 6 && k === 5));
          return (
            <div
              key={k}
              data-active={active}
              className={`otp-box grid aspect-[4/5] place-items-center rounded-xl border bg-white/[0.03] font-mono text-2xl font-semibold text-ink transition ${
                value[k] ? "border-line-strong" : "border-line"
              }`}
            >
              {value[k] ?? (active ? <span className="otp-caret" /> : null)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
