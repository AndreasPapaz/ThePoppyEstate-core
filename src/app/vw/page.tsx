import { PageShell } from "@/components/PageShell";
import { VwView } from "@/components/VwView";
import { getMetadata } from "@/lib/metadata";

export const metadata = getMetadata({
  title: "Vintage VW Bus",
  description:
    "Join the waitlist to reserve The Poppy Estate's blush-pink vintage Volkswagen bus for your wedding, celebration or photoshoot.",
  path: "/vw",
  ogImage: {
    url: "/assets/og/vw.jpg",
    width: 1080,
    height: 595,
    alt: "The Poppy Estate's blush-pink vintage Volkswagen bus",
  },
});

export default function VwPage() {
  return (
    <PageShell showMobileCta={false}>
      <VwView />
    </PageShell>
  );
}
