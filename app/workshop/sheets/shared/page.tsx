import type { Metadata } from "next";
import Link from "next/link";
import { SharedSheet } from "@/components/workshop/Sheets";
import { problemSummaries } from "@/lib/workshop/sheets";

export const metadata: Metadata = { title: "A shared sheet — The Workshop", description: "A list of problems someone shared with you." };

export default function SharedSheetPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="label mb-6 text-fg-subtle">
        <Link href="/workshop/sheets/" className="hover:text-fg">
          Sheets
        </Link>
      </p>
      <SharedSheet summaries={problemSummaries()} />
    </div>
  );
}
