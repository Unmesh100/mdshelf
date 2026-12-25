import type { Metadata } from "next";
import { Certificate } from "@/components/workshop/Certificate";
import { plans } from "@/lib/bench/plans";
import { allPaths } from "@/lib/workshop/paths";

export const metadata: Metadata = { title: "Certificate", description: "A printable certificate for a finished path.", robots: { index: false } };

export default function CertificatePage() {
  return (
    <div className="mx-auto max-w-[96rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <Certificate paths={[...allPaths(), ...plans()]} />
    </div>
  );
}
