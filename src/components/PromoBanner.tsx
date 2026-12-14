"use client";

import { useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { isTourPromoActive, tourPromo } from "@/content/promo";

/** Copies of the message in one half of the scrolling track; the track holds two halves so the loop is seamless. */
const REPEATS = 6;

function Track() {
  return (
    <div className="flex shrink-0 items-center" aria-hidden="true">
      {Array.from({ length: REPEATS }, (_, i) => (
        <span key={i} className="flex items-center whitespace-nowrap">
          <span className="px-6">{tourPromo.message}</span>
          <span className="size-[5px] rotate-45 bg-current" />
        </span>
      ))}
    </div>
  );
}

const noSubscription = () => () => {};

/**
 * The site-wide promotion strip, fixed above the header. Wraps the page so it can
 * set --promo-h, which the header and its spacers use to sit below the strip.
 *
 * `initiallyActive` comes from the server render; the browser re-checks the date
 * so a page built before the promotion ended stops showing it once it has.
 */
export function PromoFrame({ initiallyActive, children }: { initiallyActive: boolean; children: ReactNode }) {
  const active = useSyncExternalStore(noSubscription, isTourPromoActive, () => initiallyActive);

  return (
    <div className="contents" style={{ "--promo-h": active ? "var(--spacing-promo)" : "0px" } as CSSProperties}>
      {active && (
        <aside
          aria-label="Promotion"
          className="fixed top-0 left-0 right-0 z-[55] h-promo overflow-hidden bg-burgundy text-white text-label-small font-dm-sans uppercase tracking-wide"
        >
          <p className="sr-only">{tourPromo.message}</p>
          <div className="promo-marquee flex h-full w-max items-center">
            <Track />
            <Track />
          </div>
        </aside>
      )}
      {children}
    </div>
  );
}
