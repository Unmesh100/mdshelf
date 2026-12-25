/**
 * Learning paths: ordered steps across the books and the Workshop, in
 * milestones. Steps are built from rules over the content, so a path grows
 * as content is added and never points at something that is missing.
 */
import { count } from "@/lib/format";
import { getBook, getChapters } from "@/lib/content";
import { getPuzzle } from "@/lib/board/puzzles";
import { animations } from "./animations";
import { interviews, KIND_NAMES } from "./interviews";
import { labs } from "./labs";
import { problems } from "./problems";
import { quizzes } from "./quizzes";

export type StepKind = "chapter" | "animation" | "problem" | "lab" | "quiz" | "interview" | "board";
/** A step resolved for the page. `total` is the number of lab tasks, for working out when a lab is done. */
export type PathStep = { kind: StepKind; ref: string; title: string; href: string; detail: string; total?: number };
export type Milestone = { title: string; steps: PathStep[] };
export type Path = { id: string; title: string; about: string; weeks: number; accent: string; milestones: Milestone[] };

const LEVEL = { Easy: 0, Medium: 1, Hard: 2 } as const;
const KIND_LABEL: Record<StepKind, string> = { chapter: "Read", animation: "Watch", problem: "Solve", lab: "Build", quiz: "Quiz", interview: "Interview", board: "Sketch" };
export const stepLabel = (k: StepKind) => KIND_LABEL[k];

function chapterStep(book: string, slug: string): PathStep | null {
  const b = getBook(book);
  const c = getChapters(book).find((x) => x.slug === slug);
  return b && c ? { kind: "chapter", ref: `${book}/${slug}`, title: c.title, href: `/${book}/${slug}/`, detail: `${b.short} ${c.number}, ${c.readingMinutes} min` } : null;
}

const labStep = (id: string): PathStep | null => {
  const l = labs.find((x) => x.id === id);
  return l ? { kind: "lab", ref: l.id, title: l.title, href: `/workshop/labs/${l.id}/`, detail: count(l.steps.length, "step"), total: l.steps.reduce((n, s) => n + s.tasks.length, 0) } : null;
};

const interviewStep = (id: string): PathStep | null => {
  const i = interviews.find((x) => x.id === id);
  return i ? { kind: "interview", ref: i.id, title: i.title, href: `/workshop/interviews/${i.id}/`, detail: `${KIND_NAMES[i.kind]}, ${i.minutes} min` } : null;
};

const quizStep = (book: string): PathStep | null => {
  const q = quizzes.find((x) => x.book === book);
  return q ? { kind: "quiz", ref: q.id, title: q.title, href: `/workshop/quizzes/${q.id}/`, detail: `${q.questions.length} questions` } : null;
};

const boardStep = (id: string): PathStep | null => {
  const p = getPuzzle(id);
  return p ? { kind: "board", ref: p.id, title: p.title, href: `/board/${p.id}/`, detail: `Board puzzle, ${p.difficulty.toLowerCase()}` } : null;
};

const keep = (xs: (PathStep | null | undefined)[]) => xs.filter((x): x is PathStep => !!x);

/** Chapters in groups, each followed by the labs and interviews that practise them. */
function bookMilestones(book: string, groups: { title: string; chapters: number[]; extra?: (PathStep | null)[] }[]): Milestone[] {
  const chapters = getChapters(book);
  const used = new Set<string>();
  return groups.map((g) => {
    const refs = g.chapters.map((n) => chapters.find((c) => c.number === n)).filter((c) => !!c).map((c) => `${book}/${c!.slug}`);
    const practice = [
      ...labs.filter((l) => l.chapters?.some((c) => refs.includes(c))).map((l) => labStep(l.id)),
      ...interviews.filter((i) => i.chapters.some((c) => refs.includes(c))).map((i) => interviewStep(i.id)),
    ].filter((s) => s && !used.has(`${s.kind}:${s.ref}`) && used.add(`${s.kind}:${s.ref}`));
    return { title: g.title, steps: keep([...refs.map((r) => chapterStep(book, r.split("/")[1])), ...practice, ...(g.extra ?? [])]) };
  });
}

