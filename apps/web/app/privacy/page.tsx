import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy · OwnStream" };

export default async function Privacy() {
  const l = await legalInfo();
  return (
    <LegalPage title="Privacy Policy" updated={l.updated}>
      <p>This policy explains what {l.entity} collects when you use OwnStream and why.</p>
      <h2>What we collect</h2>
      <ul>
        <li>
          <b>Supporters:</b> the name and message you enter (shown on the creator&apos;s stream), the amount, an optional email for
          your receipt, and technical data such as IP address for fraud prevention. We do <b>not</b> receive or store your card,
          UPI or bank details; those are handled by our payment partner Razorpay.
        </li>
        <li>
          <b>Creators:</b> email address, channel name and handle, settings, payout account reference from Razorpay, and tip
          history.
        </li>
      </ul>
      <h2>How we use it</h2>
      <ul>
        <li>To process and confirm tips, display messages on stream, and show creators their tip history.</li>
        <li>To prevent fraud and abuse (rate limiting, bot checks via Cloudflare Turnstile, moderation).</li>
        <li>To meet legal, tax and accounting obligations, and to resolve disputes and chargebacks.</li>
      </ul>
      <h2>Sharing</h2>
      <p>
        Your name and message are shown publicly on the creator&apos;s live stream. The creator sees your tip details. We share data
        with service providers only as needed: Razorpay (payments), Cloudflare (bot protection), our email provider (login codes),
        hosting and error monitoring. We do not sell personal data.
      </p>
      <h2>Retention</h2>
      <p>
        Transaction records are kept as long as required by law (generally up to 8 years for financial records in India). Login
        codes and expired sessions are deleted automatically.
      </p>
      <h2>Your rights</h2>
      <p>
        You can ask us to access, correct or delete your personal data, subject to legal retention requirements, by writing to{" "}
        <ContactLine email={l.email} />.
      </p>
      {l.grievanceOfficer && (
        <>
          <h2>Grievance officer</h2>
          <p>{l.grievanceOfficer}</p>
        </>
      )}
    </LegalPage>
  );
}
