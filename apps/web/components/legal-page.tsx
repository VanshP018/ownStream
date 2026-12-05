import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./footer";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <>
      <main className="mx-auto max-w-3xl px-6 py-12">
        <Link href="/" className="text-sm font-semibold tracking-widest text-brand uppercase">
          OwnStream
        </Link>
        <h1 className="mt-4 text-3xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted">Last updated {updated}</p>
        <div className="mt-8 space-y-4 leading-relaxed text-ink/90 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}

export function ContactLine({ email }: { email: string | null }) {
  return email ? (
    <a className="text-brand underline" href={`mailto:${email}`}>
      {email}
    </a>
  ) : (
    <span className="text-warn">[support email not configured: set SUPPORT_EMAIL]</span>
  );
}
