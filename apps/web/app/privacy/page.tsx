import type { Metadata } from "next";
import { Clause, LegalPage, SupportEmail } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Privacy Policy",
  description: "What ownStream collects when you tip or stream, how it is used and shared, and how to access or delete your data.",
  path: "/privacy",
});

export default async function Privacy() {
  const l = await legalInfo();
  return (
    <LegalPage
      slug="privacy"
      title="Privacy Policy"
      updated={l.updated}
      email={l.email}
      intro={<p>This policy explains what {l.entity} collects when you use ownStream and why.</p>}
      summary={[
        "We never receive your card, UPI or bank details. Razorpay handles those, on the creator's account.",
        "The name and message you send with a tip are shown publicly on the creator's stream.",
        "We don't sell personal data, and share it only with the providers that run the service.",
        "You can ask us to access, correct or delete your data at any time.",
      ]}
    >
      <Clause n={1} title="What we collect">
        <ul>
          <li>
            <b>Supporters:</b> the name and message you enter (shown on the creator&apos;s stream), the amount, an optional email for
            your receipt, and technical data such as IP address for fraud prevention. We do <b>not</b> receive or store your card,
            UPI or bank details. Your payment is processed by Razorpay on the creator&apos;s own Razorpay account, so the creator and
            Razorpay see the payment details you enter there, under Razorpay&apos;s privacy policy.
          </li>
          <li>
            <b>Creators:</b> email address, channel name and handle, settings, tip history, and your Razorpay API Key ID and Key
            Secret. The key secret is stored encrypted, used only to create payment requests and confirm payments on your account,
            and deleted when you disconnect. We never receive your bank details.
          </li>
        </ul>
      </Clause>
      <Clause n={2} title="How we use it">
        <ul>
          <li>To process and confirm tips, display messages on stream, and show creators their tip history.</li>
          <li>To prevent fraud and abuse (rate limiting, bot checks via Cloudflare Turnstile, moderation).</li>
          <li>To meet legal, tax and accounting obligations, and to resolve disputes and chargebacks.</li>
        </ul>
      </Clause>
      <Clause n={3} title="Sharing">
        <p>
          Your name and message are shown publicly on the creator&apos;s live stream. The creator sees your tip details. We share
          data with service providers only as needed: Razorpay (to create and confirm payments on the creator&apos;s account), Cloudflare (bot protection), our email
          provider (login codes), hosting and error monitoring. We do not sell personal data.
        </p>
      </Clause>
      <Clause n={4} title="Retention">
        <p>
          Transaction records are kept as long as required by law (generally up to 8 years for financial records in India). Login
          codes and expired sessions are deleted automatically.
        </p>
      </Clause>
      <Clause n={5} title="Your rights">
        <p>
          You can ask us to access, correct or delete your personal data, subject to legal retention requirements, by writing to{" "}
          <SupportEmail email={l.email} />.
        </p>
      </Clause>
      {l.grievanceOfficer && (
        <Clause n={6} title="Grievance officer">
          <p>{l.grievanceOfficer}</p>
        </Clause>
      )}
    </LegalPage>
  );
}
