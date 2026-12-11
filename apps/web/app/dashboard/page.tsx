"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { formatMoney, mediaById } from "@ownstream/shared";
import { api } from "@/lib/api";
import { feePercent } from "@/lib/fees";
import { useMe } from "@/lib/me";
import { tier } from "@/lib/tiers";
import { bucketLabel, CollectionsChart, type Granularity, type Point } from "@/components/collections-chart";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { DateRangePicker, isLive, presetRange, type RangeValue } from "@/components/date-range";
import { IconDownload, IconReplay } from "@/components/icons";
import { Button, Card, Toggle } from "@/components/ui";
import { MediaArt } from "@/components/media";

type Tip = {
  id: string;
  name: string;
  amountMinor: number;
  platformFeeMinor: number;
  message: string;
  rawMessage: string;
  media: string | null;
  flags: string[];
  status: string;
  source: string | null;
  createdAt: string;
};
type Totals = { count: number; grossMinor: number; feeMinor: number; netMinor: number };
type Analytics = {
  granularity: Granularity;
  totals: Totals;
  previous: Totals;
  series: Point[];
  bySource: { source: string; grossMinor: number; count: number }[];
  topSupporters: { name: string; grossMinor: number; count: number }[];
};
type OverlayStatus = { overlaysConnected: number; paused: boolean; showing: string | null };

