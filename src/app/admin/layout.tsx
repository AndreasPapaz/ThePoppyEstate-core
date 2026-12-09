import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandShell } from "@/components/BrandShell";

export const metadata: Metadata = {
  title: "Staff | The Poppy Estate",
  robots: { index: false, follow: false },
};

// Note: auth is checked in each page and Server Function (requireAdmin), not here,
// because layouts don't re-render on client-side navigation.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <BrandShell showFooter={false}>{children}</BrandShell>;
}
