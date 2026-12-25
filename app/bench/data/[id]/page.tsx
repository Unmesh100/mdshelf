import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DataRoom } from "@/components/bench/DataRoom";
import { dataLabs, getBenchProblem, getDataLab, previewRows } from "@/lib/bench/content";
import { chapterLink, md } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return dataLabs().map((d) => ({ id: d.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = getDataLab((await params).id);
  return d ? { title: `${d.title}, a data lab on the Bench`, description: d.summary } : {};
}

export default async function DataLabPage({ params }: Props) {
  const d = getDataLab((await params).id);
  if (!d) notFound();
  const { body, why, tries, reads, ...rest } = d;
  const links = [
    ...tries.map((t) => {
      const p = getBenchProblem(t);
      if (!p) throw new Error(`Data lab ${d.id} names a problem that does not exist: ${t}`);
      return { kind: "Problem", title: p.title, href: `/bench/problems/${p.id}/` };
    }),
    ...reads.map((r) => {
      const c = chapterLink(r);
      if (!c) throw new Error(`Data lab ${d.id} names a chapter that does not exist: ${r}`);
      return { kind: "Chapter", ...c };
    }),
  ];
  const [bodyHtml, whyHtml] = await Promise.all([md(body), md(why)]);
  return <DataRoom lab={{ ...rest, bodyHtml, whyHtml, links, preview: previewRows(d.id, d.id === "digits" ? 20 : 12) }} />;
}
