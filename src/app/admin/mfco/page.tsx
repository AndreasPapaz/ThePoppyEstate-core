import { MfcoQuoteBuilder } from "@/components/MfcoQuoteBuilder";
import { AdminHeader } from "../AdminHeader";
import { requireAdmin } from "../session";

export default async function AdminMfcoPage() {
  await requireAdmin();
  return (
    <section className="mx-auto w-full max-w-6xl px-8 py-12 lg:py-16">
      <AdminHeader eyebrow="Staff · Catering" title="MF+Co. Quote Builder" />
      <MfcoQuoteBuilder />
    </section>
  );
}
