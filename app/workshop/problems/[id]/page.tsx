import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProblemPage as Room } from "@/components/workshop/ProblemPage";
import { getProblem, problems } from "@/lib/workshop/problems";
import { patternChapter, problemView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return problems.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = getProblem(id);
  return p ? { title: `${p.title} in the Workshop`, description: p.summary } : {};
}

export default async function ProblemPage({ params }: Props) {
  const { id } = await params;
  const p = getProblem(id);
  if (!p) notFound();
  return <Room problem={await problemView(p)} chapter={patternChapter(p.pattern)} />;
}
