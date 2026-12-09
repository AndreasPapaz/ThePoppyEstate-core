import { headers } from "next/headers";
import { TourLinkGenerator } from "@/components/TourLinkGenerator";
import { logout } from "../actions";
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
      <div className="mb-10 flex items-start justify-between gap-6">
        <div>
          <p className="mb-4 text-label-small font-dm-sans uppercase tracking-[0.28em] text-[#435245]">Staff · Tour day</p>
          <h1 className="text-display-4 font-seriff-condensed font-light leading-tight text-burgundy">Create a couple&apos;s itinerary link</h1>
        </div>
        <form action={logout}>
          <button type="submit" className="text-label-small font-dm-sans uppercase tracking-[0.18em] text-[#435245] underline-offset-4 hover:underline">
            Sign out
          </button>
        </form>
      </div>
      <TourLinkGenerator origin={await requestOrigin()} />
    </section>
  );
}
