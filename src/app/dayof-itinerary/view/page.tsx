import type { Metadata } from "next";
import { BrandShell } from "@/components/BrandShell";
import { DayOfView } from "@/components/DayOfView";
import { parseDayOfParams } from "@/lib/dayof";
import type { RawSearchParams } from "@/lib/itinerary";
import { getMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...getMetadata({
    title: "Your Day of Schedule",
    description: "A day-of wedding timeline at The Poppy Estate.",
    path: "/dayof-itinerary/view",
  }),
  // Shared by link only: not linked anywhere, not in the sitemap, never indexed.
  robots: { index: false, follow: false },
};

/** View-only share page: the couple's timeline from the link, with nothing to edit. */
export default async function DayOfViewPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const choices = parseDayOfParams(await searchParams, "couple");
  return (
    <BrandShell>
      <DayOfView choices={choices} />
    </BrandShell>
  );
}
