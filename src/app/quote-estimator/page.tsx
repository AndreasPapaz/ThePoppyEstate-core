import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";
import { TourGuestQuoteView } from "@/components/TourGuestQuoteView";
import { getMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...getMetadata({
    title: "Your Instant Quote",
    description: "Build an instant quote for your event at The Poppy Estate.",
    path: "/quote-estimator",
  }),
  // Private link sent to couples who toured before the estimator went live; kept out of search and the sitemap.
  robots: { index: false, follow: false },
};

export default function QuoteEstimatorPage() {
  return (
    <PageShell showMobileCta={false}>
      <TourGuestQuoteView />
    </PageShell>
  );
}
