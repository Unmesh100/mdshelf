import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabFront } from "@/components/workshop/LabPages";
import { getLab, labs } from "@/lib/workshop/labs";

type Props = { params: Promise<{ lab: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return labs.map((l) => ({ lab: l.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = getLab((await params).lab);
  return l ? { title: `${l.title} in the Workshop`, description: l.summary } : {};
}

export default async function LabPage({ params }: Props) {
  const l = getLab((await params).lab);
  if (!l) notFound();
  return <LabFront lab={l} />;
}
