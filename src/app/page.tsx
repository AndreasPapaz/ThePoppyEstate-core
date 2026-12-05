import { PageShell } from "@/components/PageShell";
import { HomeView } from "@/components/HomeView";
import { home } from "@/content/home";
import { getFaqJsonLd, getMetadata, jsonLdScript } from "@/lib/metadata";

export const metadata = getMetadata({
  title: "Historic Wedding & Event Venue in Aurora, Illinois",
  description: "Historic elegance, reimagined for your most unforgettable moments. A 20,000+ sq. ft. luxury wedding and event venue in Aurora, Illinois.",
});

export default function Home() {
  return (
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(getFaqJsonLd()) }}
      />
      <HomeView content={home} />
    </PageShell>
  );
}
