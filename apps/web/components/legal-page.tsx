import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./footer";
import { SiteNav } from "./site-nav";

export const SUPPORT_EMAIL_DEFAULT = "support@ownstream.in";

const PAGES = [
  { slug: "terms", href: "/terms", label: "Terms of Service" },
  { slug: "privacy", href: "/privacy", label: "Privacy Policy" },
  { slug: "refunds", href: "/refunds", label: "Refunds & Cancellation" },
  { slug: "contact", href: "/contact", label: "Contact & Support" },
] as const;
export type LegalSlug = (typeof PAGES)[number]["slug"];

/** "2026-12-06" → "6 December 2026" (falls back to the raw string). */
function formatDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

/**
 * Shared layout for the policy and support pages: site header, a side menu across the legal pages,
 * a readable article column with an optional "In short" summary, and a support card at the end.
 */
export function LegalPage({
  slug,
  title,
  updated,
  intro,
  summary,
  email,
  children,
}: {
  slug: LegalSlug;
  title: string;
  updated: string;
  intro?: ReactNode;
  summary?: ReactNode[];
  email: string | null;
  children: ReactNode;
}) {
  return (
    <div className="theme-site min-h-dvh">
      <SiteNav />
      <main className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
          {/* Side menu (a scrollable row on phones) */}
          <nav aria-label="Legal" className="lg:sticky lg:top-24 lg:self-start">
            <p className="mb-3 hidden text-xs font-medium tracking-wider text-faint uppercase lg:block">Legal & support</p>
            <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
              {PAGES.map((p) => {
                const active = p.slug === slug;
                return (
                  <li key={p.slug} className="shrink-0">
                    <Link
                      href={p.href}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-lg px-3 py-2 text-sm whitespace-nowrap transition ${active ? "bg-ink/[0.06] text-ink" : "text-muted hover:bg-ink/[0.03] hover:text-ink"}`}
                    >
                      {p.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <article className="min-w-0 max-w-[720px]">
            <header className="border-b border-line pb-8">
              <h1 className="text-3xl font-medium tracking-tight text-ink sm:text-4xl">{title}</h1>
              {slug !== "contact" && <p className="mt-3 text-sm text-faint">Last updated {formatDate(updated)}</p>}
              {intro && <div className="mt-5 text-base leading-relaxed text-muted">{intro}</div>}
            </header>

            {summary && summary.length > 0 && (
              <section aria-label="In short" className="mt-8 rounded-2xl border border-line bg-panel/70 p-5 sm:p-6">
                <h2 className="text-sm font-medium text-ink">In short</h2>
                <ul className="mt-3 space-y-2">
                  {summary.map((s, i) => (
                    <li key={i} className="flex gap-3 text-sm leading-relaxed text-muted">
                      <span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-brand" />
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="legal-prose mt-4">{children}</div>

            {slug !== "contact" && (
              <aside className="mt-14 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-panel/70 p-5 sm:p-6">
                <div>
                  <p className="text-sm text-ink">Questions about this policy?</p>
                  <p className="mt-0.5 text-sm text-muted">
                    Write to us at <SupportEmail email={email} />
                  </p>
                </div>
                <Link
                  href="/contact"
                  className="rounded-full border border-line-strong px-4 py-2 text-sm text-ink transition hover:bg-ink/[0.04]"
                >
                  Contact support
                </Link>
              </aside>
            )}
          </article>
        </div>
      </main>
      <Footer />
    </div>
  );
}

/** A numbered policy section. */
export function Clause({ n, title, children }: { n?: number; title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-8 last:border-0">
      <h2 className="flex items-baseline gap-3 text-lg font-medium tracking-tight text-ink">
        {n !== undefined && <span className="text-sm text-faint tabular-nums">{String(n).padStart(2, "0")}</span>}
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-muted">{children}</div>
    </section>
  );
}

export function SupportEmail({ email }: { email: string | null }) {
  const e = email || SUPPORT_EMAIL_DEFAULT;
  return (
    <a className="text-ink underline decoration-line-strong underline-offset-4 transition hover:decoration-ink" href={`mailto:${e}`}>
      {e}
    </a>
  );
}

/** Back-compat name used by older pages. */
export const ContactLine = SupportEmail;
