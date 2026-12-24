/**
 * Practice sheets. Curated sheets are built from rules over the problem set,
 * so they grow as problems are added. Learners' own sheets live in the
 * browser under "workshop-sheets" and travel as links.
 */
import { getChapters } from "@/lib/content";
import { problems } from "./problems";
import type { ProblemSummary, SheetSection } from "./sheet-codec";
import type { Problem } from "./types";

export type { ProblemSummary, SheetSection } from "./sheet-codec";

export type Sheet = { id: string; title: string; about: string; sections: SheetSection[] };

const ORDER = { Easy: 0, Medium: 1, Hard: 2 } as const;

function byPattern(list: Problem[]): SheetSection[] {
  return getChapters("problem-patterns")
    .map((c) => ({ title: `${c.number}. ${c.title}`, problems: list.filter((p) => p.pattern === c.slug).map((p) => p.id) }))
    .filter((s) => s.problems.length > 0);
}

export function curatedSheets(): Sheet[] {
  const sorted = [...problems].sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty] || a.title.localeCompare(b.title));
  const firstOfEach = getChapters("problem-patterns")
    .map((c) => sorted.find((p) => p.pattern === c.slug && p.difficulty === "Medium") ?? sorted.find((p) => p.pattern === c.slug))
    .filter((p): p is Problem => !!p);
  return [
    { id: "warm-up", title: "Warm-up", about: "Every Easy problem, pattern by pattern. A good first week.", sections: byPattern(sorted.filter((p) => p.difficulty === "Easy")) },
    { id: "one-of-each", title: "One of each", about: "One problem for every pattern, Medium where there is one. The fastest way to find your weak spots.", sections: [{ title: "Fifteen patterns", problems: firstOfEach.map((p) => p.id) }] },
    { id: "the-hard-ones", title: "The hard ones", about: "Every Hard problem. Do these once the patterns feel familiar.", sections: byPattern(sorted.filter((p) => p.difficulty === "Hard")) },
    { id: "everything", title: "Everything, in book order", about: "All problems, grouped by the chapter that teaches their pattern, easiest first.", sections: byPattern(sorted) },
  ].filter((s) => s.sections.length > 0);
}

export function problemSummaries(): ProblemSummary[] {
  const titles = new Map(getChapters("problem-patterns").map((c) => [c.slug, c.title]));
  return problems.map((p) => ({ id: p.id, title: p.title, pattern: p.pattern, patternTitle: titles.get(p.pattern) ?? p.pattern, difficulty: p.difficulty }));
}
