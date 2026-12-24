import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "@/components/icons";
import { LabProgress } from "@/components/workshop/LabProgress";
import { LANG_NAMES } from "@/components/workshop/ui";
import { pad } from "@/lib/format";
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
  return l ? { title: `${l.title} — The Workshop`, description: l.summary } : {};
}

const KIND = { lab: "Lab", bug: "Bug hunt", project: "Project" } as const;

export default async function LabPage({ params }: Props) {
  const { lab } = await params;
  const l = getLab(lab);
  if (!l) notFound();
  const total = l.steps.reduce((n, s) => n + s.tasks.length, 0);
  return (
    <div className="mx-auto max-w-[100rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="label text-fg-subtle">
        <Link href="/workshop/labs/" className="hover:text-fg">
          Labs
        </Link>{" "}
        · {KIND[l.kind]} · {LANG_NAMES[l.lang]} · {l.level}
      </p>
      <h1 className="display mt-5 max-w-4xl text-[clamp(2.4rem,6vw,5rem)]">{l.title}</h1>
      <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="prose" dangerouslySetInnerHTML={{ __html: await md(l.about) }} />
        <div>
          <div className="flex items-center justify-between gap-4">
            <p className="label text-fg-subtle">{l.steps.length} steps</p>
            <LabProgress lab={l.id} total={total} bar />
          </div>
          <ol className="mt-4 divide-y divide-line border-y border-line">
            {l.steps.map((s, k) => (
              <li key={s.id}>
                <Link href={`/workshop/labs/${l.id}/${s.id}/`} className="group flex items-center gap-4 py-4 hover:bg-surface sm:px-2">
                  <span className="label text-fg-subtle">{pad(k + 1)}</span>
                  <span className="min-w-0 flex-1 group-hover:underline">{s.title}</span>
                  <LabProgress lab={l.id} step={s.id} total={s.tasks.length} />
                </Link>
              </li>
            ))}
          </ol>
          <Link href={`/workshop/labs/${l.id}/${l.steps[0].id}/`} className="btn-ink mt-8">
            Start <span className="btn-arrow"><ArrowRight className="size-4" /></span>
          </Link>
        </div>
      </div>
    </div>
  );
}
