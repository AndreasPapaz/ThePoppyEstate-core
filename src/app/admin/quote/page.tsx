import { StaffQuoteBuilder } from "@/components/StaffQuoteBuilder";
import { AdminHeader } from "../AdminHeader";
import { requireAdmin } from "../session";

export default async function AdminQuotePage() {
  await requireAdmin();
  return (
    <section className="mx-auto w-full max-w-6xl px-8 py-12 lg:py-16">
      <AdminHeader eyebrow="Staff · Quote" title="Create a quote" />
      <StaffQuoteBuilder />
    </section>
  );
}
