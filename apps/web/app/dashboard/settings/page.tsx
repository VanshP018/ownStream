"use client";

import { useEffect, useState } from "react";
import { formatMoney, toMinor, type AlertSettings, type ModerationSettings } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe, type Me } from "@/lib/me";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { Button, Card, ErrorText, Field, Input, Toggle } from "@/components/ui";

const rupees = (minor: number) => String(minor / 100);

export default function Settings() {
  const { me, reload } = useMe();
  if (!me || !me.urls) return <DashboardLoading label="Loading settings…" />;
  return (
    <DashboardShell me={me}>
      <PageBody>
        <PageHeader title="Settings" description="Each section saves on its own." />
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-3">
          <TipPageForm me={me} onSaved={reload} />
          <AlertsForm initial={me.alerts} onSaved={reload} />
          <ModerationForm initial={me.moderation} onSaved={reload} />
        </div>
      </PageBody>
    </DashboardShell>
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
    <Card title="Tip page" subtitle="What viewers see when they scan">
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
    <Card title="Alerts" subtitle="How tips appear on your stream">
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
            className="range w-full"
            style={{ ["--fill" as string]: `${((v.durationMs - 3000) / 27000) * 100}%` }}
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
    <Card title="Moderation" subtitle="What reaches your stream, and when">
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
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${v.mode === m.id ? "border-brand/50 bg-brand/[0.07]" : "border-line hover:border-line-strong hover:bg-white/[0.02]"}`}
            >
              <input type="radio" name="mode" className="sr-only" checked={v.mode === m.id} onChange={() => setV({ ...v, mode: m.id })} />
              <span
                aria-hidden
                className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border transition ${v.mode === m.id ? "border-brand" : "border-line-strong"}`}
              >
                <span className={`h-2 w-2 rounded-full bg-brand transition ${v.mode === m.id ? "scale-100" : "scale-0"}`} />
              </span>
              <span>
                <span className="block text-sm text-ink">{m.label}</span>
                <span className="mt-0.5 block text-xs text-muted">{m.hint}</span>
              </span>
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
