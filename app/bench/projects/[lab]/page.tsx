import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabFront } from "@/components/workshop/LabPages";
import { getProject, projects } from "@/lib/bench/projects";

type Props = { params: Promise<{ lab: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return projects().map((l) => ({ lab: l.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = getProject((await params).lab);
  return l ? { title: `${l.title}, a project on the Bench`, description: l.summary } : {};
}

export default async function LabPage({ params }: Props) {
  const l = getProject((await params).lab);
  if (!l) notFound();
  return <LabFront lab={l} />;
}
