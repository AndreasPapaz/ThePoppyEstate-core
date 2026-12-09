import type { ReactNode } from "react";
import Image from "next/image";
import logo from "../../public/assets/home/logo.webp";
import { nav } from "@/lib/navigation";
import { Footer } from "./Footer";

/**
 * Page frame with just the logo: no navigation bar, menu or "Inquire" bar.
 * Used for link-only pages (the couple's tour-day itinerary) and staff admin pages.
 */
export function BrandShell({ children, showFooter = true }: { children: ReactNode; showFooter?: boolean }) {
  return (
    <>
      <header className="flex justify-center pb-2 pt-8 lg:pt-10">
        <Image src={logo} alt={nav.logoAlt} width={112} height={116} className="h-auto w-24 object-contain lg:w-28" priority />
      </header>
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {showFooter && <Footer />}
    </>
  );
}
