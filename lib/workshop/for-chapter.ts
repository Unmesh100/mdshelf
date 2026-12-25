/** Workshop practice that goes with one book chapter, for the chapter page. */
import { count } from "@/lib/format";
import { animations } from "./animations";
import { interviews, KIND_NAMES, roundName } from "./interviews";
import { labs } from "./labs";
import { problems } from "./problems";
import { quizzes } from "./quizzes";

export type Practice = { kind: string; title: string; href: string; detail: string };

export function practiceFor(book: string, chapter: string): Practice[] {
  const ref = `${book}/${chapter}`;
  const out: Practice[] = [];
  if (book === "problem-patterns") {
    for (const a of animations.filter((x) => x.pattern === chapter)) out.push({ kind: "Animated", title: a.title, href: `/workshop/patterns/${a.id}/`, detail: `${a.approaches.length} approaches` });
    for (const p of problems.filter((x) => x.pattern === chapter)) out.push({ kind: "Problem", title: p.title, href: `/workshop/problems/${p.id}/`, detail: p.difficulty });
  }
  for (const l of labs.filter((x) => x.chapters?.includes(ref))) out.push({ kind: "Lab", title: l.title, href: `/workshop/labs/${l.id}/`, detail: count(l.steps.length, "step") });
  for (const i of interviews.filter((x) => x.chapters.includes(ref))) out.push({ kind: "Interview", title: roundName(i), href: `/workshop/interviews/${i.id}/`, detail: KIND_NAMES[i.kind] });
  for (const q of quizzes.filter((x) => x.book === book)) {
    const n = q.questions.filter((x) => x.see === chapter).length;
    if (n) out.push({ kind: "Quiz", title: q.title, href: `/workshop/quizzes/${q.id}/`, detail: `${n} on this chapter` });
  }
  return out;
}
