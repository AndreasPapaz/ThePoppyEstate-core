import Link from "next/link";
import { AdminHeader } from "./AdminHeader";
import { requireAdmin } from "./session";

const tools = [
  {
    href: "/admin/quote",
    title: "Create a quote",
    description: "Price an event with an optional discount, then download the PDF or email it to the client.",
  },
  {
    href: "/admin/mfco",
    title: "MF+Co. Quote Builder",
    description: "Price a Moveable Feast + Co. catering menu for a guest count, then download the PDF.",
  },
  {
    href: "/admin/tour-day",
    title: "Create an itinerary",
    description: "Make a couple's tour-day itinerary link to send before their tour.",
  },
  {
    href: "/admin/dayof-itinerary",
    title: "Day-of timeline",
    description: "Build a wedding-day timeline with the behind-the-scenes rows, or open a couple's timeline link.",
  },
];

export default async function AdminHome() {
  await requireAdmin();
  return (
    <section className="mx-auto w-full max-w-2xl px-8 py-12 lg:py-16">
      <AdminHeader eyebrow="Staff" title="What would you like to do?" showHome={false} />
      <ul className="grid gap-4 sm:grid-cols-2">
        {tools.map((tool) => (
          <li key={tool.href}>
            <Link
              href={tool.href}
              className="block h-full rounded-md border border-burgundy/30 bg-white p-6 transition-colors hover:border-burgundy hover:bg-pink/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy"
            >
              <span className="mb-2 block text-display-6 font-seriff text-burgundy">{tool.title}</span>
              <span className="block text-body-extra-small font-dm-sans text-ground">{tool.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
