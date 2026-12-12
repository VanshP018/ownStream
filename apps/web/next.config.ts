import path from "node:path";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const api = process.env.INTERNAL_API_URL ?? "http://localhost:4000";

// Third parties we allow: Razorpay Checkout (fans pay creators on the creator's own Razorpay account)
// and Cloudflare Turnstile (bot check). Razorpay's checkout frame, API and telemetry live on razorpay.com hosts.
const RAZORPAY = "https://*.razorpay.com";
const TURNSTILE = "https://challenges.cloudflare.com";

const csp = [
  "default-src 'self'",
  // 'unsafe-inline' is needed for Next.js' inline bootstrap scripts without nonces
  // (nonces would force every page to render dynamically).
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://checkout.razorpay.com ${TURNSTILE}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Overlays talk to the API over WebSocket (same origin in prod; :4000 in dev).
  `connect-src 'self' wss: ${isDev ? "ws: http://localhost:4000" : ""} ${RAZORPAY} ${TURNSTILE}`,
  `frame-src ${RAZORPAY} ${TURNSTILE}`,
  "media-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  // Razorpay's checkout may post the viewer on to their bank (cards, netbanking).
  `form-action 'self' ${RAZORPAY}`,
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
]
  .join("; ")
  .replace(/\s+/g, " ");

const config: NextConfig = {
  output: "standalone",
  // Monorepo: trace files from the repo root so @ownstream/shared is included in the bundle.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  transpilePackages: ["@ownstream/shared"],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value:
              'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com")',
          },
        ],
      },
      {
        // Receipts, dashboards and overlays carry private data or secret tokens in the URL.
        source: "/(dashboard|overlay|tip|onboarding|login)/:path*",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
  async rewrites() {
    return [
      // ownstream.in/@handle → tip page
      { source: "/@:handle", destination: "/c/:handle" },
      // Dev: browser → same-origin /api → API server. In production Caddy routes /api to the
      // API before requests ever reach Next.js, so this rule is unused there.
      { source: "/api/:path*", destination: `${api}/api/:path*` },
    ];
  },
};

export default config;
