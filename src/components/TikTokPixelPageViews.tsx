"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

declare global {
  interface Window {
    ttq?: { page: () => void };
  }
}

/**
 * Sends the TikTok pixel's page event on the first load and on every client-side
 * navigation. The pixel snippet in the root layout defines window.ttq (a queueing
 * stub until events.js loads) before hydration, so it exists by the time this runs.
 */
export function TikTokPixelPageViews() {
  const pathname = usePathname();

  useEffect(() => {
    window.ttq?.page();
  }, [pathname]);

  return null;
}
