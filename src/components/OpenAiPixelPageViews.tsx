"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    oaiq?: (...args: unknown[]) => void;
  }
}

/**
 * Sends the OpenAI (ChatGPT ads) pixel's page_viewed event on the first load and on
 * every client-side navigation. The pixel snippet in the root layout defines
 * window.oaiq before hydration, so it exists by the time this effect runs.
 */
export function OpenAiPixelPageViews() {
  const pathname = usePathname();

  useEffect(() => {
    window.oaiq?.("measure", "page_viewed", { type: "contents" });
  }, [pathname]);

  return null;
}
