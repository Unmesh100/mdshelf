import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabStepRoom } from "@/components/workshop/LabPages";
import { getLab, labs } from "@/lib/workshop/labs";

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
  return <LabStepRoom lab={l} index={index} />;
}
