import type { Metadata } from "next";
import Link from "next/link";
import { SolvedMeter } from "@/components/bench/Solved";
import { PageHead } from "@/components/lab/PageHead";
import { papers } from "@/lib/bench/papers";

export const metadata: Metadata = {
  title: "Papers, rebuilt on the Bench",
  description: "Rebuild well-known machine learning papers piece by piece: the transformer, residual networks, diffusion, word vectors, low-rank adapters and fast serving.",
};

export default function PapersPage() {
  return (
    <>
      <PageHead title="Papers">Six ideas that changed the field, each taken apart into problems you can solve in an evening. Write every piece, in the order the paper needs it.</PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <ul className="border-t border-line">
          {papers.map((p) => (
            <li key={p.id} className="border-b border-line">
              <Link href={`/bench/papers/${p.id}/`} className="row-link grid gap-x-14 gap-y-3 px-2 py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_12rem]">
                <span className="display text-[clamp(1.5rem,2.4vw,2.125rem)]">{p.title}</span>
                <span className="text-lg text-fg-muted">
                  {p.summary}
                  <span className="mt-1 block text-base text-fg-subtle">
                    {p.papers[0].by}, {p.papers[0].year}
                  </span>
                </span>
                <SolvedMeter ids={p.steps.map((s) => s.problem.id)} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
