import { DayOfBuilder } from "@/components/DayOfBuilder";
import { parseDayOfParams } from "@/lib/dayof";
import type { RawSearchParams } from "@/lib/itinerary";
import { AdminHeader } from "../AdminHeader";
import { requireAdmin } from "../session";

export default async function AdminDayOfItineraryPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  await requireAdmin();
  const initial = parseDayOfParams(await searchParams, "staff");
  return (
    <>
      <section className="mx-auto w-full max-w-[1536px] px-10 pt-12 lg:px-16 lg:pt-16">
        <AdminHeader eyebrow="Staff · Day-of timeline" title="Wedding day timeline" />
      </section>
      <DayOfBuilder initial={initial} mode="staff" />
    </>
  );
}
