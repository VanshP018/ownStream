"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@ownstream/shared";
import { api } from "@/lib/api";
import { useMe } from "@/lib/me";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { IconDownload } from "@/components/icons";
import { downloadQrPng, StyledQr } from "@/components/styled-qr";
import { Card, CopyField, Input } from "@/components/ui";

type SourceStat = { source: string; count: number; grossMinor: number };

/** Platforms with a ready-made tracked link. `src` must match the tip API's /^[a-z0-9_-]{1,16}$/. */
const PLATFORMS = [
  { src: "yt", name: "YouTube Live", tint: "#ff3b30" },
  { src: "twitch", name: "Twitch", tint: "#9147ff" },
  { src: "ig", name: "Instagram Live", tint: "#e1306c" },
  { src: "kick", name: "Kick", tint: "#53fc18" },
  { src: "fb", name: "Facebook Live", tint: "#1877f2" },
  { src: "loco", name: "Loco", tint: "#ff7a3d" },
  { src: "rooter", name: "Rooter", tint: "#ffc46b" },
  { src: "discord", name: "Discord", tint: "#5865f2" },
] as const;

const KNOWN = new Set<string>([...PLATFORMS.map((p) => p.src), "direct"]);
const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 16);

export default function Channels() {
  const { me } = useMe();
  const [stats, setStats] = useState<Record<string, SourceStat>>({});
  const [custom, setCustom] = useState("");

  useEffect(() => {
    if (!me) return;
    api<{ sources: SourceStat[] }>("GET", "/api/me/stats/sources")
      .then((r) => setStats(Object.fromEntries(r.sources.map((s) => [s.source, s]))))
      .catch(() => {});
  }, [me]);

  if (!me || !me.urls) return <DashboardLoading label="Loading channels…" />;

  const base = me.urls.tipPage;
  const link = (src: string) => `${base}?src=${src}`;
  const slug = slugify(custom);
  const totalCount = Object.values(stats).reduce((n, s) => n + s.count, 0);
  const otherSources = Object.values(stats).filter((s) => !KNOWN.has(s.source));
  const best = Object.values(stats).sort((a, b) => b.grossMinor - a.grossMinor)[0];

  return (
    <DashboardShell me={me}>
      <PageBody>
        <PageHeader
          title="Channels"
          description="Your tip page works on every platform. Give each one its own link to see where your tips come from."
        />

        {/* Summary */}
        <div className="mb-8 rounded-2xl border border-line bg-panel/70">
          <div className="grid grid-cols-3 divide-x divide-line">
            <Summary label="Active channels" value={String(Object.keys(stats).filter((s) => s !== "direct").length)} />
            <Summary label="Tips" value={String(totalCount)} />
            <Summary
              label="Top channel"
              value={best ? nameFor(best.source) : "—"}
              sub={best ? `${formatMoney(best.grossMinor)} from ${best.count} tip${best.count === 1 ? "" : "s"}` : "No tips yet"}
            />
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card title="Platforms" subtitle="Pin each link in that platform's chat or description">
            <ul className="divide-y divide-line">
              {PLATFORMS.map((p) => {
                const s = stats[p.src];
                return (
                  <li key={p.src} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="mb-2.5 flex items-center gap-3">
                      <span
                        aria-hidden
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold text-white"
                        style={{ background: `linear-gradient(140deg, ${p.tint}, color-mix(in oklab, ${p.tint} 55%, black))` }}
                      >
                        {p.name[0]}
                      </span>
                      <span className="flex-1 text-sm text-ink">{p.name}</span>
                      {s ? (
                        <span className="text-xs text-ok tabular-nums">
                          {formatMoney(s.grossMinor)} · {s.count} tip{s.count === 1 ? "" : "s"}
                        </span>
                      ) : (
                        <span className="text-xs text-faint">No tips yet</span>
                      )}
                    </div>
                    <CopyField value={link(p.src)} />
                  </li>
                );
              })}
            </ul>
          </Card>

          <div className="space-y-6">
            <QrCard url={base} handle={me.creator.handle ?? "creator"} />
            <Card title="Add a channel" subtitle="A second channel, a Discord server, your bio…">
              <div className="space-y-3">
                <Input placeholder="e.g. clips, telegram, 2nd-channel" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} />
                {slug ? (
                  <>
                    <CopyField value={link(slug)} />
                    <p className="text-xs text-muted">
                      Tips from this link show up as <span className="font-mono text-ink/80">{slug}</span> in your dashboard.
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-muted">Type a name to get a tracked link. Letters, numbers, - and _ only.</p>
                )}
              </div>
            </Card>

            {(otherSources.length > 0 || stats.direct) && (
              <Card title="Other sources" subtitle="Custom links and untracked visits">
                <ul className="divide-y divide-line text-sm">
                  {stats.direct && <SourceRow label="Direct (no ?src)" s={stats.direct} />}
                  {otherSources.map((s) => (
                    <SourceRow key={s.source} label={s.source} s={s} mono />
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      </PageBody>
    </DashboardShell>
  );
}

function nameFor(src: string) {
  if (src === "direct") return "Direct";
  return PLATFORMS.find((p) => p.src === src)?.name ?? src;
}

function Summary({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0 px-4 py-4 sm:px-6 sm:py-5">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 truncate text-xl font-medium text-ink sm:text-2xl">{value}</p>
      {sub && <p className="truncate text-xs text-faint">{sub}</p>}
    </div>
  );
}

function SourceRow({ label, s, mono = false }: { label: string; s: SourceStat; mono?: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className={mono ? "font-mono text-ink/90" : "text-ink/90"}>{label}</span>
      <span className="font-mono text-xs text-muted">
        {formatMoney(s.grossMinor)} · {s.count}
      </span>
    </li>
  );
}

/** Your main tip link as a styled, scannable QR (for stream overlays, posters, bios). */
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
