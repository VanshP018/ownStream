import type { Metadata } from "next";
import { Clause, LegalPage, SupportEmail } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Terms of Service",
  description: "The terms for using ownStream as a creator or a supporter: tips, payments, charges, content rules and liability.",
  path: "/terms",
});

export default async function Terms() {
  const l = await legalInfo();
  return (
    <LegalPage
      slug="terms"
      title="Terms of Service"
      updated={l.updated}
      email={l.email}
      intro={
        <p>
          These terms govern your use of ownStream, operated by {l.entity} (&quot;we&quot;, &quot;us&quot;). By using ownStream as a
          creator or as a supporter, you agree to them.
        </p>
      }
      summary={[
        "Tips are voluntary gifts to a creator. They don't buy any goods, services or outcome.",
        "Payments are processed by Cashfree Payments, a licensed payment aggregator. We never hold your money.",
        "Creators pay one charge per tip covering payment-gateway and platform costs, shown in their dashboard.",
        "Messages must not be abusive or unlawful, and creators can hide any message.",
      ]}
    >
      <Clause n={1} title="What ownStream does">
        <p>
          ownStream lets live-stream creators receive voluntary tips (&quot;supports&quot;) from viewers through a link or QR code, and
          display the supporter&apos;s name and message on their stream. Payments are processed by a licensed payment aggregator
          (Cashfree Payments). We do not hold your funds: the creator&apos;s share is settled by the payment aggregator directly to the
          creator&apos;s bank account.
        </p>
      </Clause>
      <Clause n={2} title="Supporters">
        <ul>
          <li>Tips are voluntary gifts to the creator. They do not purchase any goods, services or guaranteed outcome.</li>
          <li>You must be legally able to make payments and must use a payment method you are authorised to use.</li>
          <li>
            Messages must not be abusive, hateful, sexual, threatening, defamatory, spam or unlawful. Creators may filter, hold or
            decline to display any message. A message not being shown does not entitle you to a refund.
          </li>
        </ul>
      </Clause>
      <Clause n={3} title="Creators">
        <ul>
          <li>You must complete the payment aggregator&apos;s KYC and provide accurate payout details.</li>
          <li>
            A single charge covering payment-gateway and platform costs (shown in your dashboard) is deducted from each tip. You
            are responsible for taxes on the income you receive.
          </li>
          <li>You are responsible for what you display on your stream and must comply with the rules of the platforms you stream on.</li>
          <li>Keep your overlay URLs secret; anyone with them can view your alerts.</li>
        </ul>
      </Clause>
      <Clause n={4} title="Prohibited use">
        <p>
          No fraud, money laundering, gambling, sale of goods or services, use of stolen payment methods, or attempts to abuse,
          disrupt or reverse-engineer the service. We may suspend accounts and withhold or reverse transactions where we reasonably
          suspect such activity, as permitted by law and our payment partner&apos;s rules.
        </p>
      </Clause>
      <Clause n={5} title="Liability">
        <p>
          ownStream is provided &quot;as is&quot;. To the extent permitted by law, we are not liable for indirect losses, stream outages, or
          content posted by supporters. Our total liability is limited to the platform fees we received from you in the three
          months before the claim.
        </p>
      </Clause>
      <Clause n={6} title="Changes and governing law">
        <p>
          We may update these terms; continued use after an update means you accept it. These terms are governed by the laws of{" "}
          {l.jurisdiction}.
        </p>
      </Clause>
      <Clause n={7} title="Contact">
        <p>
          Questions about these terms: <SupportEmail email={l.email} />
          {l.address && <> · {l.address}</>}
        </p>
      </Clause>
    </LegalPage>
  );
}
