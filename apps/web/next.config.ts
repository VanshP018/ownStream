import type { NextConfig } from "next";

const api = process.env.INTERNAL_API_URL ?? "http://localhost:4000";

const config: NextConfig = {
  transpilePackages: ["@ownstream/shared"],
  async rewrites() {
    return [
      // ownstream.in/@handle → tip page
      { source: "/@:handle", destination: "/c/:handle" },
      // Browser → same-origin /api → API server (keeps the session cookie first-party, no CORS)
      { source: "/api/:path*", destination: `${api}/api/:path*` },
    ];
  },
};

export default config;
