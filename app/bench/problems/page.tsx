import type { Metadata } from "next";
import { Today } from "@/components/bench/Today";
import { PageHead } from "@/components/lab/PageHead";
import { ProblemList, type ProblemCard } from "@/components/workshop/ProblemList";
import { benchProblems } from "@/lib/bench/content";
import { TOPICS } from "@/lib/bench/topics";
import { topicName } from "@/lib/bench/view";

export const metadata: Metadata = {
  title: "Problems on the Bench",
  description: "Machine learning written out by hand in NumPy: linear algebra, statistics, classic models, neural networks, attention and diffusion, judged in your browser.",
};

export default function BenchProblemsPage() {
  const all = TOPICS.flatMap((t) => benchProblems().filter((p) => p.topic === t.id));
  const cards: ProblemCard[] = all.map((p) => ({
    id: p.id,
    title: p.title,
    summary: p.summary,
    difficulty: p.difficulty,
    pattern: p.topic,
    patternTitle: topicName(p),
    patternNumber: TOPICS.findIndex((t) => t.id === p.topic) + 1,
    tags: p.tags ?? [],
  }));
  return (
    <>
      <PageHead title="Problems">
        Write the pieces of machine learning yourself, in Python with NumPy. Each problem is one function, checked against hidden tests in your browser, with hints, a solution and the reason it works.
      </PageHead>
      <section className="mx-auto max-w-[96rem] space-y-12 px-5 pb-24 sm:px-8">
        <Today problems={all.map((p) => ({ id: p.id, title: p.title, summary: p.summary, difficulty: p.difficulty, topic: topicName(p) }))} />
        <ProblemList cards={cards} base="/bench/problems/" group="subject" />
      </section>
    </>
  );
}
