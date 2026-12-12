"use client";

import { useState } from "react";
import { connectRazorpaySchema } from "@ownstream/shared";
import { api } from "@/lib/api";
import { Button, ErrorText, Field, Input } from "./ui";

const RAZORPAY_SIGNUP = "https://dashboard.razorpay.com/signup";
const RAZORPAY_DASHBOARD = "https://dashboard.razorpay.com/";

const STEPS = ["Account", "API keys", "Connect"] as const;
type Step = 0 | 1 | 2;

/**
 * Guided "Connect Razorpay" flow, one step at a time:
 *   1. Do you have a Razorpay account? (or create one)
 *   2. Generate API keys in Razorpay
 *   3. Paste them here → we check them with Razorpay and save the secret encrypted
 * Used on the Payments page and as onboarding step 2.
 */
export function RazorpayConnect({
  startAt = 0,
  onConnected,
  onCancel,
}: {
  /** 2 = straight to the key form (e.g. "Change keys"). */
  startAt?: Step;
  onConnected: () => void | Promise<void>;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState<Step>(startAt);
  const [signingUp, setSigningUp] = useState(false);

  return (
    <div>
      <Stepper step={step} />

      {step === 0 && (
        <StepBody
          title="Do you have a Razorpay account?"
          text="Fans pay you through your own Razorpay account, and Razorpay sends the money to your bank. Individuals can sign up with just a PAN."
        >
          {!signingUp ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="ember" onClick={() => setStep(1)}>
                Yes, I have one
              </Button>
              <a
                href={RAZORPAY_SIGNUP}
                target="_blank"
                rel="noreferrer"
                onClick={() => setSigningUp(true)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-line-strong bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-ink transition hover:border-white/25 hover:bg-white/[0.08]"
              >
                No, create one <External />
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <Note>
                Finish signing up in the Razorpay tab, then come back here. You can connect <b className="text-ink">test mode</b> keys
                straight away while Razorpay reviews your KYC, then switch to live keys once you&apos;re approved.
              </Note>
              <div className="flex flex-wrap gap-2">
                <Button variant="ember" onClick={() => setStep(1)}>
                  I&apos;ve signed up, continue
                </Button>
                <Button variant="ghost" onClick={() => setSigningUp(false)}>
                  Back
                </Button>
              </div>
            </div>
          )}
        </StepBody>
      )}

      {step === 1 && (
        <StepBody title="Generate your API keys" text="It takes about a minute in your Razorpay Dashboard.">
          <ol className="mb-6 space-y-3">
            {[
              <>
                Open <b className="font-medium text-ink">Account &amp; Settings → API Keys</b>.
              </>,
              <>
                Click <b className="font-medium text-ink">Generate Key</b>. Just trying it out? Switch to Test Mode first.
              </>,
              <>
                Copy the <b className="font-medium text-ink">Key ID</b> and <b className="font-medium text-ink">Key Secret</b>. Razorpay
                shows the secret only once.
              </>,
            ].map((line, i) => (
              <li key={i} className="flex gap-3 text-sm text-muted">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line bg-white/[0.04] font-mono text-[11px] text-ink">
                  {i + 1}
                </span>
                <span className="pt-0.5">{line}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ember" onClick={() => setStep(2)}>
              I have my keys
            </Button>
            <a
              href={RAZORPAY_DASHBOARD}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-line-strong bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-ink transition hover:border-white/25 hover:bg-white/[0.08]"
            >
              Open Razorpay <External />
            </a>
            <BackLink onClick={() => setStep(0)} />
          </div>
        </StepBody>
      )}

      {step === 2 && <KeysForm onConnected={onConnected} onBack={startAt === 2 ? onCancel : () => setStep(1)} backLabel={startAt === 2 ? "Cancel" : "Back"} />}
    </div>
  );
}

function KeysForm({
  onConnected,
  onBack,
  backLabel,
}: {
  onConnected: () => void | Promise<void>;
  onBack?: () => void;
  backLabel: string;
}) {
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = keyId.trim();
  const mode = id.startsWith("rzp_live_") ? "live" : id.startsWith("rzp_test_") ? "test" : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const parsed = connectRazorpaySchema.safeParse({ provider: "razorpay", keyId, keySecret });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your keys");
    setBusy(true);
    try {
      await api("PUT", "/api/me/payments", parsed.data);
      setKeySecret("");
      await onConnected();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <StepBody title="Paste your keys" text="We check them with Razorpay before saving.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Key ID">
          <div className="relative">
            <Input
              value={keyId}
              onChange={(e) => setKeyId(e.target.value)}
              placeholder="rzp_live_XXXXXXXXXXXXXX"
              autoComplete="off"
              spellCheck={false}
              className="pr-20 font-mono text-sm"
            />
            {mode && (
              <span
                className={`absolute top-1/2 right-3 -translate-y-1/2 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wide uppercase ${
                  mode === "live" ? "border-ok/30 bg-ok/10 text-ok" : "border-amber-300/30 bg-amber-300/10 text-amber-200"
                }`}
              >
                {mode}
              </span>
            )}
          </div>
        </Field>
        <Field label="Key Secret">
          <Input
            type="password"
            value={keySecret}
            onChange={(e) => setKeySecret(e.target.value)}
            autoComplete="new-password"
            spellCheck={false}
            className="font-mono text-sm"
          />
        </Field>
        {mode === "test" && <Note>Test keys: fans can only pay with Razorpay test cards, and no real money arrives. Great for a dry run.</Note>}
        <p className="flex items-start gap-2 text-xs text-muted">
          <Lock />
          Stored encrypted and used only to create and confirm tips. Disconnect any time.
        </p>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="ember" disabled={busy || !keyId || !keySecret}>
            {busy ? "Checking with Razorpay…" : "Connect Razorpay"}
          </Button>
          {onBack && <BackLink onClick={onBack} label={backLabel} disabled={busy} />}
        </div>
      </form>
    </StepBody>
  );
}

function Stepper({ step }: { step: Step }) {
  return (
    <ol className="mb-7 flex items-center gap-2" aria-label="Progress">
      {STEPS.map((label, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-2" aria-current={current ? "step" : undefined}>
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-medium transition ${
                done ? "bg-ok/20 text-ok" : current ? "bg-brand text-black" : "border border-line text-faint"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`hidden text-xs sm:inline ${current ? "text-ink" : "text-faint"}`}>{label}</span>
            {i < STEPS.length - 1 && <span className={`h-px flex-1 ${done ? "bg-ok/40" : "bg-line"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function StepBody({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-lg font-medium tracking-tight text-ink">{title}</h2>
      <p className="mt-1 mb-6 text-sm leading-relaxed text-muted">{text}</p>
      {children}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-amber-300/20 bg-amber-300/5 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100/90">{children}</p>;
}

function BackLink({ onClick, label = "Back", disabled }: { onClick: () => void; label?: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="px-3 py-2 text-sm text-muted transition hover:text-ink disabled:opacity-40">
      {label}
    </button>
  );
}

function External() {
  return (
    <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7 9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Lock() {
  return (
    <svg viewBox="0 0 16 16" className="mt-px h-3.5 w-3.5 shrink-0 text-ok" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" strokeLinecap="round" />
    </svg>
  );
}
