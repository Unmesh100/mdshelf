import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "@/components/icons";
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
  return sheet ? { title: `${sheet.title} cheatsheet — The Lab`, description: sheet.about } : {};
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
    <div className="mx-auto max-w-[100rem] px-5 pb-24 sm:px-8" style={bookStyle(module?.accent ?? "#dc4a1c")}>
      <header className="pb-14 pt-10 sm:pt-16 print:pb-4 print:pt-0">
        <div className="label flex items-center justify-between gap-6 text-fg-subtle">
          <Link href="/lab/cheatsheets/" className="flex items-center gap-2.5 transition-colors hover:text-fg">
            <span className="size-1.5 rounded-full bg-book" /> Cheatsheet
          </Link>
          <PrintButton />
        </div>
        <h1 className="display mt-6 text-[clamp(2.8rem,7.5vw,6.2rem)]">{sheet.title}</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-muted text-pretty">{sheet.summary}</p>
        <nav aria-label="On this sheet" className="mt-9 flex flex-wrap gap-2 print:hidden">
          {sheet.sections.map((s) => (
            <a key={s.title} href={`#${sectionId(s.title)}`} className="rounded-full border border-line-strong px-3.5 py-1.5 text-[0.84rem] text-fg-muted transition-colors hover:bg-sunken hover:text-fg">
              {s.title}
            </a>
          ))}
        </nav>
      </header>

      <SheetSections sections={sheet.sections} />

      <nav className="grid border-t border-line sm:grid-cols-2 print:hidden" aria-label="Cheatsheets">
        {prev ? (
          <Link href={`/lab/cheatsheets/${prev.id}/`} className="group border-b border-line py-8 sm:border-b-0 sm:border-r sm:pr-8">
            <span className="label flex items-center gap-2 text-fg-subtle">
              <ArrowLeft width={14} height={14} className="transition-transform duration-500 group-hover:-translate-x-1" /> Previous
            </span>
            <span className="mt-4 block font-serif text-[1.85rem] leading-[1.05] transition-colors group-hover:text-book">{prev.title}</span>
          </Link>
        ) : (
          <span className="hidden sm:block sm:border-r sm:border-line" />
        )}
        <Link href={next ? `/lab/cheatsheets/${next.id}/` : "/lab/cheatsheets/"} className="group py-8 text-right sm:pl-8">
          <span className="label flex items-center justify-end gap-2 text-fg-subtle">
            {next ? "Next" : "All sheets"} <ArrowRight width={14} height={14} className="transition-transform duration-500 group-hover:translate-x-1" />
          </span>
          <span className="mt-4 block font-serif text-[1.85rem] leading-[1.05] transition-colors group-hover:text-book">{next ? next.title : "Back to the cheatsheets"}</span>
        </Link>
      </nav>
    </div>
  );
}
