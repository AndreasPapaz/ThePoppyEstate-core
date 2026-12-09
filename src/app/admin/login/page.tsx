import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import { isAdmin } from "../session";

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin/tour-day");
  return (
    <section className="mx-auto w-full max-w-md px-8 py-16">
      <p className="mb-4 text-center text-label-small font-dm-sans uppercase tracking-[0.28em] text-[#435245]">Staff only</p>
      <h1 className="mb-10 text-center text-display-4 font-seriff-condensed font-light text-burgundy">Sign in</h1>
      <AdminLoginForm />
    </section>
  );
}
