/**
 * Single source of truth for public facts about ownStream: page metadata, JSON-LD structured data,
 * the homepage FAQ and /llms.txt all read from here, so search and answer engines see one consistent story.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ownstream.in").replace(/\/$/, "");
export const SITE_NAME = "ownStream";
export const SUPPORT_EMAIL = "support@ownstream.in";

export const TAGLINE = "Super Chat without the 30% cut";
export const DESCRIPTION =
  "ownStream lets Indian live streamers accept UPI tips with a QR code. Tips are paid straight into the creator's own Razorpay account, then pop up live on stream with the supporter's message, verified and moderated. ownStream takes no cut. Works with OBS, Streamlabs, YouTube, Twitch, Instagram Live and more.";

/** ownStream's price. Free while in beta; any future plan is announced with advance notice (see /terms). */
export const PRICING_NOTE = "Free during beta";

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
    "Nothing per tip. ownStream is free during beta and takes no cut of your tips. Fans pay into your own Razorpay account, so the only deduction is Razorpay's standard payment-gateway charge, compared with up to 30% kept by platform Super Chat. If we introduce a paid plan later, it will be a subscription for the software, announced in advance, never a cut of your tips.",
  ],
  [
    "How do viewers pay?",
    "Viewers scan your QR code or open your ownstream.in link, pick an amount, add a message and pay with any UPI app such as Google Pay, PhonePe or Paytm. No account or app install is needed.",
  ],
  [
    "Where does the money go?",
    "Straight to you. You connect your own Razorpay account (individuals can sign up with a PAN), fans pay into it, and Razorpay settles to your bank on its usual schedule. ownStream never holds your money, so there's nothing to withdraw and no payout threshold.",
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
    "No. An alert fires only after our server confirms the payment directly with Razorpay, so a screenshot or a faked page can't trigger one.",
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
