import type { Metadata } from "next";
import { SharedSheet } from "@/components/workshop/Sheets";
import { problemSummaries } from "@/lib/workshop/sheets";

export const metadata: Metadata = { title: "A shared sheet in the Workshop", description: "A list of problems someone shared with you." };

export default function SharedSheetPage() {
  return (
    <div className="mx-auto max-w-[96rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <SharedSheet summaries={problemSummaries()} />
    </div>
  );
}
