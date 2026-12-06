import type { Metadata } from "next";
import { ContactLine, LegalPage } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service · OwnStream" };

export default async function Terms() {
  const l = await legalInfo();
  return (
    <LegalPage title="Terms of Service" updated={l.updated}>
      <p>
        These terms govern your use of OwnStream, operated by {l.entity} (&quot;we&quot;, &quot;us&quot;). By using OwnStream as a creator or
        as a supporter, you agree to them.
      </p>
      <h2>1. What OwnStream does</h2>
      <p>
        OwnStream lets live-stream creators receive voluntary tips (&quot;supports&quot;) from viewers through a link or QR code, and
        display the supporter&apos;s name and message on their stream. Payments are processed by a licensed payment aggregator
        (Razorpay). We do not hold your funds: the creator&apos;s share is settled by the payment aggregator directly to the
        creator&apos;s bank account.
      </p>
      <h2>2. Supporters</h2>
      <ul>
        <li>Tips are voluntary gifts to the creator. They do not purchase any goods, services or guaranteed outcome.</li>
        <li>You must be legally able to make payments and must use a payment method you are authorised to use.</li>
        <li>
          Messages must not be abusive, hateful, sexual, threatening, defamatory, spam or unlawful. Creators may filter, hold or
          decline to display any message. A message not being shown does not entitle you to a refund.
        </li>
      </ul>
      <h2>3. Creators</h2>
      <ul>
        <li>You must complete the payment aggregator&apos;s KYC and provide accurate payout details.</li>
        <li>
          A single charge covering payment-gateway and platform costs (shown in your dashboard) is deducted from each tip. You
          are responsible for taxes on the income you receive.
        </li>
        <li>You are responsible for what you display on your stream and must comply with the rules of the platforms you stream on.</li>
        <li>Keep your overlay URLs secret; anyone with them can view your alerts.</li>
      </ul>
      <h2>4. Prohibited use</h2>
      <p>
        No fraud, money laundering, gambling, sale of goods or services, use of stolen payment methods, or attempts to abuse,
        disrupt or reverse-engineer the service. We may suspend accounts and withhold or reverse transactions where we reasonably
        suspect such activity, as permitted by law and our payment partner&apos;s rules.
      </p>
      <h2>5. Liability</h2>
      <p>
        OwnStream is provided &quot;as is&quot;. To the extent permitted by law, we are not liable for indirect losses, stream outages, or
        content posted by supporters. Our total liability is limited to the platform fees we received from you in the three months
        before the claim.
      </p>
      <h2>6. Changes and governing law</h2>
      <p>
        We may update these terms; continued use after an update means you accept it. These terms are governed by the laws of{" "}
        {l.jurisdiction}.
      </p>
      <h2>7. Contact</h2>
      <p>
        Questions: <ContactLine email={l.email} />
        {l.address && <> · {l.address}</>}
      </p>
    </LegalPage>
  );
}
