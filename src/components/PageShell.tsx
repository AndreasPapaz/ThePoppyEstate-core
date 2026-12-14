import type { ReactNode } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { PromoFrame } from "./PromoBanner";
import { isTourPromoActive } from "@/content/promo";

export function PageShell({
  children,
  showMobileCta = true,
}: {
  children: ReactNode;
  /** The fixed "Inquire" bar at the bottom of the screen below the lg breakpoint. */
  showMobileCta?: boolean;
}) {
  return (
    <PromoFrame initiallyActive={isTourPromoActive()}>
      <Header showMobileCta={showMobileCta} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      {/* Keeps the fixed mobile CTA bar from covering the end of the page. */}
      {showMobileCta && <div aria-hidden="true" className="h-mobile-cta shrink-0 lg:hidden" />}
    </PromoFrame>
  );
}
