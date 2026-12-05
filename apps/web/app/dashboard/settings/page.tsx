"use client";

import { useEffect, useState } from "react";
import { formatMoney, toMinor, type AlertSettings, type ModerationSettings } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe, type Me } from "@/lib/me";
import { DashboardNav } from "@/components/dashboard-nav";
import { Button, Card, ErrorText, Field, Input, Toggle } from "@/components/ui";

const rupees = (minor: number) => String(minor / 100);

export default function Settings() {
  const { me, reload } = useMe();
  if (!me || !me.urls) return <p className="p-8 text-muted">Loading…</p>;
  return (
    <>
      <DashboardNav handle={me.creator.handle!} tipUrl={me.urls.tipPage} />
      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-3">
        <TipPageForm me={me} onSaved={reload} />
        <AlertsForm initial={me.alerts} onSaved={reload} />
        <ModerationForm initial={me.moderation} onSaved={reload} />
      </main>
    </>
  );
}

function useSaver(onSaved: () => void) {
  const [state, setState] = useState<{ busy: boolean; error: string; saved: boolean }>({ busy: false, error: "", saved: false });
  const save = async (fn: () => Promise<unknown>) => {
    setState({ busy: true, error: "", saved: false });
    try {
      await fn();
      setState({ busy: false, error: "", saved: true });
      onSaved();
      setTimeout(() => setState((s) => ({ ...s, saved: false })), 2000);
    } catch (e) {
      setState({ busy: false, error: (e as Error).message, saved: false });
    }
  };
  return { ...state, save };
}

function SaveRow({ busy, saved, error }: { busy: boolean; saved: boolean; error: string }) {
  return (
    <div className="space-y-2 pt-2">
      <ErrorText>{error}</ErrorText>
      <Button className="w-full" disabled={busy}>
        {busy ? "Saving…" : saved ? "Saved ✓" : "Save"}
      </Button>
    </div>
  );
}

function TipPageForm({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const [displayName, setDisplayName] = useState(me.creator.displayName);
  const [bio, setBio] = useState(me.creator.bio);
  const [min, setMin] = useState(rupees(me.tipPage.minAmountMinor));
  const [presets, setPresets] = useState(me.tipPage.presetAmountsMinor.map(rupees).join(", "));
  const [maxLen, setMaxLen] = useState(String(me.tipPage.messageMaxLen));
  const [anon, setAnon] = useState(me.tipPage.allowAnonymous);
  const s = useSaver(onSaved);

  return (
    <Card title="Tip page">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void s.save(() =>
            api("PUT", "/api/me/tip-page", {
              displayName,
              bio,
              minAmountMinor: toMinor(min) ?? 0,
              presetAmountsMinor: presets
                .split(",")
                .map((p) => toMinor(p))
                .filter((p): p is number => p !== null),
              messageMaxLen: Number(maxLen),
              allowAnonymous: anon,
            }),
          );
        }}
      >
        <Field label="Channel name">
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} />
        </Field>
        <Field label="Bio">
          <Input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={200} placeholder="Gaming streams every night at 9" />
        </Field>
        <Field label="Minimum tip (₹)">
          <Input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
        <Field label="Preset amounts (₹)" hint="Comma separated, up to 6">
          <Input value={presets} onChange={(e) => setPresets(e.target.value)} />
        </Field>
        <Field label="Max message length" hint="0 disables messages">
          <Input type="number" min={0} max={500} value={maxLen} onChange={(e) => setMaxLen(e.target.value)} />
        </Field>
        <Toggle label="Allow anonymous tips" checked={anon} onChange={setAnon} />
        <SaveRow {...s} />
      </form>
    </Card>
  );
}

