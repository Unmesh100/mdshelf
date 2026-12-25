import type { Metadata } from "next";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { notFound } from "next/navigation";
import { PathView } from "@/components/workshop/PathView";
import { allPaths, getPath, stepCount } from "@/lib/workshop/paths";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return allPaths().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPath((await params).id);
  return p ? { title: `${p.title}, a path through the books`, description: p.about } : {};
}

export default async function PathPage({ params }: Props) {
  const p = getPath((await params).id);
  if (!p) notFound();
  return (
    <>
      <DetailHead title={p.title} facts={`About ${p.weeks} weeks, ${stepCount(p)} steps`}>
        {p.about}
      </DetailHead>
      <DetailBody>
        <PathView path={p} />
      </DetailBody>
    </>
  );
}
