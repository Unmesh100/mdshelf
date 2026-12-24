import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { MySheets, SheetProgress } from "@/components/workshop/Sheets";
import { curatedSheets, problemSummaries } from "@/lib/workshop/sheets";

export const metadata: Metadata = {
  title: "Sheets — The Workshop",
  description: "Lists of problems to work through, with your progress: curated sheets, and your own, shared as a link.",
};

export default function SheetsPage() {
  const sheets = curatedSheets();
  return (
    <>
      <PageHead label="(Sheets)" title={<>A list, and a <em>tick</em> for each.</>}>
        Work through a curated sheet, or make your own from any problems and send it to a friend as a link.
      </PageHead>
      <section className="mx-auto grid max-w-[100rem] gap-4 px-5 sm:px-8 md:grid-cols-2">
        {sheets.map((s) => {
          const ids = s.sections.flatMap((x) => x.problems);
          return (
            <Link key={s.id} href={`/workshop/sheets/${s.id}/`} className="group flex flex-col rounded-2xl border border-line-strong p-6 transition-colors hover:bg-surface">
              <p className="label text-fg-subtle">{ids.length} problems</p>
              <p className="display mt-3 text-[1.8rem] group-hover:underline">{s.title}</p>
              <p className="mt-2 flex-1 text-fg-muted">{s.about}</p>
              <div className="mt-6">
                <SheetProgress ids={ids} />
              </div>
            </Link>
          );
        })}
      </section>
      <section className="mx-auto max-w-[100rem] px-5 pb-24 pt-16 sm:px-8" aria-labelledby="mine">
        <h2 id="mine" className="display text-[clamp(1.8rem,3vw,2.6rem)]">
          Your sheets
        </h2>
        <div className="mt-6">
          <MySheets summaries={problemSummaries()} />
        </div>
      </section>
    </>
  );
}
