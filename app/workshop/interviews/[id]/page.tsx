import type { Metadata } from "next";
import { DetailHead } from "@/components/workshop/DetailHead";
import { notFound } from "next/navigation";
import { InterviewRoom } from "@/components/workshop/InterviewRoom";
import { getBenchProblem } from "@/lib/bench/content";
import { getInterview, interviews, KIND_NAMES } from "@/lib/workshop/interviews";
import { getProblem } from "@/lib/workshop/problems";
import { interviewView, problemView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return interviews.map((i) => ({ id: i.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const i = getInterview(id);
  return i ? { title: `${i.title} in the Workshop`, description: i.summary } : {};
}

export default async function InterviewPage({ params }: Props) {
  const { id } = await params;
  const i = getInterview(id);
  if (!i) notFound();
  const p = i.coding ? (getProblem(i.coding.problem) ?? getBenchProblem(i.coding.problem)) : undefined;
  if (i.coding && !p) notFound();
  return (
    <>
      <DetailHead title={i.title} facts={`${KIND_NAMES[i.kind]}, ${i.level}`} />
      <InterviewRoom interview={await interviewView(i)} problem={p ? await problemView(p) : undefined} />
    </>
  );
}
