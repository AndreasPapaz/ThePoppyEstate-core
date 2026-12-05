import { PageShell } from "@/components/PageShell";
import { PreferredVendorsView } from "@/components/PreferredVendorsView";
import { getMetadata } from "@/lib/metadata";

export const metadata = getMetadata({
  title: "Preferred Vendors",
  description:
    "Meet The Poppy Estate's trusted catering, photography, music, décor, floral, planning, and event partners.",
  path: "/preferred-vendors",
});

export default function PreferredVendorsPage() {
  return (
    <PageShell>
      <PreferredVendorsView />
    </PageShell>
  );
}