function AlertsForm({ initial, onSaved }: { initial: AlertSettings; onSaved: () => void }) {
  const [v, setV] = useState(initial);
  const [ttsMin, setTtsMin] = useState(rupees(initial.ttsMinAmountMinor));
  const [alertMin, setAlertMin] = useState(rupees(initial.minAlertAmountMinor));
  useEffect(() => setV(initial), [initial]);
  const s = useSaver(onSaved);

  return (
    <Card title="Alerts">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void s.save(() =>
            api("PUT", "/api/me/alerts", {
              ...v,
              ttsMinAmountMinor: Number(ttsMin) ? toMinor(ttsMin) : 0,
              minAlertAmountMinor: Number(alertMin) ? toMinor(alertMin) : 0,
            }),
          );
        }}
      >
        <Field label={`Show each alert for ${v.durationMs / 1000}s`}>
          <input
            type="range"
            min={3000}
            max={30000}
            step={1000}
            value={v.durationMs}
            onChange={(e) => setV({ ...v, durationMs: Number(e.target.value) })}
            className="w-full accent-brand"
          />
        </Field>
        <Field label="Only show alerts for tips of at least (₹)" hint="Smaller tips are still received, just not shown">
          <Input inputMode="decimal" value={alertMin} onChange={(e) => setAlertMin(e.target.value)} />
        </Field>
        <Toggle label="Play alert sound" checked={v.soundEnabled} onChange={(soundEnabled) => setV({ ...v, soundEnabled })} />
        <Toggle label="Read messages aloud (TTS, beta)" checked={v.ttsEnabled} onChange={(ttsEnabled) => setV({ ...v, ttsEnabled })} />
        {v.ttsEnabled && (
          <Field label="TTS only for tips of at least (₹)" hint={`Currently ${formatMoney(toMinor(ttsMin) ?? 0)}`}>
            <Input inputMode="decimal" value={ttsMin} onChange={(e) => setTtsMin(e.target.value)} />
          </Field>
        )}
        <SaveRow {...s} />
      </form>
    </Card>
  );
}

function ModerationForm({ initial, onSaved }: { initial: ModerationSettings; onSaved: () => void }) {
  const [v, setV] = useState(initial);
  const [words, setWords] = useState(initial.blockedWords.join(", "));
  const s = useSaver(onSaved);
  const modes = [
    { id: "auto", label: "Auto-show everything", hint: "Profanity is still masked if the filter is on" },
    { id: "hold_flagged", label: "Hold flagged messages", hint: "Recommended: clean messages show instantly" },
    { id: "hold_all", label: "Hold every message", hint: "You approve each one from the dashboard" },
  ] as const;

  return (
    <Card title="Moderation">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void s.save(() =>
            api("PUT", "/api/me/moderation", {
              ...v,
              blockedWords: words
                .split(",")
                .map((w) => w.trim().toLowerCase())
                .filter(Boolean),
            }),
          );
        }}
      >
        <div className="space-y-2">
          {modes.map((m) => (
            <label
              key={m.id}
              className={`block cursor-pointer rounded-xl border p-3 ${v.mode === m.id ? "border-brand bg-brand/10" : "border-line"}`}
            >
              <input type="radio" name="mode" className="sr-only" checked={v.mode === m.id} onChange={() => setV({ ...v, mode: m.id })} />
              <span className="block text-sm font-medium">{m.label}</span>
              <span className="block text-xs text-muted">{m.hint}</span>
            </label>
          ))}
        </div>
        <Toggle label="Profanity filter (English + Hindi/Hinglish)" checked={v.profanityFilter} onChange={(profanityFilter) => setV({ ...v, profanityFilter })} />
        <Toggle label="Remove links & phone numbers" checked={v.stripLinks} onChange={(stripLinks) => setV({ ...v, stripLinks })} />
        <Field label="Blocked words" hint="Comma separated. Messages containing these are masked and held.">
          <Input value={words} onChange={(e) => setWords(e.target.value)} placeholder="spoiler, rival_channel" />
        </Field>
        <SaveRow {...s} />
      </form>
    </Card>
  );
}
