import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { Seen } from "@/components/workshop/Seen";
import { animations } from "@/lib/workshop/animations";
import { patternChapter } from "@/lib/workshop/view";
import { pad } from "@/lib/format";

export const metadata: Metadata = {
  title: "Animated algorithms — The Workshop",
  description: "Watch each problem-solving pattern run step by step, brute force beside the better way, on inputs you choose.",
};

export default function PatternsPage() {
  const rows = animations
    .map((a) => ({ a, ch: patternChapter(a.pattern) }))
    .sort((x, y) => (x.ch?.number ?? 99) - (y.ch?.number ?? 99) || x.a.title.localeCompare(y.a.title));
  return (
    <>
      <PageHead label="(Animated)" title={<>Watch it <em>think.</em></>}>
        Each pattern from the Problem Patterns book, run one step at a time. Follow the pointers, the highlighted line and the variables, put the brute force beside the better way, and try your own input.
      </PageHead>
      <section className="mx-auto max-w-[100rem] px-5 pb-24 sm:px-8">
        <ol className="divide-y divide-line border-y border-line">
          {rows.map(({ a, ch }) => (
            <li key={a.id}>
              <Link href={`/workshop/patterns/${a.id}/`} className="group grid gap-x-8 gap-y-1 py-5 transition-colors hover:bg-surface sm:grid-cols-[3rem_minmax(0,1fr)_14rem] sm:items-baseline sm:px-2">
                <span className="label text-fg-subtle">{ch ? pad(ch.number) : "··"}</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-3 text-lg font-medium group-hover:underline">
                    <Seen kind="animation" id={a.id} />
                    {a.title}
                  </span>
                  <span className="mt-1 block text-[0.92rem] text-fg-muted">{a.summary}</span>
                </span>
                <span className="text-[0.86rem] text-fg-subtle">
                  {ch?.title}
                  <span className="block">{a.approaches.map((x) => x.label).join(" vs ")}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
