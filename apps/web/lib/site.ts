/**
 * Single source of truth for public facts about ownStream: page metadata, JSON-LD structured data,
 * the homepage FAQ and /llms.txt all read from here, so search and answer engines see one consistent story.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ownstream.in").replace(/\/$/, "");
export const SITE_NAME = "ownStream";
export const SUPPORT_EMAIL = "support@ownstream.in";

export const TAGLINE = "Super Chat without the 30% cut";
export const DESCRIPTION =
  "ownStream lets Indian live streamers accept UPI tips with a QR code. Each tip pops up live on stream with the supporter's message, is verified and moderated, and 95% reaches the creator. Works with OBS, Streamlabs, YouTube, Twitch, Instagram Live and more.";

export const FEE_PERCENT = "5%";

export const KEYWORDS = [
  "Super Chat alternative",
  "UPI tips for streamers",
  "live stream donations India",
  "streamer donation alerts",
  "OBS donation alerts",
  "Streamlabs alternative India",
  "YouTube Super Chat alternative",
  "Twitch tips UPI",
  "QR code tips",
  "creator tips India",
];

export const PLATFORMS = ["YouTube Live", "Twitch", "Instagram Live", "Kick", "Facebook Live", "Loco", "Rooter", "Discord"];
export const STREAMING_APPS = ["OBS Studio", "Streamlabs Desktop", "XSplit", "vMix", "Meld Studio"];

/** Written as direct answers so search snippets and AI assistants can quote them as-is. */
export const FAQ: [question: string, answer: string][] = [
  [
    "What is ownStream?",
    "ownStream is a tipping tool for live streamers in India. Viewers scan a QR code on stream, pay with UPI, and their name, amount and message pop up live on the stream, like YouTube Super Chat but on any platform.",
  ],
  [
    "How much does ownStream charge?",
    `A single ${FEE_PERCENT} charge per tip covers payment-gateway and platform costs. There is no monthly fee or setup fee, so creators keep 95% of every tip, compared with about 30% kept by platform Super Chat.`,
  ],
  [
    "How do viewers pay?",
    "Viewers scan your QR code or open your ownstream.in link, pick an amount, add a message and pay with any UPI app such as Google Pay, PhonePe or Paytm. No account or app install is needed.",
  ],
  [
    "When do creators get their money?",
    "Tips are held safely by Cashfree Payments, an RBI-authorised payment aggregator, not by ownStream. Creators can withdraw any time from the Payouts page, and Cashfree pays it to their bank account, usually within 2 working days.",
  ],
  [
    "Which streaming software works?",
    `Anything with a Browser Source: ${STREAMING_APPS.join(", ")} and more. You add one link as a browser source and alerts appear on stream within a second.`,
  ],
  [
    "Is it allowed on YouTube and Twitch?",
    "Third-party tip links are widely used by streamers. You share your own link or QR code. Check each platform's current policies for your channel.",
  ],
  [
    "Can someone fake a tip with a screenshot?",
    "No. Alerts fire only after the payment gateway's cryptographically signed confirmation reaches our server.",
  ],
  [
    "What if a viewer sends something abusive?",
    "The filter masks profanity in English, Hindi and Hinglish and strips links and phone numbers. Flagged messages are held until the creator approves them, and alerts can be paused instantly.",
  ],
];

/** Per-page metadata: its own title, description, canonical URL and social preview (OG image is inherited). */
export function pageMeta({ title, description, path }: { title: string; description: string; path: string }) {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website" as const, siteName: SITE_NAME, locale: "en_IN", title: `${title} · ${SITE_NAME}`, description, url: path },
    twitter: { card: "summary_large_image" as const, title: `${title} · ${SITE_NAME}`, description },
  };
}

/** JSON for a <script type="application/ld+json"> tag, with `<` escaped so content can't break out of the tag. */
export const jsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
