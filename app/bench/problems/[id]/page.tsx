import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProblemPage as Room } from "@/components/workshop/ProblemPage";
import { benchProblems, getBenchProblem } from "@/lib/bench/content";
import { goesWith, topicName } from "@/lib/bench/view";
import { problemView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return benchProblems().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getBenchProblem((await params).id);
  return p ? { title: `${p.title}, a problem on the Bench`, description: p.summary } : {};
}

export default async function BenchProblemPage({ params }: Props) {
  const p = getBenchProblem((await params).id);
  if (!p) notFound();
  return <Room problem={await problemView(p)} chapter={{ title: topicName(p), href: "/bench/problems/" }} links={goesWith(p)} />;
}
