"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatMoney } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe, type Me } from "@/lib/me";
import { tier } from "@/lib/tiers";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { IconDownload, IconReplay } from "@/components/icons";
import { downloadQrPng, StyledQr } from "@/components/styled-qr";
import { Button, Card, CopyField, ErrorText, Input } from "@/components/ui";

type Tip = {
  id: string;
  name: string;
  amountMinor: number;
  platformFeeMinor: number;
  message: string;
  rawMessage: string;
  flags: string[];
  status: string;
  source: string | null;
  createdAt: string;
};
type Stats = {
  today: { count: number; grossMinor: number; feeMinor: number };
  allTime: { count: number; grossMinor: number; feeMinor: number };
  heldCount: number;
};
type OverlayStatus = { overlaysConnected: number; paused: boolean; showing: string | null };

/** Status dot + text colours. */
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

const greeting = () => {
  const h = new Date().getHours();
  return h < 5 ? "Late night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function Dashboard() {
  const { me, reload } = useMe();
  const [tips, setTips] = useState<Tip[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [overlay, setOverlay] = useState<OverlayStatus | null>(null);

  const refresh = useCallback(async () => {
    const [t, s, o] = await Promise.all([
      api<{ tips: Tip[] }>("GET", "/api/me/tips?limit=50"),
      api<Stats>("GET", "/api/me/stats"),
      api<OverlayStatus>("GET", "/api/me/overlay/status"),
    ]);
    setTips(t.tips);
    setStats(s);
    setOverlay(o);
  }, []);

  useEffect(() => {
    if (!me) return;
    void refresh();
    // MVP: polling. Phase 2 replaces this with the dashboard/dock WebSocket.
    const id = setInterval(() => void refresh().catch(() => {}), 3000);
    return () => clearInterval(id);
  }, [me, refresh]);

  if (!me || !me.urls) return <DashboardLoading />;

  const held = tips.filter((t) => t.status === "held");
  const payoutsActive = me.payout?.status === "active";
  const firstName = (me.creator.displayName || me.creator.handle || "").split(" ")[0];

  return (
    <DashboardShell me={me}>
      <PageBody>
        <PageHeader
          title={`${greeting()}, ${firstName}`}
          description={me.paymentProvider === "mock" ? "Test mode: payments are simulated." : undefined}
        />

        {!payoutsActive && <PayoutSetup me={me} onDone={reload} />}

        {/* Stats */}
        <div className="mb-8 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-panel/70">
          <Stat label="Today" value={stats ? formatMoney(stats.today.grossMinor) : "—"} sub={stats ? plural(stats.today.count, "tip") : ""} />
          <Stat label="All time" value={stats ? formatMoney(stats.allTime.grossMinor) : "—"} sub={stats ? plural(stats.allTime.count, "tip") : ""} />
          <Stat label="To review" value={String(stats?.heldCount ?? "—")} sub="held" warn={!!stats?.heldCount} />
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="min-w-0 space-y-6">
            {held.length > 0 && (
              <Card title={`Held for review (${held.length})`} className="border-warn/25">
                <ul className="divide-y divide-line">
                  {held.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <Avatar name={t.name} amountMinor={t.amountMinor} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          <span className="text-ink">{t.name}</span> <span className="text-muted">{formatMoney(t.amountMinor)}</span>
                        </p>
                        <p className="mt-0.5 text-sm break-words text-muted">{t.message}</p>
                        <p className="mt-1 text-xs text-warn/80">Flagged: {t.flags.join(", ")}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => api("POST", `/api/me/tips/${t.id}/approve`).then(refresh)}>
                          Show
                        </Button>
                        <Button variant="ghost" className="px-3.5 py-1.5 text-xs" onClick={() => api("POST", `/api/me/tips/${t.id}/reject`).then(refresh)}>
                          Hide
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card title="Recent tips">
              {tips.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">
                  No tips yet.{" "}
                  <a className="text-ink underline-offset-4 hover:underline" href={me.urls.tipPage} target="_blank" rel="noreferrer">
                    Open your tip page
                  </a>{" "}
                  to try it.
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {tips.map((t) => {
                    const st = STATUS[t.status] ?? { dot: "bg-white/30", text: "text-muted" };
                    return (
                      <li key={t.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <Avatar name={t.name} amountMinor={t.amountMinor} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">
                            <span className="text-ink">{t.name}</span>
                            {t.message && <span className="text-muted"> · {t.message}</span>}
                          </p>
                          <p className="text-xs text-faint">
                            {new Date(t.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {t.source ? ` · ${t.source}` : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm text-ink tabular-nums">{formatMoney(t.amountMinor)}</span>
                        <span className={`hidden w-16 shrink-0 items-center gap-1.5 text-xs sm:flex ${st.text}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                          {st.label ?? t.status}
                        </span>
                        <span className="w-7 shrink-0">
                          {["shown", "skipped", "rejected"].includes(t.status) && (
                            <button
                              title="Show again"
                              aria-label="Show again"
                              className="grid h-7 w-7 place-items-center rounded-lg text-faint transition hover:bg-white/[0.06] hover:text-ink"
                              onClick={() => api("POST", `/api/me/tips/${t.id}/${t.status === "rejected" ? "approve" : "replay"}`).then(refresh)}
                            >
                              <IconReplay className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <aside className="min-w-0 space-y-6">
            <StreamCard status={overlay} onChange={refresh} />
            <QrCard url={me.urls.tipPage} handle={me.creator.handle!} />
          </aside>
        </div>
      </PageBody>
    </DashboardShell>
  );
}

function Stat({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return (
    <div className="min-w-0 px-4 py-4 sm:px-6 sm:py-5">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 truncate text-xl font-medium tabular-nums sm:text-2xl ${warn ? "text-warn" : "text-ink"}`}>{value}</p>
      <p className="text-xs text-faint">{sub}</p>
    </div>
  );
}

/** Initial in a circle tinted with the tip's colour tier. */
function Avatar({ name, amountMinor }: { name: string; amountMinor: number }) {
  const t = tier(amountMinor);
  return (
    <span
      aria-hidden
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
      style={{ background: `linear-gradient(140deg, ${t.from}, ${t.to})` }}
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

function PayoutSetup({ me, onDone }: { me: Me; onDone: () => void }) {
  const [acc, setAcc] = useState("");
  const [error, setError] = useState("");
  const submit = async () => {
    setError("");
    try {
      await api("POST", "/api/me/payouts/onboard", me.paymentProvider === "razorpay" ? { linkedAccountId: acc } : {});
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="mb-6 rounded-2xl border border-brand/30 bg-brand/[0.05] p-5">
      {me.paymentProvider === "mock" ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-ink">Set up payouts to start receiving tips</p>
            <p className="mt-0.5 text-xs text-muted">Test mode, no KYC needed.</p>
          </div>
          <Button variant="ember" onClick={submit}>
            Activate test payouts
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <p className="text-sm text-ink">Set up payouts to start receiving tips</p>
            <p className="mt-0.5 text-xs text-muted">
              {(100 - me.platformFeeBps / 100).toFixed(1)}% of each tip goes straight to your bank. Paste your Razorpay linked account id.
            </p>
          </div>
          <div className="flex gap-2">
            <Input placeholder="acc_XXXXXXXXXXXX" value={acc} onChange={(e) => setAcc(e.target.value.trim())} />
            <Button variant="ember" onClick={submit}>
              Save
            </Button>
          </div>
        </div>
      )}
      <div className="mt-3 empty:hidden">
        <ErrorText>{error}</ErrorText>
      </div>
    </div>
  );
}

/** Live controls while streaming. Overlay links and URL rotation live on the "How to connect" page. */
function StreamCard({ status, onChange }: { status: OverlayStatus | null; onChange: () => void }) {
  const connected = (status?.overlaysConnected ?? 0) > 0;
  const control = (action: string) => api("POST", "/api/me/overlay/control", { action }).then(onChange);
  return (
    <Card title="Stream">
      <p className="mb-4 flex items-center gap-2 text-sm">
        <span className={`h-2 w-2 rounded-full ${connected ? "live-dot bg-ok" : "bg-white/25"}`} />
        <span className={connected ? "text-ok" : "text-muted"}>
          {connected ? (status?.paused ? "Connected · alerts paused" : "Overlay connected") : "Overlay offline"}
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" className="px-3 text-xs" onClick={() => api("POST", "/api/me/overlay/test-alert").then(onChange)}>
          Test alert
        </Button>
        {status?.paused ? (
          <Button variant="ok" className="px-3 text-xs" onClick={() => control("resume")}>
            Resume
          </Button>
        ) : (
          <Button variant="ghost" className="px-3 text-xs" onClick={() => control("pause")}>
            Pause
          </Button>
        )}
        {status?.showing && (
          <Button variant="ghost" className="col-span-2 px-3 text-xs" onClick={() => control("skip")}>
            Skip current alert
          </Button>
        )}
      </div>
      {!connected && (
        <Link href="/dashboard/connect" className="mt-4 block text-xs text-muted transition hover:text-ink">
          Not set up yet? Connect OBS →
        </Link>
      )}
    </Card>
  );
}

function QrCard({ url, handle }: { url: string; handle: string }) {
  const svg = useRef<SVGSVGElement>(null);
  return (
    <Card title="Your QR & link">
      <div className="space-y-3">
        <StyledQr ref={svg} value={url} className="mx-auto h-40 w-40" />
        <CopyField value={url} />
        <button
          onClick={() => svg.current && void downloadQrPng(svg.current, `ownstream-${handle}-qr.png`)}
          className="flex w-full items-center justify-center gap-2 py-1 text-xs text-muted transition hover:text-ink"
        >
          <IconDownload className="h-3.5 w-3.5" /> Download PNG
        </button>
      </div>
    </Card>
  );
}
