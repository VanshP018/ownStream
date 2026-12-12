"use client";

import Link from "next/link";
import { useState } from "react";
import { connectRazorpaySchema } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe, type PaymentsConnection } from "@/lib/me";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { Button, Card, CopyField, ErrorText, Field, Input } from "@/components/ui";

const RAZORPAY_DASHBOARD = "https://dashboard.razorpay.com/";
const WEBHOOK_EVENTS = ["payment.captured", "payment.failed", "refund.processed", "payment.dispute.created"];

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Connect the creator's own Razorpay account. Fans pay the creator directly; Razorpay settles to the
 * creator's bank. ownStream only uses the keys to create orders and confirm payments for alerts.
 */
export default function Payments() {
  const { me, reload } = useMe();
  const [editing, setEditing] = useState(false);
  if (!me || !me.urls) return <DashboardLoading />;

  const conn = me.payments;
  const showForm = !conn || editing;

  return (
    <DashboardShell me={me}>
      <PageBody narrow>
        <PageHeader
          title="Payments"
          description="Tips are paid straight into your own Razorpay account and settled to your bank by Razorpay. ownStream never touches your money."
        />

        {conn && !editing && <Connected conn={conn} onChange={() => setEditing(true)} onDisconnected={reload} />}

        {showForm && (
          <ConnectForm
            reconnecting={!!conn}
            allowMock={me.availableGateways.includes("mock")}
            onCancel={conn ? () => setEditing(false) : undefined}
            onConnected={async () => {
              setEditing(false);
              await reload();
            }}
          />
        )}

        {conn && <WebhookCard conn={conn} />}

        <Card title="Showing alerts on stream" className="mt-6">
          <p className="text-sm text-muted">
            Every tip paid into your account is checked with Razorpay, then appears on your stream. Add your alerts overlay to OBS (or any
            streaming app) as a browser source:
          </p>
          <div className="mt-4">
            <CopyField value={me.urls.alertsOverlay} secret />
          </div>
          <p className="mt-3 text-xs text-muted">
            Step-by-step guides for OBS, Streamlabs and more are on the{" "}
            <Link href="/dashboard/connect" className="text-brand-2 hover:underline">
              How to connect
            </Link>{" "}
            page.
          </p>
        </Card>

        <Card title="Refunds" className="mt-6">
          <p className="text-sm text-muted">
            Tips are paid to you, so refunds come from you too. If a fan was charged twice or paid by mistake, refund it from your
            Razorpay Dashboard → Transactions → Payments. With the webhook set up, the tip is marked refunded here automatically. See
            our{" "}
            <Link href="/refunds" className="text-brand-2 hover:underline">
              refund policy
            </Link>
            .
          </p>
        </Card>
      </PageBody>
    </DashboardShell>
  );
}

