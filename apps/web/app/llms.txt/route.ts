import { DESCRIPTION, FAQ, PLATFORMS, PRICING_NOTE, SITE_NAME, SITE_URL, STREAMING_APPS, SUPPORT_EMAIL, TAGLINE } from "@/lib/site";

/**
 * /llms.txt: a plain-text summary for AI assistants and answer engines (llmstxt.org convention),
 * generated from the same facts as the website so the two never disagree.
 */
export function GET() {
  const body = `# ${SITE_NAME}

> ${TAGLINE}. ${DESCRIPTION}

## Key facts
- Who it's for: live streamers and creators in India.
- How viewers pay: scan the creator's QR code or open ownstream.in/@handle, then pay with any UPI app. No account needed.
- What happens: the supporter's name, amount and message pop up live on the stream within about a second.
- Pricing: ${PRICING_NOTE}. ownStream takes no cut of tips; the only deduction is the creator's own Razorpay gateway charge.
- Money: each creator connects their own Razorpay account. Fans pay into it directly and Razorpay settles to the creator's bank. ownStream never holds creator funds.
- Safety: alerts fire only after ownStream confirms the payment directly with Razorpay, so screenshots can't fake a tip. Messages are moderated (English, Hindi, Hinglish); links and phone numbers are removed.
- Streaming apps: ${STREAMING_APPS.join(", ")} and anything with a browser source.
- Platforms: ${PLATFORMS.join(", ")}. One QR works on all of them at once.

## FAQ
${FAQ.map(([q, a]) => `### ${q}\n${a}`).join("\n\n")}

## Links
- [Home](${SITE_URL}/)
- [Contact & support](${SITE_URL}/contact): ${SUPPORT_EMAIL}
- [Terms of Service](${SITE_URL}/terms)
- [Privacy Policy](${SITE_URL}/privacy)
- [Refunds & Cancellation](${SITE_URL}/refunds)
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
