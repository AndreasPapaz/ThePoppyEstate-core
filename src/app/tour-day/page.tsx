import type { Metadata } from "next";
import { BrandShell } from "@/components/BrandShell";
import { TourDayView } from "@/components/TourDayView";
import { getMetadata } from "@/lib/metadata";
import { parseTourParams, type RawSearchParams } from "@/lib/itinerary";

export const metadata: Metadata = {
  ...getMetadata({
    title: "Your Tour Day in Aurora",
    description: "A personalized itinerary for your visit to The Poppy Estate in downtown Aurora, Illinois.",
    path: "/tour-day",
  }),
  // Link-only page tied to a tour appointment.
  robots: { index: false, follow: false },
};

export default async function TourDayPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const params = parseTourParams(await searchParams);
  return (
    <BrandShell>
      <TourDayView initial={params} />
    </BrandShell>
  );
}
