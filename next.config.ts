import type { NextConfig } from "next";
import { RESET_PAGE_HEADERS, securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  // No "X-Powered-By: Next.js" header.
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders({ dev: process.env.NODE_ENV === "development" }) },
      // Listed after the general rule, so its Referrer-Policy wins.
      { source: "/reset-password", headers: RESET_PAGE_HEADERS },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
