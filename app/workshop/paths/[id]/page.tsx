import type { Metadata } from "next";
import Link from "next/link";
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
  return p ? { title: `${p.title} — Paths`, description: p.about } : {};
}

export default async function PathPage({ params }: Props) {
  const p = getPath((await params).id);
  if (!p) notFound();
  return (
    <div className="mx-auto max-w-[100rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="label text-fg-subtle">
        <Link href="/workshop/paths/" className="hover:text-fg">
          Paths
        </Link>{" "}
        · About {p.weeks} weeks · {stepCount(p)} steps
      </p>
      <h1 className="display mt-5 max-w-4xl text-[clamp(2.4rem,6vw,5rem)]">{p.title}</h1>
      <p className="mb-14 mt-4 max-w-2xl text-lg text-fg-muted">{p.about}</p>
      <PathView path={p} />
    </div>
  );
}
