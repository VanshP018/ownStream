"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { CenteredShell } from "@/components/shell";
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
    <CenteredShell tone="ember" glow>
      <span className="eyebrow">Step 1 of 2</span>
      <h1 className="display mt-4 text-3xl">
        <span className="text-gradient">Claim your link</span>
      </h1>
      <p className="mt-2 mb-7 text-sm text-muted">This is what viewers will type or scan.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Channel name" hint="Shown on your tip page and alerts">
          <Input required maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Vansh Plays" />
        </Field>
        <Field label="Handle" hint="3–24 characters: lowercase letters, numbers, underscore">
          <div className="flex items-center rounded-2xl border border-line bg-white/[0.03] transition focus-within:border-white/30 focus-within:ring-4 focus-within:ring-white/[0.04]">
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
        <Button variant="ember" className="w-full py-3" disabled={busy || handle.length < 3}>
          {busy ? "Saving…" : "Continue"}
        </Button>
      </form>
    </CenteredShell>
  );
}
