"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { formatMoney } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe, type Me } from "@/lib/me";
import { DashboardNav } from "@/components/dashboard-nav";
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

const STATUS_STYLE: Record<string, string> = {
  queued: "bg-blue-500/15 text-blue-300",
  shown: "bg-ok/15 text-ok",
  held: "bg-warn/15 text-warn",
  rejected: "bg-red-500/15 text-red-300",
  skipped: "bg-line text-muted",
  paid: "bg-blue-500/15 text-blue-300",
  refunded: "bg-line text-muted",
  disputed: "bg-red-500/15 text-red-300",
};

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

  if (!me || !me.urls) return <p className="p-8 text-muted">Loading…</p>;

  const held = tips.filter((t) => t.status === "held");
  const payoutsActive = me.payout?.status === "active";

  return (
    <>
      <DashboardNav handle={me.creator.handle!} tipUrl={me.urls.tipPage} />
      <main className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {!payoutsActive && <PayoutSetup me={me} onDone={reload} />}

          <div className="grid grid-cols-3 gap-3">
            <Stat label="Today" value={stats ? formatMoney(stats.today.grossMinor) : "—"} sub={stats ? `${stats.today.count} tips` : ""} />
            <Stat label="All time" value={stats ? formatMoney(stats.allTime.grossMinor) : "—"} sub={stats ? `${stats.allTime.count} tips` : ""} />
            <Stat label="Awaiting review" value={String(stats?.heldCount ?? "—")} sub="held messages" highlight={!!stats?.heldCount} />
          </div>

          {held.length > 0 && (
            <Card title={`🛡️ Held for review (${held.length})`}>
              <ul className="divide-y divide-line">
                {held.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-start gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {t.name} <span className="text-brand-2">{formatMoney(t.amountMinor)}</span>
                        <span className="ml-2 text-xs text-warn">{t.flags.join(", ")}</span>
                      </p>
                      <p className="text-sm break-words">{t.message}</p>
                      {t.rawMessage !== t.message && <p className="text-xs break-words text-muted">Original: {t.rawMessage}</p>}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ok" className="px-3 py-1.5" onClick={() => api("POST", `/api/me/tips/${t.id}/approve`).then(refresh)}>
                        Show
                      </Button>
                      <Button variant="ghost" className="px-3 py-1.5" onClick={() => api("POST", `/api/me/tips/${t.id}/reject`).then(refresh)}>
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
              <p className="py-6 text-center text-sm text-muted">
                No tips yet. Open your{" "}
                <a className="text-brand underline" href={me.urls.tipPage} target="_blank" rel="noreferrer">
                  tip page
                </a>{" "}
                to try it.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {tips.map((t) => (
                  <li key={t.id} className="flex items-start gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-semibold">{t.name}</span>{" "}
                        <span className="font-semibold text-brand-2">{formatMoney(t.amountMinor)}</span>
                        <span className="ml-2 text-xs text-muted">
                          {new Date(t.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          {t.source ? ` · ${t.source}` : ""}
                        </span>
                      </p>
                      {t.message && <p className="text-sm break-words text-muted">{t.message}</p>}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[t.status] ?? ""}`}>{t.status}</span>
                    {["shown", "skipped", "rejected"].includes(t.status) && (
                      <button
                        title="Show again"
                        className="shrink-0 text-sm text-muted hover:text-ink"
                        onClick={() => api("POST", `/api/me/tips/${t.id}/${t.status === "rejected" ? "approve" : "replay"}`).then(refresh)}
                      >
                        ↻
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <ObsCard me={me} status={overlay} onChange={refresh} onRotated={reload} />
          <QrCard url={me.urls.tipPage} handle={me.creator.handle!} />
        </aside>
      </main>
    </>
  );
}

function Stat({ label, value, sub, highlight }: { label: string; value: string; sub: string; highlight?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? "border-warn/50 bg-warn/5" : "border-line bg-panel"}`}>
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold sm:text-2xl">{value}</p>
      <p className="text-xs text-muted">{sub}</p>
    </div>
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
    <Card title="💸 Set up payouts to start receiving tips" className="border-brand/40">
      {me.paymentProvider === "mock" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            You&apos;re running in <b>test mode</b> (mock payments). Activate test payouts to try the full flow, no KYC needed.
          </p>
          <Button onClick={submit}>Activate test payouts</Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Tips are split automatically by Razorpay Route: {(100 - me.platformFeeBps / 100).toFixed(1)}% goes straight to your bank. Paste
            your Razorpay linked account id (created after KYC).
          </p>
          <div className="flex gap-2">
            <Input placeholder="acc_XXXXXXXXXXXX" value={acc} onChange={(e) => setAcc(e.target.value.trim())} />
            <Button onClick={submit}>Save</Button>
          </div>
        </div>
      )}
      <div className="mt-3">
        <ErrorText>{error}</ErrorText>
      </div>
    </Card>
  );
}

function ObsCard({ me, status, onChange, onRotated }: { me: Me; status: OverlayStatus | null; onChange: () => void; onRotated: () => void }) {
  const connected = (status?.overlaysConnected ?? 0) > 0;
  const control = (action: string) => api("POST", "/api/me/overlay/control", { action }).then(onChange);
  return (
    <Card
      title="🎥 OBS setup"
      action={
        <span className={`flex items-center gap-1.5 text-xs font-medium ${connected ? "text-ok" : "text-muted"}`}>
          <span className={`h-2 w-2 rounded-full ${connected ? "bg-ok" : "bg-line"}`} />
          {connected ? `Overlay connected${status!.overlaysConnected > 1 ? ` (${status!.overlaysConnected})` : ""}` : "Overlay offline"}
        </span>
      }
    >
      <ol className="mb-4 list-decimal space-y-1 pl-4 text-xs text-muted">
        <li>OBS → Sources → + → Browser</li>
        <li>Paste a URL below. Width 1920, height 1080 (QR widget: 400 × 520)</li>
        <li>Tick “Control audio via OBS” to hear alert sounds</li>
      </ol>
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-xs font-medium">Alerts overlay</p>
          <CopyField value={me.urls!.alertsOverlay} secret />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium">QR widget</p>
          <CopyField value={me.urls!.widgetOverlay} secret />
        </div>
        <p className="text-xs text-warn">Keep these URLs private. Don&apos;t show them on stream.</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={() => api("POST", "/api/me/overlay/test-alert").then(onChange)}>
          Send test alert
        </Button>
        <Button variant="ghost" onClick={() => control("skip")} disabled={!status?.showing}>
          Skip current
        </Button>
        {status?.paused ? (
          <Button variant="ok" onClick={() => control("resume")}>
            ▶ Resume alerts
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => control("pause")}>
            ⏸ Pause alerts
          </Button>
        )}
        <Button
          variant="ghost"
          onClick={async () => {
            if (!confirm("Generate new overlay URLs? The old ones stop working immediately, so you'll need to update OBS.")) return;
            await api("POST", "/api/me/overlay/rotate");
            onRotated();
          }}
        >
          Rotate URLs
        </Button>
      </div>
    </Card>
  );
}

function QrCard({ url, handle }: { url: string; handle: string }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    void QRCode.toDataURL(url, { width: 1024, margin: 2 }).then(setQr);
  }, [url]);
  return (
    <Card title="📱 Your QR & link">
      <div className="space-y-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr && <img src={qr} alt="Tip page QR code" className="mx-auto w-48 rounded-xl bg-white" />}
        <CopyField value={url} />
        <p className="text-xs text-muted">
          Pin this in your live chat: <span className="text-ink">Support me 👉 {url.replace(/^https?:\/\//, "")}</span>. Add{" "}
          <code>?src=yt</code> or <code>?src=twitch</code> to see which platform tips come from.
        </p>
        {qr && (
          <a download={`ownstream-${handle}-qr.png`} href={qr} className="block text-center text-sm font-semibold text-brand hover:underline">
            Download QR (PNG)
          </a>
        )}
      </div>
    </Card>
  );
}
