import type { RoomLink } from "@/components/workshop/ProblemRoom";
import { chapterLink } from "@/lib/workshop/view";
import { benchProblems, lessons, type BenchProblem } from "./content";
import { papers } from "./papers";
import { getTopic } from "./topics";

export const topicName = (p: BenchProblem) => getTopic(p.topic)?.name ?? p.topic;

/** What goes with a problem: the lesson that shows it, the paper that uses it, the chapter behind it, and what to solve next. */
export function goesWith(p: BenchProblem): RoomLink[] {
  const own = benchProblems().filter((x) => x.topic === p.topic);
  const next = own[own.findIndex((x) => x.id === p.id) + 1];
  return [
    ...lessons()
      .filter((l) => l.tries.includes(p.id))
      .map((l) => ({ kind: "See it move", title: l.title, href: `/bench/lessons/${l.id}/` })),
    ...papers.filter((x) => x.steps.some((s) => s.problem.id === p.id)).map((x) => ({ kind: "Paper track", title: x.title, href: `/bench/papers/${x.id}/` })),
    ...p.reads.flatMap((r) => {
      const c = chapterLink(r);
      return c ? [{ kind: "Chapter", ...c }] : [];
    }),
    ...(next ? [{ kind: "Next problem", title: next.title, href: `/bench/problems/${next.id}/` }] : []),
  ];
}
