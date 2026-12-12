import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, SUPPORT_EMAIL_DEFAULT } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Contact & Support",
  description: "Get help with a tip, payment, refund or your ownStream account. Email support@ownstream.in.",
  path: "/contact",
});

export default async function Contact() {
  const l = await legalInfo();
  const email = l.email || SUPPORT_EMAIL_DEFAULT;
  return (
    <LegalPage
      slug="contact"
      title="Contact & Support"
      updated={l.updated}
      email={email}
      intro={<p>Questions about a tip, connecting Razorpay, your account or our policies? We&apos;re here to help.</p>}
    >
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <a
          href={`mailto:${email}`}
          className="group rounded-2xl border border-line bg-panel/70 p-5 transition hover:border-line-strong sm:col-span-2 sm:p-6"
        >
          <p className="text-sm text-muted">Email support</p>
          <p className="mt-1 text-xl font-medium tracking-tight text-ink sm:text-2xl">{email}</p>
          <p className="mt-2 text-sm text-muted">For supporters and creators: payments, refunds, connecting Razorpay, your account and these policies.</p>
          <span className="mt-4 inline-block text-sm text-ink transition group-hover:translate-x-0.5">Write to us →</span>
        </a>

        <div className="rounded-2xl border border-line bg-panel/70 p-5 sm:p-6">
          <h2 className="text-sm font-medium text-ink">Reporting a payment issue?</h2>
          <p className="mt-1 text-sm text-muted">Include these so we can find it quickly:</p>
          <ul className="plain mt-3 space-y-1.5 text-sm text-muted">
            {["Amount and date of the payment", "The creator's handle (ownstream.in/@…)", "Your UPI or bank reference (UTR)"].map((x) => (
              <li key={x} className="flex gap-2.5">
                <span aria-hidden className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-brand" />
                {x}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-line bg-panel/70 p-5 sm:p-6">
          <h2 className="text-sm font-medium text-ink">Refund or failed payment</h2>
          <p className="mt-1 text-sm text-muted">
            Money debited but the tip failed? It&apos;s usually reversed automatically within 5–7 working days.
          </p>
          <Link href="/refunds" className="mt-3 inline-block text-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            Read the refund policy
          </Link>
        </div>
      </div>

      <section className="mt-10 border-t border-line pt-8">
        <h2 className="text-lg font-medium tracking-tight text-ink">Business details</h2>
        <dl className="mt-4 divide-y divide-line rounded-2xl border border-line">
          {[
            ["Business name", l.entity],
            ["Email", email],
            ["Phone", l.phone],
            ["Address", l.address],
            ["Grievance officer", l.grievanceOfficer],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="grid gap-1 px-5 py-3.5 sm:grid-cols-[180px_1fr] sm:gap-4">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="text-sm text-ink">{v}</dd>
              </div>
            ))}
        </dl>
      </section>
    </LegalPage>
  );
}
