import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { PathView } from "@/components/workshop/PathView";
import { getPlan, minutesOf, plans } from "@/lib/bench/plans";
import { hours } from "@/lib/format";
import { stepCount } from "@/lib/workshop/paths";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return plans().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPlan((await params).id);
  return p ? { title: `${p.title}, a plan on the Bench`, description: p.about } : {};
}

export default async function PlanPage({ params }: Props) {
  const p = getPlan((await params).id);
  if (!p) notFound();
  return (
    <>
      <DetailHead title={p.title} facts={`${stepCount(p)} steps, about ${hours(minutesOf(p))} hours`}>
        {p.about}
      </DetailHead>
      <DetailBody>
        <PathView path={p} />
      </DetailBody>
    </>
  );
}
