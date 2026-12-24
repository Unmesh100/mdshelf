import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
import { PageHead } from "@/components/lab/PageHead";
import { bookStyle, pad } from "@/lib/format";
import { modules, sheets } from "@/lib/lab/catalog";

export const metadata: Metadata = {
  title: "Cheatsheets — The Lab",
  description: "Each part of the course on one page, plus numbers, choices, failure modes and the interview itself.",
};

export default function CheatsheetsPage() {
  const groups = [
    { title: "For the interview", sheets: sheets.filter((s) => !s.module) },
    { title: "By part of the course", sheets: sheets.filter((s) => s.module) },
  ];
  return (
    <>
      <PageHead label="(Cheatsheets)" title={<>The short <em>version.</em></>} right={<span>{sheets.length} sheets</span>}>
        One page for each part of the course, for the evening before. Every line links back to the step that explains it, and every sheet prints cleanly.
      </PageHead>
      {groups.map((group) => (
        <section key={group.title} className="border-t border-line">
          <div className="mx-auto grid max-w-[100rem] gap-x-10 gap-y-8 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-12">
            <h2 className="label text-fg-subtle lg:col-span-3 lg:pt-6">{group.title}</h2>
            <ol className="border-t border-line lg:col-span-9">
              {group.sheets.map((sheet, i) => (
                <li key={sheet.id} style={bookStyle(modules.find((m) => m.id === sheet.module)?.accent ?? "#dc4a1c")}>
                  <Link href={`/lab/cheatsheets/${sheet.id}/`} className="group grid grid-cols-[2.25rem_1fr_auto] items-baseline gap-x-3 border-b border-line py-5 sm:gap-x-6">
                    <span className="label text-book">{pad(i + 1)}</span>
                    <span className="grid gap-x-8 gap-y-1.5 md:grid-cols-2 md:items-baseline">
                      <span className="font-serif text-[1.7rem] leading-[1.08] tracking-[-0.01em] transition-transform duration-700 [transition-timing-function:var(--ease)] group-hover:translate-x-2 sm:text-[2rem]">{sheet.title}</span>
                      <span className="text-[0.95rem] leading-relaxed text-fg-muted">{sheet.about}</span>
                    </span>
                    <ArrowUpRight width={18} height={18} className="self-center text-fg-subtle transition-all duration-500 group-hover:rotate-45 group-hover:text-book" />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ))}
    </>
  );
}
