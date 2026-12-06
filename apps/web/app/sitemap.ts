import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Public pages only. Creator tip pages are reached through their own links and QR codes. */
export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date(process.env.LEGAL_LAST_UPDATED || "2026-12-06");
  return [
    { url: `${SITE_URL}/`, lastModified: updated, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/contact`, lastModified: updated, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/terms`, lastModified: updated, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified: updated, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/refunds`, lastModified: updated, changeFrequency: "yearly", priority: 0.3 },
  ];
}
