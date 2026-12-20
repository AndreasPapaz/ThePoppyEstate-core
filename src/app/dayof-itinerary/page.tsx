import type { Metadata } from "next";
import { BrandShell } from "@/components/BrandShell";
import { DayOfBuilder } from "@/components/DayOfBuilder";
import { parseDayOfParams } from "@/lib/dayof";
import type { RawSearchParams } from "@/lib/itinerary";
import { getMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...getMetadata({
    title: "Picture Your Wedding Day",
    description: "Build a sample day-of timeline for your wedding at The Poppy Estate.",
    path: "/dayof-itinerary",
  }),
  // Unlisted: reached only by its full URL. Not linked anywhere and not in the sitemap.
  robots: { index: false, follow: false },
};

export default async function DayOfItineraryPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const initial = parseDayOfParams(await searchParams, "couple");
  return (
    <BrandShell>
      <DayOfBuilder initial={initial} mode="couple" />
    </BrandShell>
  );
}
