import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SheetList, SheetProgress } from "@/components/workshop/Sheets";
import { curatedSheets, problemSummaries } from "@/lib/workshop/sheets";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return curatedSheets().map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = curatedSheets().find((x) => x.id === id);
  return s ? { title: `${s.title} — Sheets`, description: s.about } : {};
}

export default async function SheetPage({ params }: Props) {
  const { id } = await params;
  const s = curatedSheets().find((x) => x.id === id);
  if (!s) notFound();
  return (
    <div className="mx-auto max-w-[100rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="label text-fg-subtle">
        <Link href="/workshop/sheets/" className="hover:text-fg">
          Sheets
        </Link>
      </p>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="display text-[clamp(2.2rem,5vw,4rem)]">{s.title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-fg-muted">{s.about}</p>
        </div>
        <SheetProgress ids={s.sections.flatMap((x) => x.problems)} />
      </div>
      <div className="mt-12 max-w-5xl">
        <SheetList sections={s.sections} summaries={problemSummaries()} />
      </div>
    </div>
  );
}
