import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { Seen } from "@/components/workshop/Seen";
import { animations } from "@/lib/workshop/animations";
import { patternChapter } from "@/lib/workshop/view";

export const metadata: Metadata = {
  title: "Animated algorithms in the Workshop",
  description: "Watch each problem-solving pattern run step by step, brute force beside the better way, on inputs you choose.",
};

export default function PatternsPage() {
  const rows = animations
    .map((a) => ({ a, ch: patternChapter(a.pattern) }))
    .sort((x, y) => (x.ch?.number ?? 99) - (y.ch?.number ?? 99) || x.a.title.localeCompare(y.a.title));
  return (
    <>
      <PageHead title="Animated patterns">
        Each pattern from the Problem Patterns book, run one step at a time. Follow the pointers, the highlighted line and the variables, put the brute force beside the better way, and try your own input.
      </PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <ol className="divide-y divide-line border-y border-line">
          {rows.map(({ a, ch }) => (
            <li key={a.id}>
              <Link href={`/workshop/patterns/${a.id}/`} className="row-link grid grid-cols-[1.25rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1 px-2 py-4 lg:grid-cols-[1.25rem_minmax(0,5fr)_minmax(0,6fr)_minmax(0,4fr)] lg:gap-x-6">
                <Seen kind="animation" id={a.id} />
                <span className="head text-lg">{a.title}</span>
                <span className="text-fg-muted max-lg:col-start-2">{a.summary}</span>
                <span className="text-fg-subtle max-lg:col-start-2">{ch && `Chapter ${ch.number}, ${ch.title}`}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
