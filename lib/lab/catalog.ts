import { getBook, getChapters } from "@/lib/content";
import { blueprints, exercises, lessons, modules, sheets } from "./content";
import type { Exercise, Lesson, LabModule, Level, StepRef } from "./types";

/** Server-side lookups over the Lab's content. Broken references fail the build. */

export const lessonHref = (id: string, step?: number) => `/lab/learn/${id}/${step ? `#step-${step}` : ""}`;

export type OutlineLesson = Pick<Lesson, "id" | "title" | "summary" | "minutes" | "level"> & { steps: number };
export type Outline = (Pick<LabModule, "id" | "title" | "about" | "accent"> & { lessons: OutlineLesson[] })[];

/** The course without its steps: light enough to hand to client components. */
export function getOutline(): Outline {
  return modules.map(({ id, title, about, accent, lessons }) => ({
    id,
    title,
    about,
    accent,
    lessons: lessons.map((l) => ({ id: l.id, title: l.title, summary: l.summary, minutes: l.minutes, level: l.level, steps: l.steps.length })),
  }));
}

export const moduleOf = (lessonId: string): LabModule => {
  const found = modules.find((m) => m.lessons.some((l) => l.id === lessonId));
  if (!found) throw new Error(`Lab: no lesson "${lessonId}"`);
  return found;
};

export function getLesson(id: string) {
  const index = lessons.findIndex((l) => l.id === id);
  if (index === -1) return undefined;
  return { lesson: lessons[index], module: moduleOf(id), prev: lessons[index - 1], next: lessons[index + 1] };
}

export type StepLink = { href: string; lesson: string; step: string; accent: string };

/** Turns "caching/4" into a link with names. */
export function stepLink(ref: StepRef): StepLink {
  const [id, at] = ref.split("/");
  const lesson = lessons.find((l) => l.id === id);
  const step = lesson?.steps[Number(at) - 1];
  if (!lesson || !step) throw new Error(`Lab: "${ref}" does not point at a lesson step`);
  return { href: lessonHref(id, Number(at)), lesson: lesson.title, step: step.title, accent: moduleOf(id).accent };
}

export type ChapterLink = { href: string; title: string; number: number; book: string; accent: string; minutes: number };

/** Turns "system-design/05-design-consistent-hashing" into a link with names. */
export function chapterLink(ref: string): ChapterLink {
  const [bookSlug, slug] = ref.split("/");
  const book = getBook(bookSlug);
  const chapter = getChapters(bookSlug).find((c) => c.slug === slug);
  if (!book || !chapter) throw new Error(`Lab: "${ref}" does not point at a chapter`);
  return { href: `/${bookSlug}/${slug}/`, title: chapter.title, number: chapter.number, book: book.short, accent: book.accent, minutes: chapter.readingMinutes };
}

/** The Lab pages that cover a chapter's subject. */
export function labForChapter(book: string, chapter: string) {
  const ref = `${book}/${chapter}`;
  return [
    ...lessons.filter((l) => l.reads?.includes(ref)).map((l) => ({ kind: "Lesson", title: l.title, detail: `${l.steps.length} steps · ${l.minutes} min`, href: lessonHref(l.id) })),
    ...blueprints.filter((b) => b.reads?.includes(ref)).map((b) => ({ kind: "Blueprint", title: b.title, detail: `${b.stages.length} sizes`, href: `/lab/blueprints/${b.id}/` })),
  ];
}

export const EXERCISE_KINDS: { kind: Exercise["kind"]; title: string; about: string }[] = [
  { kind: "incident", title: "Fix the incident", about: "Something is on fire. Choose a fix and watch what it does." },
  { kind: "spot", title: "Spot the weak point", about: "A design that looks fine. Click the parts that will hurt." },
  { kind: "drill", title: "Do the math", about: "Five quick estimates, with new numbers every round." },
  { kind: "quiz", title: "Quick check", about: "Six questions on each part of the course." },
];

export type ExerciseCard = { id: string; kind: Exercise["kind"]; title: string; blurb: string; level: Level; minutes: number; accent: string; size?: number };

export const exerciseCards = (): ExerciseCard[] =>
  exercises.map((e) => ({
    id: e.id,
    kind: e.kind,
    title: e.title,
    blurb: e.blurb,
    level: e.level,
    minutes: e.minutes,
    accent: moduleOf(e.lesson).accent,
    ...(e.kind === "quiz" ? { size: e.questions.length } : e.kind === "drill" ? { size: 5 } : {}),
  }));

export { blueprints, exercises, lessons, modules, sheets };
