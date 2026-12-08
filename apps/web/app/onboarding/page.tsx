"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { AuthShell } from "@/components/auth-shell";
import { Button, ErrorText, Field, Input } from "@/components/ui";

export default function Onboarding() {
  const router = useRouter();
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api("POST", "/api/me/handle", { handle, displayName });
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <AuthShell tone="ember">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">
          <span className="h-1.5 w-1.5 rounded-full bg-brand" /> Step 1 of 2
        </span>
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-1 w-6 rounded-full bg-brand" />
          <span className="h-1 w-6 rounded-full bg-white/10" />
        </span>
      </div>
      <h1 className="mt-5 text-[2rem] leading-tight font-semibold tracking-[-0.035em] text-ink">Claim your link</h1>
      <p className="mt-2 mb-8 text-[15px] leading-relaxed text-muted">This is the link viewers open or scan to tip you.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Channel name" hint="Shown on your tip page and alerts">
          <Input required maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Vansh Plays" />
        </Field>
        <Field label="Handle" hint="3–24 characters: lowercase letters, numbers, underscore">
          <div className="flex items-center rounded-2xl border border-line bg-white/[0.03] transition focus-within:border-brand/50 focus-within:ring-4 focus-within:ring-brand/10">
            <span className="pl-4 font-mono text-sm text-faint">ownstream.in/@</span>
            <input
              required
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              maxLength={24}
              aria-label="Handle"
              className="w-full bg-transparent py-3 pr-4 font-mono text-ink outline-none"
              placeholder="vanshplays"
            />
          </div>
        </Field>
        <ErrorText>{error}</ErrorText>
        {handle.length >= 3 && (
          <p className="rounded-2xl border border-line bg-white/[0.02] px-4 py-3 text-sm text-muted">
            Your tip page: <span className="font-mono text-ink">ownstream.in/@{handle}</span>
          </p>
        )}
        <Button variant="ember" className="w-full py-3.5 text-[15px] font-semibold" disabled={busy || handle.length < 3}>
          {busy ? "Saving…" : "Continue"}
        </Button>
      </form>
    </AuthShell>
  );
}
