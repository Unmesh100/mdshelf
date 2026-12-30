import { books, getChapter, getChapters } from "@/lib/content";
import { puzzles } from "@/lib/board/puzzles";
import { labEntries } from "@/lib/lab/search-entries";
import { extractHeadings } from "@/lib/markdown";
import type { SearchEntry } from "@/lib/search";
import { DESK_OPEN } from "@/lib/site";
import { benchProblems, dataLabs, lessons } from "@/lib/bench/content";
import { papers } from "@/lib/bench/papers";
import { plans } from "@/lib/bench/plans";
import { projects } from "@/lib/bench/projects";
import { SETS } from "@/lib/bench/sets";
import { getSubject } from "@/lib/bench/topics";
import { topicName } from "@/lib/bench/view";
import { animations } from "@/lib/workshop/animations";
import { interviews, KIND_NAMES } from "@/lib/workshop/interviews";
import { labs } from "@/lib/workshop/labs";
import { problems } from "@/lib/workshop/problems";
import { quizzes } from "@/lib/workshop/quizzes";

export const dynamic = "force-static";

/** Static JSON index of every chapter, section heading, Lab page, puzzle, Workshop item and Bench item, fetched lazily by the search dialog. */
export function GET() {
  const entries: SearchEntry[] = [];
  for (const book of books) {
    for (const meta of getChapters(book.slug)) {
      const href = `/${book.slug}/${meta.slug}/`;
      const common = { book: book.slug, bookShort: book.short, accent: book.accent, chapter: meta.title, number: meta.number };
      entries.push({ kind: "chapter", title: meta.title, href, ...common });
      const { source } = getChapter(book.slug, meta.slug)!;
      for (const h of extractHeadings(source)) {
        entries.push({ kind: "section", title: h.text, href: `${href}#${h.id}`, ...common });
      }
    }
  }
  const board: SearchEntry[] = puzzles.map((p, i) => ({
    kind: "puzzle",
    title: p.title,
    href: `/board/${p.id}/`,
    book: "board",
    bookShort: "The Board",
    accent: "#2443d6",
    chapter: `The Board, ${p.difficulty.toLowerCase()}`,
    number: i + 1,
    words: [...p.functional, p.description].join(" "),
  }));
  const shop = { book: "workshop", bookShort: "The Workshop", accent: "#1f7a52" };
  const workshop: SearchEntry[] = [
    ...problems.map((p, i) => ({ ...shop, kind: "problem" as const, title: p.title, href: `/workshop/problems/${p.id}/`, chapter: `${p.difficulty}`, number: i + 1, words: [p.summary, p.pattern.replace(/^\d+-/, "").replace(/-/g, " "), ...(p.tags ?? [])].join(" ") })),
    ...animations.map((a, i) => ({ ...shop, kind: "animated" as const, title: a.title, href: `/workshop/patterns/${a.id}/`, chapter: "Step by step", number: i + 1, words: [a.summary, a.pattern.replace(/^\d+-/, "").replace(/-/g, " "), ...a.approaches.map((x) => x.label)].join(" ") })),
    ...labs.map((l, i) => ({ ...shop, kind: "practice-lab" as const, title: l.title, href: `/workshop/labs/${l.id}/`, chapter: l.kind === "bug" ? "Bug hunt" : l.kind === "project" ? "Project" : l.level, number: i + 1, words: [l.summary, l.lang, ...l.steps.map((s) => s.title)].join(" ") })),
    ...quizzes.map((q, i) => ({ ...shop, kind: "quiz" as const, title: q.title, href: `/workshop/quizzes/${q.id}/`, chapter: `${q.questions.length} questions`, number: i + 1, words: q.about })),
    ...interviews.map((x, i) => ({ ...shop, kind: "interview" as const, title: x.title, href: `/workshop/interviews/${x.id}/`, chapter: KIND_NAMES[x.kind], number: i + 1, words: `${x.summary} mock interview` })),
    ...(DESK_OPEN ? [{ ...shop, kind: "interview" as const, title: "Company briefs", href: "/workshop/companies/", chapter: "What a company’s engineers write about", number: interviews.length + 1, words: "company employer prepare engineering blog" }] : []),
  ];
  const seat = { book: "bench", bookShort: "The Bench", accent: "#e8552b" };
  const bench: SearchEntry[] = [
    ...benchProblems().map((p, i) => ({ ...seat, kind: "problem" as const, title: p.title, href: `/bench/problems/${p.id}/`, chapter: `${topicName(p)}, ${p.difficulty.toLowerCase()}`, number: i + 1, words: [p.summary, ...(p.tags ?? [])].join(" ") })),
    ...lessons().map((l, i) => ({ ...seat, kind: "lesson" as const, title: l.title, href: `/bench/lessons/${l.id}/`, chapter: getSubject(l.subject)?.name ?? "", number: i + 1, words: l.summary })),
    ...papers.map((p, i) => ({ ...seat, kind: "paper" as const, title: p.title, href: `/bench/papers/${p.id}/`, chapter: p.papers.map((x) => x.title).join(", "), number: i + 1, words: p.summary })),
    ...dataLabs().map((d, i) => ({ ...seat, kind: "data-lab" as const, title: d.title, href: `/bench/data/${d.id}/`, chapter: d.teaches, number: i + 1, words: `${d.summary} dataset pandas scikit-learn` })),
    ...projects().map((l, i) => ({ ...seat, kind: "practice-lab" as const, title: l.title, href: `/bench/projects/${l.id}/`, chapter: "Project", number: i + 1, words: [l.summary, ...l.steps.map((s) => s.title)].join(" ") })),
    ...SETS.map((s, i) => ({ ...seat, kind: "timed-set" as const, title: s.name.endsWith(" set") ? s.name : `${s.name}, timed set`, href: `/bench/sets/${s.id}/`, chapter: `${s.minutes} minutes`, number: i + 1, words: `${s.about} assessment contest` })),
    ...plans().map((p, i) => ({ ...seat, kind: "plan" as const, title: p.title, href: p.href, chapter: `${p.milestones.length} parts`, number: i + 1, words: `${p.about} study plan roadmap` })),
    { ...seat, kind: "arena", title: "The Nut Garden", href: "/bench/arena/", chapter: "Write a player and let it compete", number: 1, words: "arena game bot agent competition opponents squirrel" },
  ];
  return Response.json([...entries, ...labEntries(), ...board, ...workshop, ...bench]);
}
