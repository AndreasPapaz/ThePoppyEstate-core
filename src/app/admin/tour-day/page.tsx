import { headers } from "next/headers";
import { TourLinkGenerator } from "@/components/TourLinkGenerator";
import { AdminHeader } from "../AdminHeader";
import { requireAdmin } from "../session";

/** The site's own origin, so links work on production, previews and localhost alike. */
async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.thepoppyestate.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function AdminTourDayPage() {
  await requireAdmin();
  return (
    <section className="mx-auto w-full max-w-2xl px-8 py-12 lg:py-16">
      <AdminHeader eyebrow="Staff · Tour day" title="Create a couple’s itinerary link" />
      <TourLinkGenerator origin={await requestOrigin()} />
    </section>
  );
}