const STATUS: Record<string, { dot: string; text: string; label?: string }> = {
  queued: { dot: "bg-sky-400", text: "text-sky-300" },
  paid: { dot: "bg-sky-400", text: "text-sky-300" },
  shown: { dot: "bg-ok", text: "text-ok" },
  held: { dot: "bg-warn", text: "text-warn" },
  rejected: { dot: "bg-red-400", text: "text-red-300", label: "hidden" },
  disputed: { dot: "bg-red-400", text: "text-red-300" },
  skipped: { dot: "bg-white/30", text: "text-muted" },
  refunded: { dot: "bg-white/30", text: "text-muted" },
};
const PLATFORM: Record<string, string> = {
  yt: "YouTube",
  twitch: "Twitch",
  ig: "Instagram",
  kick: "Kick",
  fb: "Facebook",
  loco: "Loco",
  rooter: "Rooter",
  discord: "Discord",
  direct: "Direct link",
};
const platformName = (s: string | null) => PLATFORM[s ?? "direct"] ?? s ?? "Direct link";
const TZ = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "Asia/Kolkata";
const PAGE = 25;

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Dashboard() {
  const { me } = useMe();
  const [range, setRange] = useState<RangeValue>(() => presetRange("7d"));
  const [compare, setCompare] = useState(true);
  const [data, setData] = useState<Analytics | null>(null);
  const [list, setList] = useState<{ tips: Tip[]; done: boolean }>({ tips: [], done: false });
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<"chart" | "table">("chart");
  const [overlay, setOverlay] = useState<OverlayStatus | null>(null);
  const [held, setHeld] = useState<Tip[]>([]);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const fromIso = range.from.toISOString();
  const toIso = range.to.toISOString();

  // Live strip: overlay status + messages waiting for review.
  const refreshLive = useCallback(async () => {
    const [o, h] = await Promise.all([
      api<OverlayStatus>("GET", "/api/me/overlay/status"),
      api<{ tips: Tip[] }>("GET", "/api/me/tips?status=held&limit=20"),
    ]);
    setOverlay(o);
    setHeld(h.tips);
  }, []);

  // Everything below the filter row: analytics + the first page of tips for the range.
  const refreshRange = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const q = `from=${encodeURIComponent(fromIso)}`;
        const [a, t] = await Promise.all([
          api<Analytics>("GET", `/api/me/analytics?${q}&to=${encodeURIComponent(toIso)}&tz=${encodeURIComponent(TZ)}`),
          api<{ tips: Tip[] }>("GET", `/api/me/tips?${q}&before=${encodeURIComponent(toIso)}&limit=${PAGE}`),
        ]);
        setData(a);
        // A background refresh doesn't throw away pages the creator loaded with "Load more".
        setList((prev) => (quiet && prev.tips.length > PAGE ? prev : { tips: t.tips, done: t.tips.length < PAGE }));
        setUpdatedAt(new Date());
      } finally {
        setLoading(false);
      }
    },
    [fromIso, toIso],
  );

  useEffect(() => {
    if (!me) return;
    void refreshLive().catch(() => {});
    const id = setInterval(() => void refreshLive().catch(() => {}), 3000);
    return () => clearInterval(id);
  }, [me, refreshLive]);

  useEffect(() => {
    if (!me) return;
    void refreshRange().catch(() => {});
    if (!isLive(range)) return;
    const id = setInterval(() => void refreshRange(true).catch(() => {}), 15_000);
    return () => clearInterval(id);
  }, [me, range, refreshRange]);

  const loadMore = async () => {
    const last = list.tips[list.tips.length - 1];
    if (!last) return;
    const t = await api<{ tips: Tip[] }>(
      "GET",
      `/api/me/tips?from=${encodeURIComponent(fromIso)}&before=${encodeURIComponent(last.createdAt)}&limit=${PAGE}`,
    );
    setList((prev) => ({ tips: [...prev.tips, ...t.tips], done: t.tips.length < PAGE }));
  };

  if (!me || !me.urls) return <DashboardLoading />;

  const payoutsActive = me.payout?.status === "active";
  const firstName = (me.creator.displayName || me.creator.handle || "").split(" ")[0];
  const totals = data?.totals;
  const prev = compare ? data?.previous : undefined;
  const avg = (t?: Totals) => (t ? (t.count ? Math.round(t.grossMinor / t.count) : 0) : undefined);
  const fee = feePercent(me.platformFeeBps);

  return (
    <DashboardShell me={me}>
      <PageBody>
        <PageHeader
          title={`${greeting()}, ${firstName}`}
          description={me.paymentProvider === "mock" ? "Test mode: payments are simulated." : undefined}
        />

        {(!payoutsActive || !me.payout?.bankLast4) && <PayoutSetup active={payoutsActive} />}

        <LiveStrip status={overlay} onChange={refreshLive} />

        {held.length > 0 && <HeldForReview tips={held} onChange={() => void Promise.all([refreshLive(), refreshRange(true)])} />}

        {/* ── Filters: one row, scoping everything below ── */}
        <section aria-label="Earnings" className="mt-10">
          <h2 className="mb-3 text-lg font-medium tracking-tight text-ink">Earnings</h2>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <DateRangePicker value={range} onChange={setRange} />
            <div className="rounded-lg border border-line bg-panel/70 px-3 py-0.5">
              <Toggle label="Compare to previous period" checked={compare} onChange={setCompare} />
            </div>
            <span className="ml-auto text-xs text-faint">
              {updatedAt ? `Updated ${updatedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}
            </span>
          </div>

          <div className={`transition-opacity duration-200 ${loading ? "opacity-50" : ""}`}>
            {/* KPIs */}
            <div className="grid gap-3 sm:grid-cols-2">
              <Kpi
                label="Total received"
                value={totals?.grossMinor}
                prev={prev?.grossMinor}
                money
                note={totals ? `From ${totals.count} tip${totals.count === 1 ? "" : "s"}` : undefined}
              />
              <Kpi
                label="Amount receivable"
                value={totals?.netMinor}
                prev={prev?.netMinor}
                money
                highlight
                note={`After one flat ${fee} fee, all-inclusive`}
              />
            </div>
            <p className="mt-3 text-xs text-muted">
              Amount receivable is what you get after one flat {fee} fee on each tip. It covers both gateway and platform charges; nothing else is deducted
              {totals && totals.feeMinor > 0 ? ` (${formatMoney(totals.feeMinor)} in this period)` : ""}.
            </p>

            {/* Trend */}
            <Card
              title="Money collected"
              subtitle={data ? `${range.label} · by ${data.granularity}` : range.label}
              className="mt-6"
              action={
                <div role="tablist" aria-label="View as" className="flex rounded-lg border border-line p-0.5 text-xs">
                  {(["chart", "table"] as const).map((v) => (
                    <button
                      key={v}
                      role="tab"
                      aria-selected={view === v}
                      onClick={() => setView(v)}
                      className={`rounded-md px-2.5 py-1 capitalize transition ${view === v ? "bg-white/[0.08] text-ink" : "text-muted hover:text-ink"}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              }
            >
              {!data ? (
                <div className="h-[220px]" />
              ) : data.totals.count === 0 ? (
                <p className="grid h-[220px] place-items-center text-sm text-muted">No tips in this period.</p>
              ) : view === "chart" ? (
                <CollectionsChart data={data.series} granularity={data.granularity} />
              ) : (
                <div className="max-h-[320px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-panel text-left text-xs text-muted">
                      <tr>
                        <th className="py-2 font-normal">Period</th>
                        <th className="py-2 text-right font-normal">Tips</th>
                        <th className="py-2 text-right font-normal">Collected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.series
                        .filter((p) => p.count > 0)
                        .map((p) => (
                          <tr key={p.bucket}>
                            <td className="py-2 text-ink">{bucketLabel(p.bucket, data.granularity, true)}</td>
                            <td className="py-2 text-right text-muted tabular-nums">{p.count}</td>
                            <td className="py-2 text-right text-ink tabular-nums">{formatMoney(p.grossMinor)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Breakdowns */}
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <Card title="By platform">
                {!data || data.bySource.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">No tips in this period.</p>
                ) : (
                  <ul className="space-y-3.5">
                    {data.bySource.map((s) => {
                      const share = data.totals.grossMinor ? s.grossMinor / data.totals.grossMinor : 0;
                      return (
                        <li key={s.source}>
                          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-ink">{platformName(s.source)}</span>
                            <span className="text-muted tabular-nums">
                              <span className="text-ink">{formatMoney(s.grossMinor)}</span> · {Math.round(share * 100)}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-white/[0.05]">
                            <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(share * 100, 1.5)}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <Link href="/dashboard/channels" className="mt-5 block text-xs text-muted transition hover:text-ink">
                  Track another platform →
                </Link>
              </Card>

              <Card title="Top supporters">
                {!data || data.topSupporters.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">No named supporters in this period.</p>
                ) : (
                  <ol className="divide-y divide-line">
                    {data.topSupporters.map((s, i) => (
                      <li key={s.name} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span className="w-4 text-sm text-faint tabular-nums">{i + 1}</span>
                        <Avatar name={s.name} amountMinor={s.grossMinor} />
                        <span className="min-w-0 flex-1 truncate text-sm text-ink">{s.name}</span>
                        <span className="text-xs text-faint">
                          {s.count} tip{s.count === 1 ? "" : "s"}
                        </span>
                        <span className="w-24 text-right text-sm text-ink tabular-nums">{formatMoney(s.grossMinor)}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            </div>

            {/* Tips in range */}
            <Card
              title="Tips"
              subtitle={range.label}
              className="mt-6"
              action={
                <button
                  onClick={() => void exportCsv(range, me.creator.handle ?? "creator")}
                  className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-muted transition hover:border-line-strong hover:text-ink"
                >
                  <IconDownload className="h-3.5 w-3.5" /> Export CSV
                </button>
              }
            >
              <TipsTable tips={list.tips} fee={fee} onChange={() => void refreshRange(true)} />
              {!list.done && list.tips.length > 0 && (
                <button
                  onClick={() => void loadMore()}
                  className="mt-4 w-full rounded-lg border border-line py-2 text-sm text-muted transition hover:text-ink"
                >
                  Load more
                </button>
              )}
            </Card>
          </div>
        </section>
      </PageBody>
    </DashboardShell>
  );
}

// ───────────────────────── pieces ─────────────────────────

/** Stat tile: label, value, and the change vs the previous period (when comparing). */
function Kpi({
  label,
  value,
  prev,
  money = false,
  highlight = false,
  note,
}: {
  label: string;
  value?: number;
  prev?: number;
  money?: boolean;
  /** The figure the creator cares most about. */
  highlight?: boolean;
  /** Shown when there's no comparison line. */
  note?: string;
}) {
  let delta: { text: string; cls: string } | null = null;
  if (prev !== undefined && value !== undefined) {
    if (prev === 0) delta = value > 0 ? { text: "New", cls: "text-ok" } : { text: "No change", cls: "text-faint" };
    else {
      const r = Math.round(((value - prev) / prev) * 100);
      delta =
        r === 0
          ? { text: "No change", cls: "text-faint" }
          : { text: `${r > 0 ? "↑" : "↓"} ${Math.abs(r)}%`, cls: r > 0 ? "text-ok" : "text-red-300" };
    }
  }
  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${highlight ? "border-brand/35 bg-brand/[0.06]" : "border-line bg-panel/70"}`}>
      <p className={`text-sm ${highlight ? "text-ink" : "text-muted"}`}>{label}</p>
      <p className="mt-1.5 truncate text-2xl font-medium tracking-tight text-ink tabular-nums">
        {value === undefined ? "—" : money ? formatMoney(value) : value.toLocaleString()}
      </p>
      <p className="mt-1 h-4 truncate text-xs">
        {delta ? (
          <>
            <span className={delta.cls}>{delta.text}</span>
            <span className="text-faint"> vs previous period</span>
          </>
        ) : (
          note && <span className="text-faint">{note}</span>
        )}
      </p>
    </div>
  );
}

function Avatar({ name, amountMinor, size = "h-7 w-7" }: { name: string; amountMinor: number; size?: string }) {
  const t = tier(amountMinor);
  return (
    <span
      aria-hidden
      className={`grid ${size} shrink-0 place-items-center rounded-full text-xs font-semibold text-white`}
      style={{ background: `linear-gradient(140deg, ${t.from}, ${t.to})` }}
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function TipsTable({ tips, fee, onChange }: { tips: Tip[]; fee: string; onChange: () => void }) {
  if (tips.length === 0) return <p className="py-8 text-center text-sm text-muted">No tips in this period.</p>;
  return (
    <div className="-mx-5 overflow-x-auto sm:-mx-6">
      <table className="w-full min-w-[780px] text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="py-2.5 pl-5 font-normal sm:pl-6">Supporter</th>
            <th className="py-2.5 font-normal">Message</th>
            <th className="py-2.5 font-normal">Platform</th>
            <th className="py-2.5 font-normal">Date</th>
            <th className="py-2.5 text-right font-normal">Tip</th>
            <th className="py-2.5 pl-4 text-right font-normal">Charges ({fee})</th>
            <th className="py-2.5 pl-4 text-right font-normal">Receivable</th>
            <th className="py-2.5 pr-5 pl-4 font-normal sm:pr-6">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {tips.map((t) => {
            const st = STATUS[t.status] ?? { dot: "bg-white/30", text: "text-muted" };
            return (
              <tr key={t.id} className="transition hover:bg-white/[0.02]">
                <td className="py-3 pl-5 sm:pl-6">
                  <span className="flex items-center gap-2.5">
                    <Avatar name={t.name} amountMinor={t.amountMinor} />
                    <span className="max-w-[140px] truncate text-ink">{t.name}</span>
                  </span>
                </td>
                <td className="max-w-[240px] py-3 pr-4 text-muted" title={t.message}>
                  <span className="flex items-center gap-2">
                    {t.media && <MediaArt id={t.media} className="h-7 w-7 shrink-0" />}
                    <span className="truncate">{t.message || (t.media ? "" : "—")}</span>
                  </span>
                </td>
                <td className="py-3 text-muted">{platformName(t.source)}</td>
                <td className="py-3 whitespace-nowrap text-muted">
                  {new Date(t.createdAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </td>
                <td className="py-3 text-right text-ink tabular-nums">{formatMoney(t.amountMinor)}</td>
                <td className="py-3 pl-4 text-right text-muted tabular-nums">−{formatMoney(t.platformFeeMinor)}</td>
                <td className="py-3 pl-4 text-right text-ink tabular-nums">{formatMoney(t.amountMinor - t.platformFeeMinor)}</td>
                <td className="py-3 pr-5 pl-4 sm:pr-6">
                  <span className="flex items-center justify-between gap-2">
                    <span className={`flex items-center gap-1.5 text-xs ${st.text}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                      {st.label ?? t.status}
                    </span>
                    {["shown", "skipped", "rejected"].includes(t.status) && (
                      <button
                        title="Show on stream again"
                        aria-label="Show on stream again"
                        className="grid h-7 w-7 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink"
                        onClick={() => api("POST", `/api/me/tips/${t.id}/${t.status === "rejected" ? "approve" : "replay"}`).then(onChange)}
                      >
                        <IconReplay className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Slim status bar for while you're live: overlay connection + quick controls. */
function LiveStrip({ status, onChange }: { status: OverlayStatus | null; onChange: () => void }) {
  const connected = (status?.overlaysConnected ?? 0) > 0;
  const control = (action: string) => api("POST", "/api/me/overlay/control", { action }).then(onChange);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel/70 px-4 py-3 sm:px-5">
      <span className={`h-2 w-2 rounded-full ${connected ? "live-dot bg-ok" : "bg-white/25"}`} />
      <span className={`text-sm ${connected ? "text-ok" : "text-muted"}`}>
        {connected ? (status?.paused ? "Overlay connected · alerts paused" : "Overlay connected") : "Overlay offline"}
      </span>
      {!connected && (
        <Link href="/dashboard/connect" className="text-sm text-muted underline-offset-4 transition hover:text-ink hover:underline">
          Connect OBS
        </Link>
      )}
      <div className="ml-auto flex flex-wrap gap-2">
        {status?.showing && (
          <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => control("skip")}>
            Skip
          </Button>
        )}
        {status?.paused ? (
          <Button variant="ok" className="px-3.5 py-1.5 text-xs" onClick={() => control("resume")}>
            Resume alerts
          </Button>
        ) : (
          <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => control("pause")}>
            Pause alerts
          </Button>
        )}
        <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => api("POST", "/api/me/overlay/test-alert").then(onChange)}>
          Test alert
        </Button>
      </div>
    </div>
  );
}

function HeldForReview({ tips, onChange }: { tips: Tip[]; onChange: () => void }) {
  return (
    <Card
      title={`Held for review (${tips.length})`}
      subtitle="Flagged by moderation. Nothing reaches your stream until you decide."
      className="mt-4 border-warn/25"
    >
      <ul className="divide-y divide-line">
        {tips.map((t) => (
          <li key={t.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0">
            <Avatar name={t.name} amountMinor={t.amountMinor} size="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="text-ink">{t.name}</span> <span className="text-muted">{formatMoney(t.amountMinor)}</span>
              </p>
              <p className="mt-0.5 text-sm break-words text-muted">{t.message}</p>
              {t.media && <MediaArt id={t.media} className="mt-1.5 h-12 w-12" />}
              <p className="mt-1 text-xs text-warn/80">Flagged: {t.flags.join(", ")}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => api("POST", `/api/me/tips/${t.id}/approve`).then(onChange)}>
                Show
              </Button>
              <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => api("POST", `/api/me/tips/${t.id}/reject`).then(onChange)}>
                Hide
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Nudge to add a bank account: needed before tips can be accepted, and before withdrawing. */
function PayoutSetup({ active }: { active: boolean }) {
  return (
    <Link
      href="/dashboard/payouts"
      className="group mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/30 bg-brand/[0.05] p-5 transition hover:bg-brand/[0.08]"
    >
      <div>
        <p className="text-sm text-ink">{active ? "Add your bank account to withdraw your tips" : "Add your bank account to start receiving tips"}</p>
        <p className="mt-0.5 text-xs text-muted">Takes 2 minutes. Your money is held safely by Cashfree Payments until you withdraw.</p>
      </div>
      <span className="text-sm text-brand-2 transition group-hover:translate-x-0.5">Set up payouts →</span>
    </Link>
  );
}

/** Downloads every tip in the range as CSV (fetched page by page). */
async function exportCsv(range: RangeValue, handle: string) {
  const rows: Tip[] = [];
  let before = range.to.toISOString();
  for (let i = 0; i < 50; i++) {
    const page = await api<{ tips: Tip[] }>(
      "GET",
      `/api/me/tips?from=${encodeURIComponent(range.from.toISOString())}&before=${encodeURIComponent(before)}&limit=200`,
    );
    rows.push(...page.tips);
    if (page.tips.length < 200) break;
    before = page.tips[page.tips.length - 1]!.createdAt;
  }
  const esc = (v: string | number) => {
    const s = String(v);
    // Quote every cell, and neutralise spreadsheet formulas in viewer-written text.
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  const header = ["Date", "Supporter", "Tip amount (INR)", "Gateway + platform charges (INR)", "Amount receivable (INR)", "Platform", "Status", "Message", "Sticker / GIF"];
  const lines = rows.map((t) =>
    [
      new Date(t.createdAt).toISOString(),
      t.name,
      (t.amountMinor / 100).toFixed(2),
      (t.platformFeeMinor / 100).toFixed(2),
      ((t.amountMinor - t.platformFeeMinor) / 100).toFixed(2),
      platformName(t.source),
      t.status,
      t.message,
      mediaById(t.media)?.label ?? "",
    ]
      .map(esc)
      .join(","),
  );
  const blob = new Blob([[header.map(esc).join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  a.download = `ownstream-${handle}-${day(range.from)}-to-${day(new Date(range.to.getTime() - 1))}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
