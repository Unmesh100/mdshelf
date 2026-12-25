import type { Metadata } from "next";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { count } from "@/lib/format";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LabProgress } from "@/components/workshop/LabProgress";
import { LANG_NAMES } from "@/lib/workshop/langs";
import { getLab, labs } from "@/lib/workshop/labs";
import { md } from "@/lib/workshop/view";

type Props = { params: Promise<{ lab: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return labs.map((l) => ({ lab: l.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lab } = await params;
  const l = getLab(lab);
  return l ? { title: `${l.title} in the Workshop`, description: l.summary } : {};
}

const KIND = { lab: "Lab", bug: "Bug hunt", project: "Project" } as const;

export default async function LabPage({ params }: Props) {
  const { lab } = await params;
  const l = getLab(lab);
  if (!l) notFound();
  const total = l.steps.reduce((n, s) => n + s.tasks.length, 0);
  return (
    <>
      <DetailHead title={l.title} facts={`${KIND[l.kind]}, ${LANG_NAMES[l.lang]}, ${l.level}`} />
      <DetailBody>
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)]">
          <div className="prose" dangerouslySetInnerHTML={{ __html: await md(l.about) }} />
          <div className="lg:sticky lg:top-36 lg:self-start">
            <div className="rounded-xl bg-surface p-5 sm:p-7">
              <h2 className="head text-2xl">{count(l.steps.length, "step")}</h2>
              <div className="mt-2">
                <LabProgress lab={l.id} total={total} bar />
              </div>
              <ol className="mt-5 divide-y divide-line border-y border-line">
                {l.steps.map((s, k) => (
                  <li key={s.id}>
                    <Link href={`/workshop/labs/${l.id}/${s.id}/`} className="group flex items-baseline gap-4 py-3.5">
                      <span className="w-4 tabular-nums text-fg-subtle">{k + 1}</span>
                      <span className="link-of-group min-w-0 flex-1 font-semibold">{s.title}</span>
                      <LabProgress lab={l.id} step={s.id} total={s.tasks.length} />
                    </Link>
                  </li>
                ))}
              </ol>
              <Link href={`/workshop/labs/${l.id}/${l.steps[0].id}/`} className="btn-ink mt-6">
                Start with step 1
              </Link>
            </div>
          </div>
        </div>
      </DetailBody>
    </>
  );
}
