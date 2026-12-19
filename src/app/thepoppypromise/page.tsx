import { BrandShell } from "@/components/BrandShell";
import { PoppyPromiseView } from "@/components/PoppyPromiseView";
import { poppyPromise } from "@/content/promise";
import { getMetadata } from "@/lib/metadata";

export const metadata = getMetadata({
  title: poppyPromise.title,
  description: `${poppyPromise.subtitle}: ${poppyPromise.intro}`,
  path: "/thepoppypromise",
});

export default function PoppyPromisePage() {
  return (
    <BrandShell>
      <PoppyPromiseView />
    </BrandShell>
  );
}
