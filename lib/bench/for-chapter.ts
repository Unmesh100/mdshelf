/** What on the Bench goes with one book chapter, for the chapter page. */
import { benchProblems, dataLabs, lessons } from "./content";
import { projects } from "./projects";

type Item = { kind: string; title: string; href: string };
const MOST = 8;

export function benchFor(book: string, chapter: string): Item[] {
  const ref = `${book}/${chapter}`;
  const first: Item[] = [
    ...projects().filter((l) => l.chapters?.includes(ref)).map((l) => ({ kind: "Project", title: l.title, href: `/bench/projects/${l.id}/` })),
    ...dataLabs().filter((d) => d.reads.includes(ref)).map((d) => ({ kind: "Data lab", title: d.title, href: `/bench/data/${d.id}/` })),
    ...lessons().filter((l) => l.reads.includes(ref)).map((l) => ({ kind: "Lesson", title: l.title, href: `/bench/lessons/${l.id}/` })),
  ].slice(0, 5);
  const problems = benchProblems().filter((p) => p.reads.includes(ref)).map((p) => ({ kind: p.difficulty, title: p.title, href: `/bench/problems/${p.id}/` }));
  const room = MOST - first.length;
  const more = problems.length - room;
  // A line that says "1 more" takes as much space as the problem itself.
  return more > 1 ? [...first, ...problems.slice(0, room), { kind: "On the Bench", title: `${more} more problems`, href: "/bench/problems/" }] : [...first, ...problems];
}
