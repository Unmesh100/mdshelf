import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabRoom } from "@/components/workshop/LabRoom";
import { getLab, labs } from "@/lib/workshop/labs";
import { labStepView } from "@/lib/workshop/view";

type Props = { params: Promise<{ lab: string; step: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return labs.flatMap((l) => l.steps.map((s) => ({ lab: l.id, step: s.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lab, step } = await params;
  const l = getLab(lab);
  const s = l?.steps.find((x) => x.id === step);
  return l && s ? { title: `${s.title}, a step of ${l.title}`, description: l.summary } : {};
}

export default async function LabStepPage({ params }: Props) {
  const { lab, step } = await params;
  const l = getLab(lab);
  const index = l?.steps.findIndex((x) => x.id === step) ?? -1;
  if (!l || index < 0) notFound();
  const info = { id: l.id, title: l.title, kind: l.kind, lang: l.lang, setup: l.setup, steps: l.steps.map((s) => ({ id: s.id, title: s.title })) };
  return <LabRoom lab={info} step={await labStepView(l.steps[index])} index={index} />;
}
