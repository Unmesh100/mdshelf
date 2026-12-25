import type { Metadata } from "next";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { notFound } from "next/navigation";
import { SheetList } from "@/components/workshop/Sheets";
import { curatedSheets, problemSummaries } from "@/lib/workshop/sheets";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return curatedSheets().map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const s = curatedSheets().find((x) => x.id === id);
  return s ? { title: `${s.title}, a sheet of problems`, description: s.about } : {};
}

export default async function SheetPage({ params }: Props) {
  const { id } = await params;
  const s = curatedSheets().find((x) => x.id === id);
  if (!s) notFound();
  return (
    <>
      <DetailHead title={s.title}>{s.about}</DetailHead>
      <DetailBody>
        <SheetList sections={s.sections} summaries={problemSummaries()} />
      </DetailBody>
    </>
  );
}
