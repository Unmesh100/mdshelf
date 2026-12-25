import type { Metadata } from "next";
import Link from "next/link";
import { DataBest } from "@/components/bench/Medal";
import { PageHead } from "@/components/lab/PageHead";
import { dataLabs } from "@/lib/bench/content";

export const metadata: Metadata = {
  title: "Data labs on the Bench",
  description: "Real, openly licensed data, a hidden set of rows and three medals: penguins, cars, bikes, handwritten digits and three novelists.",
};

export default function DataLabsPage() {
  return (
    <>
      <PageHead title="Data labs">Real data, a question, and rows you never get to see. Write one function that learns from the first part and answers for the rest. NumPy, pandas and scikit-learn all run in your browser.</PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <ul className="border-t border-line">
          {dataLabs().map((d) => (
            <li key={d.id} className="border-b border-line">
              <Link href={`/bench/data/${d.id}/`} className="row-link grid gap-x-14 gap-y-3 px-2 py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_12rem]">
                <span className="display text-[clamp(1.5rem,2.4vw,2.125rem)]">{d.title}</span>
                <span className="text-lg text-fg-muted">
                  {d.summary}
                  <span className="mt-1 block text-base text-fg-subtle">{d.teaches}</span>
                </span>
                <DataBest id={d.id} metric={d.metric} />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-[42rem] text-fg-muted">There is no public leaderboard, because this site has no server and keeps no accounts. Your scores stay in this browser. The medals mark what a simple, a careful and a good solution reach.</p>
      </section>
    </>
  );
}
