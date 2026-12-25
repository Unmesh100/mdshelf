import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { sheets } from "@/lib/lab/catalog";

export const metadata: Metadata = {
  title: "Cheatsheets in the Lab",
  description: "Each part of the course on one page, plus numbers, choices, failure modes and the interview itself.",
};

export default function CheatsheetsPage() {
  const groups = [
    { id: "interview", title: "For the interview", sheets: sheets.filter((s) => !s.module) },
    { id: "course", title: "By part of the course", sheets: sheets.filter((s) => s.module) },
  ];
  return (
    <>
      <PageHead title="Cheatsheets">One page for each part of the course, for the evening before. Every line links back to the step that explains it, and every sheet prints cleanly.</PageHead>
      <SplitSections>
        {groups.map((group) => (
          <SplitSection key={group.id} id={group.id} title={group.title}>
            <ul className="border-t border-line">
              {group.sheets.map((sheet) => (
                <li key={sheet.id} className="border-b border-line">
                  <Link href={`/lab/cheatsheets/${sheet.id}/`} className="row-link grid gap-x-6 gap-y-1 px-2 py-4 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] sm:items-baseline">
                    <span className="head text-xl">{sheet.title}</span>
                    <span className="text-fg-muted">{sheet.about}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </SplitSection>
        ))}
      </SplitSections>
    </>
  );
}
