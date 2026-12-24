import type { Metadata } from "next";
import { PageHead } from "@/components/lab/PageHead";
import { ProblemList, type ProblemCard } from "@/components/workshop/ProblemList";
import { problems } from "@/lib/workshop/problems";
import { patternChapter } from "@/lib/workshop/view";

export const metadata: Metadata = {
  title: "Problems — The Workshop",
  description: "Coding problems you solve in the browser, in Python or JavaScript, judged on hidden tests with a meter for how your code grows.",
};

export default function ProblemsPage() {
  const cards: ProblemCard[] = problems.map((p) => {
    const ch = patternChapter(p.pattern);
    return { id: p.id, title: p.title, summary: p.summary, difficulty: p.difficulty, pattern: p.pattern, patternTitle: ch?.title ?? p.pattern, patternNumber: ch?.number ?? 99, tags: p.tags ?? [] };
  });
  return (
    <>
      <PageHead label="(Problems)" title={<>Write it, <em>then prove it.</em></>}>
        Each problem practises a pattern from the Problem Patterns book. Write Python or JavaScript in the browser, run it on the examples, then submit it to hidden tests. Nothing is installed and nothing leaves your machine.
      </PageHead>
      <section className="mx-auto max-w-[100rem] px-5 pb-24 sm:px-8">
        <ProblemList cards={cards} />
      </section>
    </>
  );
}
