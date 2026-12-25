import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/lab/PrintButton";
import { sectionId, SheetSections } from "@/components/lab/SheetSections";
import { bookStyle } from "@/lib/format";
import { modules, sheets } from "@/lib/lab/catalog";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return sheets.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const sheet = sheets.find((s) => s.id === id);
  return sheet ? { title: `${sheet.title} cheatsheet in the Lab`, description: sheet.about } : {};
}

export default async function SheetPage({ params }: Props) {
  const { id } = await params;
  const index = sheets.findIndex((s) => s.id === id);
  if (index === -1) notFound();
  const sheet = sheets[index];
  const prev = sheets[index - 1];
  const next = sheets[index + 1];
  const module = modules.find((m) => m.id === sheet.module);

  return (
    <div className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8" style={bookStyle(module?.accent ?? "#2443d6")}>
      <header className="pb-14 pt-10 sm:pt-16 print:pb-4 print:pt-0">
        <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
          <h1 className="display max-w-[18ch] text-[clamp(2.5rem,6vw,5rem)]">{sheet.title}</h1>
          <PrintButton />
        </div>
        <p className="mt-5 max-w-[42rem] text-lg leading-relaxed text-fg-muted text-pretty">{sheet.summary}</p>
        <nav aria-label="On this sheet" className="mt-7 flex flex-wrap gap-x-6 gap-y-1 print:hidden">
          {sheet.sections.map((s) => (
            <a key={s.title} href={`#${sectionId(s.title)}`} className="link py-1.5">
              {s.title}
            </a>
          ))}
        </nav>
      </header>

      <SheetSections sections={sheet.sections} />

      <nav className="flex flex-wrap justify-between gap-x-10 gap-y-5 border-t border-line pt-8 text-lg print:hidden" aria-label="Cheatsheets">
        {prev && (
          <Link href={`/lab/cheatsheets/${prev.id}/`} className="group">
            <span className="block text-base text-fg-subtle">Previous sheet</span>
            <span className="head link-of-group">{prev.title}</span>
          </Link>
        )}
        <Link href={next ? `/lab/cheatsheets/${next.id}/` : "/lab/cheatsheets/"} className="group sm:ml-auto sm:text-right">
          <span className="block text-base text-fg-subtle">{next ? "Next sheet" : "That was the last one"}</span>
          <span className="head link-of-group">{next ? next.title : "Back to the cheatsheets"}</span>
        </Link>
      </nav>
    </div>
  );
}
