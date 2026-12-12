import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PDF quote reads its fonts and logo from disk when an inquiry page's saveQuote action runs.
  outputFileTracingIncludes: {
    "/contact": ["./src/lib/quote/assets/**/*"],
    "/promo-inquire": ["./src/lib/quote/assets/**/*"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.sanity.io" }],
  },
};

export default nextConfig;
