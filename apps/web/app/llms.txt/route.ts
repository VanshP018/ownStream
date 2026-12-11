import { DESCRIPTION, FAQ, FEE_PERCENT, PLATFORMS, SITE_NAME, SITE_URL, STREAMING_APPS, SUPPORT_EMAIL, TAGLINE } from "@/lib/site";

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
- Pricing: no monthly fee. ${FEE_PERCENT} per tip covers payment-gateway and platform charges; creators keep 95%.
- Money: payments are processed by Cashfree Payments, an RBI-authorised payment aggregator. ownStream never holds creator funds. Creators withdraw to their bank any time; Cashfree usually settles within 2 working days.
- Safety: alerts fire only after a signed payment confirmation, so screenshots can't fake a tip. Messages are moderated (English, Hindi, Hinglish); links and phone numbers are removed.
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
