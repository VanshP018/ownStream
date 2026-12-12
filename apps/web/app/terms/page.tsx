import type { Metadata } from "next";
import { Clause, LegalPage, SupportEmail } from "@/components/legal-page";
import { legalInfo } from "@/lib/legal";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Terms of Service",
  description: "The terms for using ownStream as a creator or a supporter: tips paid through creators' own Razorpay accounts, price, content rules and liability.",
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
        "Tips are paid straight into the creator's own Razorpay account. ownStream never receives or holds the money.",
        "ownStream is free during beta and takes no cut of tips. Any paid plan will be announced at least 30 days in advance.",
        "Refunds, chargebacks and taxes on tips are handled by the creator, who received the money.",
        "Messages must not be abusive or unlawful, and creators can hide any message.",
      ]}
    >
      <Clause n={1} title="What ownStream does">
        <p>
          ownStream is software that lets live-stream creators receive voluntary tips (&quot;supports&quot;) from viewers through a link or
          QR code, and display the supporter&apos;s name and message on their stream. Each creator connects their own account with
          Razorpay, a payment gateway. A supporter&apos;s payment goes directly from the supporter to the creator through the
          creator&apos;s Razorpay account, under Razorpay&apos;s terms. ownStream is not a party to that payment and never receives, holds or
          settles the money; we only create the payment request on the creator&apos;s account and confirm with Razorpay that it was paid,
          so the alert can be shown.
        </p>
      </Clause>
      <Clause n={2} title="Supporters">
        <ul>
          <li>Tips are voluntary gifts to the creator. They do not purchase any goods, services or guaranteed outcome.</li>
          <li>Your payment is made to the creator, through the creator&apos;s Razorpay account. Refund requests are decided by the creator.</li>
          <li>You must be legally able to make payments and must use a payment method you are authorised to use.</li>
          <li>
            Messages must not be abusive, hateful, sexual, threatening, defamatory, spam or unlawful. Creators may filter, hold or
            decline to display any message. A message not being shown does not entitle you to a refund.
          </li>
        </ul>
      </Clause>
      <Clause n={3} title="Creators">
        <ul>
          <li>
            To receive tips you must connect your own Razorpay account, complete Razorpay&apos;s KYC and follow Razorpay&apos;s terms. Razorpay
            settles tips to your bank and deducts its own gateway charges; those are between you and Razorpay.
          </li>
          <li>
            You give ownStream your Razorpay API keys so we can create payment requests on your account and check whether they were
            paid. We store the key secret encrypted, use it only for that, and delete it when you disconnect. You can revoke the keys
            in Razorpay at any time.
          </li>
          <li>
            You received the money, so you are responsible for refunds, chargebacks and disputes on tips, and for taxes on the
            income.
          </li>
          <li>You are responsible for what you display on your stream and must comply with the rules of the platforms you stream on.</li>
          <li>Keep your overlay URLs and API keys secret; anyone with your overlay URLs can view your alerts.</li>
        </ul>
      </Clause>
      <Clause n={4} title="Price">
        <p>
          ownStream is free while in beta and does not take any share of tips. We may introduce paid plans for creators later. We will
          tell you by email at least 30 days before any charge applies to you, and you can stop using ownStream before then.
        </p>
      </Clause>
      <Clause n={5} title="Prohibited use">
        <p>
          No fraud, money laundering, gambling, sale of goods or services, use of stolen payment methods, or attempts to abuse,
          disrupt or reverse-engineer the service. We may suspend accounts or stop tips to a creator where we reasonably suspect such
          activity, and may report it to Razorpay or the authorities as permitted by law.
        </p>
      </Clause>
      <Clause n={6} title="Liability">
        <p>
          ownStream is provided &quot;as is&quot;. To the extent permitted by law, we are not liable for indirect losses, stream outages,
          content posted by supporters, or the acts of Razorpay or your bank. Our total liability is limited to the fees (if any) we
          received from you in the three months before the claim.
        </p>
      </Clause>
      <Clause n={7} title="Changes and governing law">
        <p>
          We may update these terms; continued use after an update means you accept it. These terms are governed by the laws of{" "}
          {l.jurisdiction}.
        </p>
      </Clause>
      <Clause n={8} title="Contact">
        <p>
          Questions about these terms: <SupportEmail email={l.email} />
          {l.address && <> · {l.address}</>}
        </p>
      </Clause>
    </LegalPage>
  );
}
