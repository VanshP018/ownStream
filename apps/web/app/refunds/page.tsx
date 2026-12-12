import type { Metadata } from "next";
import { Clause, LegalPage, SupportEmail } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Refunds & Cancellation",
  description: "How refunds work when tips are paid directly to creators, what happens if money is debited but the payment failed, and how to ask for one.",
  path: "/refunds",
});

export default async function Refunds() {
  const l = await legalInfo();
  return (
    <LegalPage
      slug="refunds"
      title="Refunds & Cancellation"
      updated={l.updated}
      email={l.email}
      intro={
        <p>
          Tips on ownStream are voluntary contributions paid <b className="text-ink">directly to the creator</b>, into the
          creator&apos;s own Razorpay account. ownStream never receives the money, so refunds are made by the creator. Tips are
          generally <b className="text-ink">non-refundable</b> and cannot be cancelled once the payment succeeds.
        </p>
      }
      summary={[
        "A tip can't be cancelled once the payment succeeds.",
        "The money is with the creator, so the creator issues any refund. We'll help you reach them.",
        "Debited but the tip failed? Your bank reverses it automatically, usually in 5–7 working days.",
        "Ask within 7 days of the payment.",
      ]}
    >
      <Clause n={1} title="When a refund is appropriate">
        <ul>
          <li>You were charged but the tip was never recorded (for example, a technical failure).</li>
          <li>You were charged more than once for the same tip.</li>
          <li>The payment was unauthorised (for example, made with a stolen card or account).</li>
        </ul>
        <p>
          Creators agree to handle these cases when they use ownStream. A creator may also choose to refund a tip for any other
          reason.
        </p>
      </Clause>
      <Clause n={2} title="Money debited but payment shows as failed">
        <p>
          If your bank or UPI app debited you but the tip shows as failed or expired, the amount is automatically reversed by your
          bank / the payment network, usually within 5–7 working days. If it isn&apos;t, contact us with the transaction reference.
        </p>
      </Clause>
      <Clause n={3} title="How to request a refund">
        <p>
          Email <SupportEmail email={l.email} /> within 7 days of the payment with the amount, date, creator handle and the UPI/bank
          reference. We confirm the payment and pass your request to the creator, who issues the refund from their Razorpay account.
          Refunds go back to the original payment method, usually within 5–7 working days of being issued. If a creator won&apos;t
          resolve a valid case, you can also raise a dispute with your bank.
        </p>
      </Clause>
      <Clause n={4} title="Messages that are not shown">
        <p>
          Creators can moderate messages. A message being held, hidden or not displayed is not a reason for a refund; the tip still
          reaches the creator.
        </p>
      </Clause>
    </LegalPage>
  );
}
