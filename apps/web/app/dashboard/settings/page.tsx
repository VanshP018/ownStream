"use client";

import { useEffect, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { toMinor, type AlertSettings, type ModerationSettings } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe, type Me } from "@/lib/me";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { Button, Toggle } from "@/components/ui";

const rupees = (minor: number) => String(minor / 100);

const TABS = [
  { id: "tip-page", label: "Tip page" },
  { id: "alerts", label: "Alerts" },
  { id: "moderation", label: "Moderation" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function Settings() {
  const { me, reload } = useMe();
  const [tab, setTab] = useState<TabId>("tip-page");

  // Deep links: /dashboard/settings#alerts
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (TABS.some((t) => t.id === h)) setTab(h as TabId);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  if (!me || !me.urls) return <DashboardLoading label="Loading settings…" />;

  return (
    <DashboardShell me={me}>
      <PageBody narrow>
        <PageHeader title="Settings" description="Manage your tip page, stream alerts and message moderation." />

        <div role="tablist" aria-label="Settings sections" className="mb-6 flex gap-6 border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => {
                setTab(t.id);
                history.replaceState(null, "", `#${t.id}`);
              }}
              className={`-mb-px border-b-2 pb-3 text-sm transition ${tab === t.id ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* All panels stay mounted so unsaved edits survive switching tabs. */}
        <Panel id="tip-page" active={tab}>
          <TipPageForm me={me} onSaved={reload} />
        </Panel>
        <Panel id="alerts" active={tab}>
          <AlertsForm initial={me.alerts} onSaved={reload} />
        </Panel>
        <Panel id="moderation" active={tab}>
          <ModerationForm initial={me.moderation} onSaved={reload} />
        </Panel>
      </PageBody>
    </DashboardShell>
  );
}

// ───────────────────────── building blocks ─────────────────────────

function Panel({ id, active, children }: { id: TabId; active: TabId; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={active !== id}>
      {children}
    </div>
  );
}

/** A settings card: header, rows split by hairlines, and a footer with a hint + Save. */
function Section({
  title,
  description,
  footerHint,
  dirty,
  state,
  onSubmit,
  children,
}: {
  title: string;
  description: string;
  footerHint: string;
  dirty: boolean;
  state: SaveState;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    <form
      className="overflow-hidden rounded-2xl border border-line bg-panel/70"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className="text-base font-medium text-ink">{title}</h2>
        <p className="mt-0.5 text-sm text-muted">{description}</p>
      </div>
      <div className="mt-3 divide-y divide-line px-5 sm:px-6">{children}</div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white/[0.02] px-5 py-3 sm:px-6">
        <p className={`text-xs ${state.error ? "text-red-300" : "text-muted"}`}>{state.error || (dirty ? "You have unsaved changes." : footerHint)}</p>
        <Button className="px-4 py-1.5 text-xs" disabled={!dirty || state.busy}>
          {state.busy ? "Saving…" : state.saved && !dirty ? "Saved ✓" : "Save"}
        </Button>
      </div>
    </form>
  );
}

/** One setting: name + short explanation on the left, the control on the right (stacked on phones). */
function Row({ label, description, htmlFor, children }: { label: string; description?: ReactNode; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,260px)] sm:items-center sm:gap-8">
      <div>
        <label htmlFor={htmlFor} className="text-sm text-ink">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Compact text input; `prefix` renders inside the field (e.g. ₹). */
function TextInput({ prefix, className = "", ...props }: InputHTMLAttributes<HTMLInputElement> & { prefix?: string }) {
  return (
    <div className="flex items-center rounded-lg border border-line bg-white/[0.03] transition focus-within:border-white/30 focus-within:bg-white/[0.05]">
      {prefix && <span className="pl-3 text-sm text-muted">{prefix}</span>}
      <input
        {...props}
        className={`w-full min-w-0 bg-transparent px-3 py-2 text-sm text-ink outline-none placeholder:text-faint ${prefix ? "pl-1.5" : ""} ${className}`}
      />
    </div>
  );
}

type SaveState = { busy: boolean; error: string; saved: boolean };

/** Save handling + "is the form different from what's saved?" for one section. */
function useSection<T>(current: T, saved: T, onSaved: () => void) {
  const [state, setState] = useState<SaveState>({ busy: false, error: "", saved: false });
  const savedJson = JSON.stringify(saved);
  const [baseline, setBaseline] = useState(savedJson);
  // Only when the stored values really change (e.g. after a reload), not on every render.
  useEffect(() => setBaseline(savedJson), [savedJson]);
  const dirty = JSON.stringify(current) !== baseline;

  const save = async (fn: () => Promise<unknown>) => {
    setState({ busy: true, error: "", saved: false });
    try {
      await fn();
      setBaseline(JSON.stringify(current));
      setState({ busy: false, error: "", saved: true });
      onSaved();
      setTimeout(() => setState((s) => ({ ...s, saved: false })), 2500);
    } catch (e) {
      setState({ busy: false, error: (e as Error).message, saved: false });
    }
  };
  return { dirty, state, save };
}

// ───────────────────────── sections ─────────────────────────

function TipPageForm({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const initial = {
    displayName: me.creator.displayName,
    bio: me.creator.bio,
    min: rupees(me.tipPage.minAmountMinor),
    presets: me.tipPage.presetAmountsMinor.map(rupees).join(", "),
    maxLen: String(me.tipPage.messageMaxLen),
    anon: me.tipPage.allowAnonymous,
    media: me.tipPage.mediaEnabled,
    mediaMin: rupees(me.tipPage.mediaMinAmountMinor),
  };
  const [v, setV] = useState(initial);
  const { dirty, state, save } = useSection(v, initial, onSaved);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const presetChips = v.presets
    .split(",")
    .map((p) => p.trim())
    .filter((p) => toMinor(p) !== null)
    .slice(0, 6);

  return (
    <Section
      title="Tip page"
      description="What viewers see when they scan your QR or open your link."
      footerHint="Changes show on your tip page right away."
      dirty={dirty}
      state={state}
      onSubmit={() =>
        void save(() =>
          api("PUT", "/api/me/tip-page", {
            displayName: v.displayName,
            bio: v.bio,
            minAmountMinor: toMinor(v.min) ?? 0,
            presetAmountsMinor: v.presets
              .split(",")
              .map((p) => toMinor(p))
              .filter((p): p is number => p !== null),
            messageMaxLen: Number(v.maxLen),
            allowAnonymous: v.anon,
            mediaEnabled: v.media,
            mediaMinAmountMinor: toMinor(v.mediaMin || "0") ?? 0,
          }),
        )
      }
    >
      <Row label="Channel name" htmlFor="displayName">
        <TextInput id="displayName" value={v.displayName} onChange={set("displayName")} maxLength={50} />
      </Row>
      <Row label="Bio" description="One line about your streams." htmlFor="bio">
        <TextInput id="bio" value={v.bio} onChange={set("bio")} maxLength={200} placeholder="Gaming streams every night at 9" />
      </Row>
      <Row label="Minimum tip" htmlFor="min">
        <TextInput id="min" prefix="₹" inputMode="decimal" value={v.min} onChange={set("min")} />
      </Row>
      <Row
        label="Quick amounts"
        description={
          presetChips.length ? (
            <span className="mt-1 flex flex-wrap gap-1.5">
              {presetChips.map((p, i) => (
                <span key={i} className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-ink/80">
                  ₹{p}
                </span>
              ))}
            </span>
          ) : (
            "Buttons viewers can tap. Comma separated, up to 6."
          )
        }
        htmlFor="presets"
      >
        <TextInput id="presets" value={v.presets} onChange={set("presets")} placeholder="50, 100, 200, 500" />
      </Row>
      <Row label="Message length" description="Maximum characters. 0 turns messages off." htmlFor="maxLen">
        <TextInput id="maxLen" type="number" min={0} max={500} value={v.maxLen} onChange={set("maxLen")} />
      </Row>
      <Row label="Anonymous tips" description="Let viewers tip without a name.">
        <div className="flex justify-end">
          <Switch label="Allow anonymous tips" checked={v.anon} onChange={(anon) => setV({ ...v, anon })} />
        </div>
      </Row>
      <Row label="Stickers & GIFs" description="Viewers can add a built-in sticker or GIF that pops up with their alert.">
        <div className="flex justify-end">
          <Switch label="Allow stickers and GIFs" checked={v.media} onChange={(media) => setV({ ...v, media })} />
        </div>
      </Row>
      {v.media && (
        <Row label="Sticker & GIF minimum" description="Smallest tip that can include one. 0 means any tip." htmlFor="mediaMin">
          <TextInput id="mediaMin" prefix="₹" inputMode="decimal" value={v.mediaMin} onChange={set("mediaMin")} />
        </Row>
      )}
    </Section>
  );
}

function AlertsForm({ initial, onSaved }: { initial: AlertSettings; onSaved: () => void }) {
  const start = { ...initial, ttsMin: rupees(initial.ttsMinAmountMinor), alertMin: rupees(initial.minAlertAmountMinor) };
  const [v, setV] = useState(start);
  const { dirty, state, save } = useSection(v, start, onSaved);

  return (
    <Section
      title="Alerts"
      description="How tips pop up on your stream."
      footerHint="Applies to the next alert. Use Test alert on the dashboard to preview."
      dirty={dirty}
      state={state}
      onSubmit={() =>
        void save(() =>
          api("PUT", "/api/me/alerts", {
            durationMs: v.durationMs,
            soundEnabled: v.soundEnabled,
            ttsEnabled: v.ttsEnabled,
            ttsMinAmountMinor: Number(v.ttsMin) ? toMinor(v.ttsMin) : 0,
            minAlertAmountMinor: Number(v.alertMin) ? toMinor(v.alertMin) : 0,
          }),
        )
      }
    >
      <Row label="Alert duration" description="How long each alert stays on screen." htmlFor="duration">
        <div className="flex items-center gap-3">
          <input
            id="duration"
            type="range"
            min={3000}
            max={30000}
            step={1000}
            value={v.durationMs}
            onChange={(e) => setV({ ...v, durationMs: Number(e.target.value) })}
            className="range flex-1"
            style={{ ["--fill" as string]: `${((v.durationMs - 3000) / 27000) * 100}%` }}
          />
          <span className="w-9 text-right text-sm text-ink tabular-nums">{v.durationMs / 1000}s</span>
        </div>
      </Row>
      <Row label="Minimum for an alert" description="Smaller tips are still received, just not shown." htmlFor="alertMin">
        <TextInput id="alertMin" prefix="₹" inputMode="decimal" value={v.alertMin} onChange={(e) => setV({ ...v, alertMin: e.target.value })} />
      </Row>
      <Row label="Alert sound" description="Plays a chime with each alert.">
        <div className="flex justify-end">
          <Switch label="Play alert sound" checked={v.soundEnabled} onChange={(soundEnabled) => setV({ ...v, soundEnabled })} />
        </div>
      </Row>
      <Row label="Read messages aloud" description="Text-to-speech for tip messages. Beta.">
        <div className="flex justify-end">
          <Switch label="Read messages aloud" checked={v.ttsEnabled} onChange={(ttsEnabled) => setV({ ...v, ttsEnabled })} />
        </div>
      </Row>
      {v.ttsEnabled && (
        <Row label="Minimum to read aloud" description="Only tips at or above this are spoken." htmlFor="ttsMin">
          <TextInput id="ttsMin" prefix="₹" inputMode="decimal" value={v.ttsMin} onChange={(e) => setV({ ...v, ttsMin: e.target.value })} />
        </Row>
      )}
    </Section>
  );
}

const MODES = [
  { id: "auto", label: "Show everything", hint: "Profanity is still masked when the filter is on." },
  { id: "hold_flagged", label: "Hold flagged messages", hint: "Recommended. Clean messages show instantly." },
  { id: "hold_all", label: "Hold every message", hint: "You approve each one from the dashboard." },
] as const;

function ModerationForm({ initial, onSaved }: { initial: ModerationSettings; onSaved: () => void }) {
  const start = { ...initial, words: initial.blockedWords.join(", ") };
  const [v, setV] = useState(start);
  const { dirty, state, save } = useSection(v, start, onSaved);

  return (
    <Section
      title="Moderation"
      description="Decide what reaches your stream, and when."
      footerHint="Held messages wait in “Held for review” on your dashboard."
      dirty={dirty}
      state={state}
      onSubmit={() =>
        void save(() =>
          api("PUT", "/api/me/moderation", {
            mode: v.mode,
            profanityFilter: v.profanityFilter,
            stripLinks: v.stripLinks,
            blockedWords: v.words
              .split(",")
              .map((w) => w.trim().toLowerCase())
              .filter(Boolean),
          }),
        )
      }
    >
      <div className="py-4">
        <p className="text-sm text-ink">Message review</p>
        <p className="mt-0.5 mb-3 text-xs text-muted">Choose when a message needs your approval first.</p>
        <div role="radiogroup" aria-label="Message review" className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {MODES.map((m) => {
            const on = v.mode === m.id;
            return (
              <label
                key={m.id}
                className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition has-[:focus-visible]:bg-white/[0.04] ${on ? "bg-white/[0.04]" : "hover:bg-white/[0.02]"}`}
              >
                <input type="radio" name="mode" className="sr-only" checked={on} onChange={() => setV({ ...v, mode: m.id })} />
                <span aria-hidden className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${on ? "border-brand" : "border-line-strong"}`}>
                  <span className={`h-2 w-2 rounded-full bg-brand transition ${on ? "scale-100" : "scale-0"}`} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm text-ink">{m.label}</span>
                  <span className="block text-xs text-muted">{m.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <Row label="Profanity filter" description="English, Hindi and Hinglish, including l33t-speak.">
        <div className="flex justify-end">
          <Switch label="Profanity filter" checked={v.profanityFilter} onChange={(profanityFilter) => setV({ ...v, profanityFilter })} />
        </div>
      </Row>
      <Row label="Remove links & phone numbers" description="Stops spam and doxxing in messages.">
        <div className="flex justify-end">
          <Switch label="Remove links and phone numbers" checked={v.stripLinks} onChange={(stripLinks) => setV({ ...v, stripLinks })} />
        </div>
      </Row>
      <Row label="Blocked words" description="Comma separated. Matching messages are masked and held." htmlFor="words">
        <TextInput id="words" value={v.words} onChange={(e) => setV({ ...v, words: e.target.value })} placeholder="spoiler, rival_channel" />
      </Row>
    </Section>
  );
}

/** The shared toggle, without its own label row (the settings Row already names it). */
function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <span className="[&_label]:py-0 [&_label>span:first-child]:sr-only">
      <Toggle label={label} checked={checked} onChange={onChange} />
    </span>
  );
}
