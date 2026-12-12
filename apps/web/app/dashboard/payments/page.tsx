"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useMe, type PaymentsConnection } from "@/lib/me";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { RazorpayConnect } from "@/components/razorpay-connect";
import { Button, CopyField } from "@/components/ui";

const WEBHOOK_EVENTS = ["payment.captured", "payment.failed", "refund.processed", "payment.dispute.created"];
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Payments: the creator's own Razorpay account. Not connected → the guided connect flow, nothing else.
 * Connected → one status card, with the optional extras (webhook, refunds) folded away below.
 */
export default function Payments() {
  const { me, reload } = useMe();
  const [changing, setChanging] = useState(false);
  if (!me || !me.urls) return <DashboardLoading />;

  const conn = me.payments;
  const allowMock = me.availableGateways.includes("mock");
  const onConnected = async () => {
    setChanging(false);
    await reload();
  };

  // ── Not connected (or moving from simulated payments to Razorpay): just the guided flow ──
  if (!conn || (changing && conn.provider === "mock")) {
    return (
      <DashboardShell me={me}>
        <PageBody narrow>
          <PageHeader title="Payments" description="Connect Razorpay to start receiving tips. Fans pay you directly; ownStream never touches your money." />
          <section className="card-site rounded-[1.4rem] p-6 sm:p-8">
            <RazorpayConnect onConnected={onConnected} />
          </section>
          {conn ? (
            <p className="mt-5 text-center text-xs">
              <button type="button" onClick={() => setChanging(false)} className="text-muted hover:text-ink">
                Keep using simulated payments
              </button>
            </p>
          ) : (
            allowMock && <MockLink onDone={reload} />
          )}
        </PageBody>
      </DashboardShell>
    );
  }

  // ── Connected ──
  return (
    <DashboardShell me={me}>
      <PageBody narrow>
        <PageHeader title="Payments" description="Tips go straight to your Razorpay account, and Razorpay settles them to your bank." />

        {changing ? (
          <section className="card-site rounded-[1.4rem] p-6 sm:p-8">
            <RazorpayConnect startAt={2} onConnected={onConnected} onCancel={() => setChanging(false)} />
          </section>
        ) : (
          <StatusCard conn={conn} onChange={() => setChanging(true)} onDisconnected={reload} />
        )}

        <Link
          href="/dashboard/connect"
          className="group mt-3 flex items-center justify-between gap-4 rounded-2xl border border-line bg-panel/50 px-5 py-3.5 text-sm transition hover:border-line-strong"
        >
          <span className="text-muted">Next: add your alerts overlay to OBS so tips show on stream</span>
          <span className="shrink-0 text-brand-2 transition group-hover:translate-x-0.5">Set up →</span>
        </Link>

        {conn.provider === "razorpay" && (
          <div className="mt-10">
            <h2 className="mb-3 text-xs font-medium tracking-[0.12em] text-faint uppercase">More</h2>
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel/50">
              <Disclosure title="Instant alerts webhook" badge={conn.webhook.lastSeenAt ? <Badge tone="ok">Active</Badge> : <Badge>Optional</Badge>}>
                <WebhookSetup conn={conn} />
              </Disclosure>
              <Disclosure title="Refunds">
                <p>
                  Tips are paid to you, so refunds come from you too. If a fan was charged twice or paid by mistake, refund it in your
                  Razorpay Dashboard under Transactions → Payments. With the webhook on, the tip is marked refunded here automatically. See
                  our{" "}
                  <Link href="/refunds" className="text-brand-2 hover:underline">
                    refund policy
                  </Link>
                  .
                </p>
              </Disclosure>
            </div>
          </div>
        )}
      </PageBody>
    </DashboardShell>
  );
}

