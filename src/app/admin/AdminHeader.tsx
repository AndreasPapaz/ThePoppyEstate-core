import Link from "next/link";
import { logout } from "./actions";

/** Eyebrow, title and the staff links shared by every admin page. */
export function AdminHeader({ eyebrow, title, showHome = true }: { eyebrow: string; title: string; showHome?: boolean }) {
  return (
    <div className="mb-10 flex items-start justify-between gap-6">
      <div>
        <p className="mb-4 text-label-small font-dm-sans uppercase tracking-[0.28em] text-[#435245]">{eyebrow}</p>
        <h1 className="text-display-4 font-seriff-condensed font-light leading-tight text-burgundy">{title}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-6">
        {showHome && (
          <Link href="/admin" className="text-label-small font-dm-sans uppercase tracking-[0.18em] text-[#435245] underline-offset-4 hover:underline">
            Staff home
          </Link>
        )}
        <form action={logout}>
          <button type="submit" className="text-label-small font-dm-sans uppercase tracking-[0.18em] text-[#435245] underline-offset-4 hover:underline">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
