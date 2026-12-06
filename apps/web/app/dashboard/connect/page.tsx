"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { GUIDES } from "@/lib/guides";
import { useMe } from "@/lib/me";
import { ConnectStatus } from "@/components/connect-kit";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { Button, Card, CopyField } from "@/components/ui";

/** Setup hub: connection status, one guide per streaming app, the overlay links, and link rotation. */
export default function Connect() {
  const { me, reload } = useMe();
  if (!me || !me.urls) return <DashboardLoading />;

  return (
    <DashboardShell me={me}>
      <PageBody narrow>
        <PageHeader
          title="How to connect"
          description="ownStream runs inside your streaming app as a browser source. Pick your app for a step-by-step guide."
        />

        <ConnectStatus />

        <h2 className="mt-10 mb-3 text-sm font-medium text-ink">Choose your streaming app</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {GUIDES.map((g) => (
            <li key={g.slug}>
              <Link
                href={`/dashboard/connect/${g.slug}`}
                className="group flex h-full items-center gap-4 rounded-2xl border border-line bg-panel/70 p-4 transition hover:border-line-strong hover:bg-white/[0.03]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-white/[0.04] text-sm font-semibold text-ink">
                  {g.name[0]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-ink">{g.name}</span>
                  <span className="block text-xs text-muted">{g.short}</span>
                </span>
                <span className="text-muted transition group-hover:translate-x-0.5 group-hover:text-ink">→</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">
          Using something else (vMix, Twitch Studio, PRISM)? Add a browser or web source with the links below at 1920 × 1080.
        </p>

        <Card title="Your overlay links" subtitle="The same two links work in every app. Keep them private." className="mt-10">
          <div className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs text-muted">Alerts · 1920 × 1080</p>
              <CopyField value={me.urls.alertsOverlay} secret />
            </div>
            <div>
              <p className="mb-1.5 text-xs text-muted">QR widget · 400 × 520</p>
              <CopyField value={me.urls.widgetOverlay} secret />
            </div>
          </div>
        </Card>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-panel/70 p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-medium text-ink">Overlay links leaked?</h2>
            <p className="mt-0.5 text-xs text-muted">Generate new ones. The old links stop working immediately, so update your app after.</p>
          </div>
          <Button
            variant="danger"
            className="text-xs"
            onClick={async () => {
              if (!confirm("Generate new overlay URLs? The old ones stop working immediately, so you'll need to update your streaming app.")) return;
              await api("POST", "/api/me/overlay/rotate");
              await reload();
            }}
          >
            Rotate links
          </Button>
        </div>
      </PageBody>
    </DashboardShell>
  );
}