function Connected({ conn, onChange, onDisconnected }: { conn: PaymentsConnection; onChange: () => void; onDisconnected: () => void }) {
  const [busy, setBusy] = useState(false);
  const mock = conn.provider === "mock";
  return (
    <div className="mb-6 rounded-2xl border border-line bg-panel/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm text-ink">
            <span className="h-2 w-2 rounded-full bg-ok" aria-hidden="true" />
            {mock ? "Simulated payments connected" : "Razorpay connected"}
          </p>
          <p className="mt-1 font-mono text-xs text-muted">{mock ? "No real money moves" : conn.keyId}</p>
          <p className="mt-1 text-xs text-faint">Connected {when(conn.connectedAt)}</p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[11px] tracking-wide uppercase ${
            conn.mode === "live" ? "border-ok/30 bg-ok/10 text-ok" : "border-amber-300/30 bg-amber-300/10 text-amber-200"
          }`}
        >
          {conn.mode === "live" ? "Live" : "Test mode"}
        </span>
      </div>
      {conn.mode === "test" && !mock && (
        <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-300/5 px-3.5 py-2.5 text-xs text-amber-100/90">
          These are Razorpay test keys: fans can only pay with test cards and no real money arrives. Your tip page says so. Switch to your live
          keys when you&apos;re ready.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="ghost" className="text-xs" onClick={onChange}>
          Change keys
        </Button>
        <Button
          variant="danger"
          className="text-xs"
          disabled={busy}
          onClick={async () => {
            if (!confirm("Disconnect? Your tip page stops taking tips until you connect again, and ownStream forgets your keys.")) return;
            setBusy(true);
            try {
              await api("DELETE", "/api/me/payments");
              onDisconnected();
            } finally {
              setBusy(false);
            }
          }}
        >
          Disconnect
        </Button>
      </div>
    </div>
  );
}

function ConnectForm({
  reconnecting,
  allowMock,
  onCancel,
  onConnected,
}: {
  reconnecting: boolean;
  allowMock: boolean;
  onCancel?: () => void;
  onConnected: () => Promise<void>;
}) {
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connect = async (body: unknown) => {
    setBusy(true);
    setError("");
    try {
      await api("PUT", "/api/me/payments", body);
      setKeySecret("");
      await onConnected();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={reconnecting ? "Change your Razorpay keys" : "Connect your Razorpay account"}
      subtitle="Takes 2 minutes. You need a Razorpay account (individuals can sign up with just a PAN)."
      className="mb-6"
    >
      <ol className="mb-5 list-decimal space-y-1.5 pl-5 text-sm text-muted">
        <li>
          Open{" "}
          <a href={RAZORPAY_DASHBOARD} target="_blank" rel="noreferrer" className="text-brand-2 hover:underline">
            Razorpay Dashboard → Account &amp; Settings → API Keys
          </a>
          .
        </li>
        <li>Generate a key (use Test mode first if you want to try it out).</li>
        <li>Paste the Key ID and Key Secret below. We check them with Razorpay and store the secret encrypted.</li>
      </ol>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = connectRazorpaySchema.safeParse({ provider: "razorpay", keyId, keySecret });
          if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check your keys");
          void connect(parsed.data);
        }}
      >
        <Field label="Key ID">
          <Input value={keyId} onChange={(e) => setKeyId(e.target.value)} placeholder="rzp_live_XXXXXXXXXXXXXX" autoComplete="off" spellCheck={false} />
        </Field>
        <Field label="Key Secret" hint="Only used to create orders and confirm payments. Never shown again.">
          <Input
            type="password"
            value={keySecret}
            onChange={(e) => setKeySecret(e.target.value)}
            autoComplete="new-password"
            spellCheck={false}
          />
        </Field>
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="ember" disabled={busy || !keyId || !keySecret}>
            {busy ? "Checking with Razorpay…" : "Connect Razorpay"}
          </Button>
          {onCancel && (
            <Button type="button" variant="ghost" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
          )}
        </div>
      </form>
      {allowMock && (
        <div className="mt-6 border-t border-line pt-5">
          <p className="text-xs text-muted">No Razorpay account yet? On this server you can try everything with simulated payments.</p>
          <Button variant="ghost" className="mt-3 text-xs" disabled={busy} onClick={() => void connect({ provider: "mock" })}>
            Use simulated payments
          </Button>
        </div>
      )}
    </Card>
  );
}

function WebhookCard({ conn }: { conn: PaymentsConnection }) {
  if (conn.provider === "mock") return null;
  const seen = conn.webhook.lastSeenAt;
  return (
    <Card
      title="Instant alerts, even if a fan closes the page (optional)"
      subtitle={
        seen
          ? `Webhook working. Last event ${when(seen)}.`
          : "Without this, a tip still shows when the fan's checkout finishes, or within about 2 minutes if they close the page early."
      }
      className="mt-6"
    >
      <ol className="mb-4 list-decimal space-y-1.5 pl-5 text-sm text-muted">
        <li>
          Open{" "}
          <a href={RAZORPAY_DASHBOARD} target="_blank" rel="noreferrer" className="text-brand-2 hover:underline">
            Razorpay Dashboard → Webhooks
          </a>{" "}
          and add a new webhook.
        </li>
        <li>Paste this URL and secret, and tick these events: {WEBHOOK_EVENTS.join(", ")}.</li>
      </ol>
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-xs text-muted">Webhook URL</p>
          <CopyField value={conn.webhook.url} />
        </div>
        <div>
          <p className="mb-1.5 text-xs text-muted">Secret</p>
          <CopyField value={conn.webhook.secret} secret />
        </div>
      </div>
      <p className="mt-3 text-xs text-faint">Refunds and disputes only reach ownStream through this webhook.</p>
    </Card>
  );
}