function codingPath(): Path {
  const chapters = getChapters("problem-patterns");
  const groups = [
    { title: "Week 1: pointers and windows", n: [1, 2, 3] },
    { title: "Week 2: totals, intervals, searching", n: [4, 5, 6] },
    { title: "Week 3: stacks, heaps, lists", n: [7, 8, 9] },
    { title: "Week 4: trees and graphs", n: [10, 11, 12] },
    { title: "Week 5: choices, tables and bits", n: [13, 14, 15] },
  ];
  const milestones: Milestone[] = groups.map((g) => ({
    title: g.title,
    steps: keep(
      g.n.flatMap((n) => {
        const c = chapters.find((x) => x.number === n);
        if (!c) return [];
        const anim = animations.find((a) => a.pattern === c.slug);
        const probs = problems.filter((p) => p.pattern === c.slug).sort((a, b) => LEVEL[a.difficulty] - LEVEL[b.difficulty]).slice(0, 2);
        return [
          chapterStep("problem-patterns", c.slug),
          anim && { kind: "animation" as const, ref: anim.id, title: anim.title, href: `/workshop/patterns/${anim.id}/`, detail: `${anim.approaches.length} approaches, step by step` },
          ...probs.map((p) => ({ kind: "problem" as const, ref: p.id, title: p.title, href: `/workshop/problems/${p.id}/`, detail: p.difficulty })),
        ];
      }),
    ),
  }));
  milestones.push({ title: "Week 6: under interview conditions", steps: keep([quizStep("problem-patterns"), ...interviews.filter((i) => i.kind === "coding" || i.kind === "review").map((i) => interviewStep(i.id))]) });
  return { id: "coding-interviews", title: "Coding interviews in six weeks", about: "Fifteen patterns, three a week: read the chapter, watch the idea move, then solve problems with it. The last week is timed rounds.", weeks: 6, accent: getBook("problem-patterns")?.accent ?? "", milestones };
}

export function allPaths(): Path[] {
  const sas = getBook("systems-at-scale");
  const owp = getBook("objects-with-purpose");
  const ls = getBook("learning-systems");
  const gs = getBook("generative-systems");
  const pa = getBook("pocket-apps");
  return [
    codingPath(),
    {
      id: "system-design",
      title: "System design from first principles",
      about: "From asking the right questions and rough numbers to whole designs. Labs make each idea concrete; the last weeks are puzzles on the Board and timed design rounds.",
      weeks: 6,
      accent: sas?.accent ?? "",
      milestones: bookMilestones("systems-at-scale", [
        { title: "Foundations", chapters: [1, 2, 3], extra: [boardStep("spread-the-load")] },
        { title: "Speed and scale", chapters: [4, 5, 6], extra: [boardStep("a-growing-cache")] },
        { title: "When things go wrong", chapters: [7, 8] },
        { title: "Whole designs", chapters: [9, 10, 11, 12], extra: [boardStep("short-links"), boardStep("chat-for-millions"), boardStep("file-drop")] },
        { title: "Check yourself", chapters: [], extra: [quizStep("systems-at-scale"), ...interviews.filter((i) => i.kind === "design").map((i) => interviewStep(i.id))] },
      ]),
    },
    {
      id: "clean-objects",
      title: "Objects that are easy to change",
      about: "Design classes from behaviour, keep the lines between them clean, and swap rules without rewriting. Ends with object design and code review rounds.",
      weeks: 4,
      accent: owp?.accent ?? "",
      milestones: bookMilestones("objects-with-purpose", [
        { title: "Shape", chapters: [1, 2, 3] },
        { title: "Change", chapters: [4, 5, 6] },
        { title: "Whole systems", chapters: [7, 8, 9, 10] },
        { title: "Check yourself", chapters: [], extra: [quizStep("objects-with-purpose"), ...interviews.filter((i) => i.kind === "lld").map((i) => interviewStep(i.id))] },
      ]),
    },
    {
      id: "ml-systems",
      title: "Machine learning systems, end to end",
      about: "Framing a problem, data, training and judging models, then serving them and watching for drift; then the same journey for generative models.",
      weeks: 6,
      accent: ls?.accent ?? "",
      milestones: [
        ...bookMilestones("learning-systems", [
          { title: "Framing and data", chapters: [1, 2, 3] },
          { title: "Models and judging them", chapters: [4, 5, 6] },
          { title: "In production", chapters: [7, 8, 9, 10], extra: [quizStep("learning-systems")] },
        ]),
        ...bookMilestones("generative-systems", [
          { title: "How generative models work", chapters: [1, 2, 3, 4] },
          { title: "Building on them", chapters: [5, 6, 7] },
          { title: "Shipping them safely", chapters: [8, 9, 10], extra: [quizStep("generative-systems")] },
        ]),
      ].map((m) => ({ ...m, title: m.title })),
    },
    {
      id: "phone-apps",
      title: "Building for the phone",
      about: "What changes when the computer is in someone’s pocket: flaky networks, a battery, background limits and releases you cannot take back.",
      weeks: 3,
      accent: pa?.accent ?? gs?.accent ?? "",
      milestones: bookMilestones("pocket-apps", [
        { title: "The ground rules", chapters: [1, 2, 3, 4] },
        { title: "Data and sync", chapters: [5, 6, 7] },
        { title: "Shipping", chapters: [8, 9, 10], extra: [quizStep("pocket-apps")] },
      ]),
    },
  ].map((p) => ({ ...p, milestones: p.milestones.filter((m) => m.steps.length > 0) }));
}

export const getPath = (id: string) => allPaths().find((p) => p.id === id);
export const stepCount = (p: Path) => p.milestones.reduce((n, m) => n + m.steps.length, 0);
