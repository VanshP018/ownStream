"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { GUIDES, guideBySlug, type GuideSetting } from "@/lib/guides";
import { useMe } from "@/lib/me";
import { ConnectStatus } from "@/components/connect-kit";
import { DashboardLoading, DashboardShell, PageBody, PageHeader } from "@/components/dashboard-shell";
import { CopyField } from "@/components/ui";

/** Docs-style setup guide for one streaming app (OBS, Streamlabs, XSplit, Meld). */
export default function AppGuide() {
  const { app } = useParams<{ app: string }>();
  const { me } = useMe();
  const guide = guideBySlug(app);

  if (!me || !me.urls) return <DashboardLoading />;

  if (!guide) {
    return (
      <DashboardShell me={me}>
        <PageBody narrow>
          <PageHeader title="Guide not found" description="We don't have a guide for that app yet." />
          <Link href="/dashboard/connect" className="text-sm text-muted hover:text-ink">
            ← All setup guides
          </Link>
        </PageBody>
      </DashboardShell>
    );
  }

  const links = { alerts: me.urls.alertsOverlay, qr: me.urls.widgetOverlay };
  const index = GUIDES.findIndex((g) => g.slug === guide.slug);
  const prev = GUIDES[index - 1];
  const next = GUIDES[index + 1];
  const toc = [
    { id: "before", label: "Before you start" },
    ...guide.steps.map((s, k) => ({ id: `step-${k + 1}`, label: `${k + 1}. ${s.title}` })),
    { id: "check", label: `${guide.steps.length + 1}. Check it works` },
    { id: "troubleshooting", label: "Troubleshooting" },
  ];

  return (
    <DashboardShell me={me}>
      <main className="mx-auto max-w-5xl px-4 pt-20 pb-20 sm:px-6 lg:px-10 lg:pt-12">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 xl:grid-cols-[minmax(0,1fr)_200px]">
          <article className="min-w-0 max-w-2xl">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-sm text-faint">
              <Link href="/dashboard/connect" className="transition hover:text-ink">
                How to connect
              </Link>
              <span aria-hidden>/</span>
              <span className="text-muted">{guide.name}</span>
            </nav>

            <h1 className="title-sheen text-4xl font-light tracking-[-0.035em] sm:text-[2.75rem]">Connect {guide.name}</h1>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Show ownStream tip alerts and your QR code on stream by adding them to {guide.name} as a {guide.sourceName}.
            </p>
            <p className="mt-3 text-sm text-faint">About 5 minutes · {guide.platforms}</p>

            {/* Before you start */}
            <Section id="before" title="Before you start">
              <ul className="space-y-2 text-sm text-muted">
                <Check>{guide.name} is installed and open.</Check>
                <Check>You know which scene you go live with.</Check>
                <Check>This page is open. Your personal links are in the steps below.</Check>
              </ul>
            </Section>

            {/* Steps */}
            {guide.steps.map((s, k) => (
              <Section key={s.title} id={`step-${k + 1}`} title={s.title} step={k + 1}>
                <p className="text-sm leading-relaxed text-muted">{s.body}</p>
                {s.settings && <SettingsTable rows={s.settings} links={links} />}
                {s.note && <Callout>{s.note}</Callout>}
              </Section>
            ))}

            {/* Verify */}
            <Section id="check" title="Check it works" step={guide.steps.length + 1}>
              <p className="mb-4 text-sm leading-relaxed text-muted">
                Click <span className="text-ink">Send test alert</span>. The alert pops up in {guide.name} within a second, and the
                status below turns green.
              </p>
              <ConnectStatus />
            </Section>

            {/* Troubleshooting */}
            <Section id="troubleshooting" title="Troubleshooting">
              <dl className="divide-y divide-line rounded-xl border border-line">
                {guide.troubleshooting.map((t) => (
                  <div key={t.problem} className="px-4 py-3.5">
                    <dt className="text-sm text-ink">{t.problem}</dt>
                    <dd className="mt-0.5 text-sm text-muted">{t.fix}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-sm text-muted">
                Links leaked or not working at all?{" "}
                <Link href="/dashboard/connect" className="text-ink underline-offset-4 hover:underline">
                  Rotate your overlay links
                </Link>
                .
              </p>
            </Section>

            {/* Previous / next */}
            <div className="mt-14 grid gap-3 border-t border-line pt-8 sm:grid-cols-2">
              {prev ? <PagerLink href={`/dashboard/connect/${prev.slug}`} dir="Previous" name={prev.name} /> : <span />}
              {next ? (
                <PagerLink href={`/dashboard/connect/${next.slug}`} dir="Next" name={next.name} right />
              ) : (
                <PagerLink href="/dashboard/connect" dir="Back to" name="All setup guides" right />
              )}
            </div>
          </article>

          <OnThisPage items={toc} />
        </div>
      </main>
    </DashboardShell>
  );
}

function Section({ id, title, step, children }: { id: string; title: string; step?: number; children: ReactNode }) {
  return (
    <section id={id} className="mt-12 scroll-mt-12">
      <h2 className="mb-3 flex items-center gap-3 text-xl font-medium tracking-tight text-ink">
        {step !== undefined && (
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/[0.07] text-sm text-ink tabular-nums">{step}</span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Check({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-white/30" />
      {children}
    </li>
  );
}

/** The exact values to enter, as a two-column table. Links render as copyable fields. */
function SettingsTable({ rows, links }: { rows: GuideSetting[]; links: { alerts: string; qr: string } }) {
  return (
    <div className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
      {rows.map((r) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,1fr)] gap-2 px-4 py-3 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center sm:gap-4">
          <span className="text-sm text-muted">{r.label}</span>
          {r.link ? (
            <CopyField value={links[r.link]} secret />
          ) : (
            <span className="w-fit rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-sm text-ink">{r.value}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function Callout({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 rounded-r-lg border-l-2 border-warn/60 bg-warn/[0.06] px-4 py-2.5 text-sm text-ink/85">
      <span className="font-medium text-warn">Note: </span>
      {children}
    </p>
  );
}

function PagerLink({ href, dir, name, right = false }: { href: string; dir: string; name: string; right?: boolean }) {
  return (
    <Link
      href={href}
      className={`group rounded-xl border border-line px-4 py-3 transition hover:border-line-strong hover:bg-white/[0.02] ${right ? "text-right" : ""}`}
    >
      <span className="block text-xs text-faint">{dir}</span>
      <span className="mt-0.5 block text-sm text-ink">
        {!right && "← "}
        {name}
        {right && " →"}
      </span>
    </Link>
  );
}

/** Sticky table of contents (wide screens) that highlights the section in view. */
function OnThisPage({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const ids = items.map((i) => i.id).join(",");
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-10% 0px -70% 0px" },
    );
    ids.split(",").forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [ids]);

  return (
    <aside className="hidden xl:block">
      <nav aria-label="On this page" className="sticky top-12">
        <p className="mb-3 text-xs font-medium text-ink">On this page</p>
        <ul className="space-y-2 border-l border-line">
          {items.map((i) => (
            <li key={i.id}>
              <a
                href={`#${i.id}`}
                className={`-ml-px block border-l py-0.5 pl-3 text-xs transition ${active === i.id ? "border-ink text-ink" : "border-transparent text-faint hover:text-muted"}`}
              >
                {i.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
