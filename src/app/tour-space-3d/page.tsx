import type { Metadata } from "next";
import { BrandShell } from "@/components/BrandShell";
import { TourSpaceView } from "@/components/TourSpaceView";
import { getMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...getMetadata({
    title: "Explore the Space in 3D",
    description: "An interactive 3D tour of The Poppy Estate: walk around the historic building and explore both event floors.",
    path: "/tour-space-3d",
  }),
  // Not indexed (and not in the sitemap) until the tour is launched.
  robots: { index: false, follow: false },
};

export default function TourSpace3dPage() {
  return (
    <BrandShell>
      <TourSpaceView />
    </BrandShell>
  );
}