function StatusCard({ conn, onChange, onDisconnected }: { conn: PaymentsConnection; onChange: () => void; onDisconnected: () => void }) {
  const [busy, setBusy] = useState(false);
  const mock = conn.provider === "mock";
  const disconnect = async () => {
    if (!confirm("Disconnect? Your tip page stops taking tips until you connect again, and ownStream forgets your keys.")) return;
    setBusy(true);
    try {
      await api("DELETE", "/api/me/payments");
      onDisconnected();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-site rounded-[1.4rem] p-6 sm:p-7">
      <div className="flex items-start gap-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ok/15">
          <svg viewBox="0 0 16 16" className="h-5 w-5 text-ok" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-medium text-ink">{mock ? "Simulated payments" : "Razorpay connected"}</p>
            <Badge tone={conn.mode === "live" ? "ok" : "warn"}>{conn.mode === "live" ? "Live" : "Test mode"}</Badge>
          </div>
          <p className="mt-1 truncate font-mono text-xs text-muted">{mock ? "No real money moves" : conn.keyId}</p>
          <p className="mt-0.5 text-xs text-faint">Connected {when(conn.connectedAt)}</p>
        </div>
      </div>

      {conn.mode === "test" && (
        <p className="mt-5 text-xs leading-relaxed text-amber-100/80">
          {mock
            ? "You're trying ownStream with simulated payments. Connect Razorpay when you're ready for real tips."
            : "Test keys: fans can only pay with test cards and no real money arrives. Swap in your live keys when you're ready."}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
        <Button variant={conn.mode === "test" ? "ember" : "ghost"} className="text-xs" onClick={onChange}>
          {mock ? "Connect Razorpay" : conn.mode === "test" ? "Switch to live keys" : "Change keys"}
        </Button>
        <button
          type="button"
          onClick={disconnect}
          disabled={busy}
          className="ml-auto px-2 py-2 text-xs text-muted transition hover:text-red-300 disabled:opacity-40"
        >
          Disconnect
        </button>
      </div>
    </section>
  );
}

function WebhookSetup({ conn }: { conn: PaymentsConnection }) {
  return (
    <div className="space-y-4">
      <p>
        Without it, a tip still shows the moment the fan&apos;s checkout finishes, or within about 2 minutes if they close the page early.
        With it, alerts are instant every time and refunds show up here.
        {conn.webhook.lastSeenAt && ` Last event ${when(conn.webhook.lastSeenAt)}.`}
      </p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>In Razorpay, open Account &amp; Settings → Webhooks → Add new webhook.</li>
        <li>Paste the URL and secret below.</li>
        <li>Tick: {WEBHOOK_EVENTS.join(", ")}.</li>
      </ol>
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-xs text-faint">Webhook URL</p>
          <CopyField value={conn.webhook.url} />
        </div>
        <div>
          <p className="mb-1.5 text-xs text-faint">Secret</p>
          <CopyField value={conn.webhook.secret} secret />
        </div>
      </div>
    </div>
  );
}

function MockLink({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <p className="mt-5 text-center text-xs text-muted">
      Just exploring?{" "}
      <button
        type="button"
        disabled={busy}
        className="text-brand-2 hover:underline disabled:opacity-40"
        onClick={async () => {
          setBusy(true);
          try {
            await api("PUT", "/api/me/payments", { provider: "mock" });
            onDone();
          } finally {
            setBusy(false);
          }
        }}
      >
        Try it with simulated payments
      </button>
    </p>
  );
}

function Disclosure({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 text-sm text-ink transition hover:bg-white/[0.02] [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        {badge}
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-faint transition group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="px-5 pb-5 text-sm leading-relaxed text-muted">{children}</div>
    </details>
  );
}

function Badge({ tone = "neutral", children }: { tone?: "ok" | "warn" | "neutral"; children: ReactNode }) {
  const cls =
    tone === "ok"
      ? "border-ok/30 bg-ok/10 text-ok"
      : tone === "warn"
        ? "border-amber-300/30 bg-amber-300/10 text-amber-200"
        : "border-line bg-white/[0.04] text-faint";
  return <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wide uppercase ${cls}`}>{children}</span>;
}
