import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The PDF quotes and day-of timelines read their fonts and logos from disk when rendered.
  outputFileTracingIncludes: {
    "/contact": ["./src/lib/quote/assets/**/*"],
    "/promo-inquire": ["./src/lib/quote/assets/**/*"],
    "/quote-estimator": ["./src/lib/quote/assets/**/*"],
    "/admin/quote": ["./src/lib/quote/assets/**/*"],
    "/admin/mfco": ["./src/lib/quote/assets/**/*"],
    "/dayof-itinerary/pdf": ["./src/lib/quote/assets/**/*"],
    "/admin/dayof-itinerary/pdf": ["./src/lib/quote/assets/**/*"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.sanity.io" }],
  },
};

export default nextConfig;
