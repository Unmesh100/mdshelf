import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SolvedDot, SolvedMeter } from "@/components/bench/Solved";
import { AskDesk } from "@/components/desk/AskDesk";
import { FurtherReading } from "@/components/reading/FurtherReading";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { getPaper, papers } from "@/lib/bench/papers";
import { count } from "@/lib/format";
import { readingFor } from "@/lib/reading";
import { md } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return papers.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPaper((await params).id);
  return p ? { title: `${p.title}, rebuilt step by step`, description: p.summary } : {};
}

export default async function PaperPage({ params }: Props) {
  const p = getPaper((await params).id);
  if (!p) notFound();
  return (
    <>
      <DetailHead title={p.title}>{p.summary}</DetailHead>
      <DetailBody>
        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)]">
          <div>
            <div className="prose prose-left" dangerouslySetInnerHTML={{ __html: await md(p.idea) }} />
            <h2 className="head mt-12 text-2xl">{p.papers.length > 1 ? "The papers" : "The paper"}</h2>
            <ul className="mt-3 space-y-3">
              {p.papers.map((x) => (
                <li key={x.url}>
                  <a href={x.url} target="_blank" rel="noopener noreferrer" className="link font-semibold">
                    {x.title}
                  </a>
                  <span className="block text-fg-subtle">
                    {x.by}, {x.year}
                  </span>
                </li>
              ))}
            </ul>
            <FurtherReading items={readingFor(`bench/papers/${p.id}`)} className="mt-12" />
            <AskDesk page={`bench/papers/${p.id}`} about={p.papers.length > 1 ? "these papers" : "this paper"} className="mt-12" />
          </div>
          <div className="lg:sticky lg:top-36 lg:self-start">
            <div className="rounded-xl bg-surface p-5 sm:p-7">
              <h2 className="head text-2xl">Build it in {count(p.steps.length, "step")}</h2>
              <div className="mt-2">
                <SolvedMeter ids={p.steps.map((s) => s.problem.id)} />
              </div>
              <ol className="mt-5 divide-y divide-line border-y border-line">
                {p.steps.map((s, k) => (
                  <li key={s.problem.id}>
                    <Link href={`/bench/problems/${s.problem.id}/`} className="group grid grid-cols-[1rem_minmax(0,1fr)_auto] gap-x-4 py-4">
                      <span className="tabular-nums text-fg-subtle">{k + 1}</span>
                      <span>
                        <span className="link-of-group font-semibold">{s.problem.title}</span>
                        <span className="mt-0.5 block text-fg-muted">{s.why}</span>
                      </span>
                      <span className="pt-1">
                        <SolvedDot id={s.problem.id} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
        <section className="mt-16 border-t border-line pt-12" aria-labelledby="after">
          <h2 id="after" className="display text-[clamp(1.75rem,3vw,2.5rem)]">
            Once you have built it
          </h2>
          <div className="prose prose-left mt-5" dangerouslySetInnerHTML={{ __html: await md(p.after) }} />
        </section>
      </DetailBody>
    </>
  );
}
