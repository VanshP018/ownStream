import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Secret overlay URLs, receipts and private dashboards must never be indexed.
      disallow: ["/overlay/", "/dashboard", "/tip/", "/dev/", "/onboarding", "/login", "/api/"],
    },
  };
}
