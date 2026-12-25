import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { MySheets, SheetProgress } from "@/components/workshop/Sheets";
import { curatedSheets, problemSummaries } from "@/lib/workshop/sheets";

export const metadata: Metadata = {
  title: "Sheets in the Workshop",
  description: "Lists of problems to work through, with your progress: curated sheets, and your own, shared as a link.",
};

export default function SheetsPage() {
  const sheets = curatedSheets();
  return (
    <>
      <PageHead title="Sheets">
        Work through a curated sheet, or make your own from any problems and send it to a friend as a link.
      </PageHead>
      <SplitSections>
        <SplitSection id="ready" title="Ready made">
          <ul className="border-t border-line">
            {sheets.map((s) => (
              <li key={s.id} className="border-b border-line">
                <Link href={`/workshop/sheets/${s.id}/`} className="row-link grid gap-x-8 gap-y-2 px-2 py-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
                  <span>
                    <span className="head block text-xl">{s.title}</span>
                    <span className="mt-1 block text-fg-muted">{s.about}</span>
                  </span>
                  <SheetProgress ids={s.sections.flatMap((x) => x.problems)} />
                </Link>
              </li>
            ))}
          </ul>
        </SplitSection>
        <SplitSection id="mine" title="Your sheets">
          <MySheets summaries={problemSummaries()} />
        </SplitSection>
      </SplitSections>
    </>
  );
}
