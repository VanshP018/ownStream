import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";

export const metadata: Metadata = { title: "Refund & Cancellation Policy · OwnStream" };

export default async function Refunds() {
  const l = await legalInfo();
  return (
    <LegalPage title="Refund & Cancellation Policy" updated={l.updated}>
      <p>
        Tips on OwnStream are voluntary contributions to a creator and are settled to the creator promptly, so they are generally{" "}
        <b>non-refundable</b> and cannot be cancelled once the payment succeeds.
      </p>
      <h2>When we will refund</h2>
      <ul>
        <li>You were charged but the tip was never recorded (for example, a technical failure on our side).</li>
        <li>You were charged more than once for the same tip.</li>
        <li>The payment was unauthorised (for example, made with a stolen card or account).</li>
      </ul>
      <h2>Money debited but payment shows as failed</h2>
      <p>
        If your bank or UPI app debited you but the tip shows as failed or expired, the amount is automatically reversed by your
        bank / the payment network, usually within 5–7 working days. If it isn&apos;t, contact us with the transaction reference.
      </p>
      <h2>How to request a refund</h2>
      <p>
        Email <ContactLine email={l.email} /> within 7 days of the payment with the amount, date, creator handle and the UPI/bank
        reference. Approved refunds are processed to the original payment method within 5–7 working days.
      </p>
      <h2>Messages that are not shown</h2>
      <p>
        Creators can moderate messages. A message being held, hidden or not displayed is not a reason for a refund; the tip still
        reaches the creator.
      </p>
    </LegalPage>
  );
}
