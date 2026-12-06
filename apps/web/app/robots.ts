import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Secret overlay URLs, receipts and private dashboards must never be indexed.
const PRIVATE = ["/overlay/", "/dashboard", "/tip/", "/dev/", "/onboarding", "/login", "/api/"];

// AI answer engines (ChatGPT, Claude, Perplexity, Gemini…) are welcome on the public pages, so they can
// answer questions about ownStream accurately. Listed explicitly so the intent is unambiguous.
const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "Applebot-Extended"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
