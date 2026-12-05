"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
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
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <h1 className="mb-1 text-2xl font-bold">Claim your link</h1>
      <p className="mb-6 text-sm text-muted">This is what viewers will type or scan.</p>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Channel name" hint="Shown on your tip page and alerts">
          <Input required maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Vansh Plays" />
        </Field>
        <Field label="Handle" hint="3–24 characters: lowercase letters, numbers, underscore">
          <div className="flex items-center rounded-xl border border-line bg-panel-2 focus-within:border-brand">
            <span className="pl-3.5 text-sm text-muted">ownstream.in/@</span>
            <input
              required
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              maxLength={24}
              aria-label="Handle"
              className="w-full bg-transparent py-2.5 pr-3.5 outline-none"
              placeholder="vanshplays"
            />
          </div>
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button className="w-full" disabled={busy || handle.length < 3}>
          {busy ? "Saving…" : "Continue"}
        </Button>
      </form>
    </main>
  );
}
