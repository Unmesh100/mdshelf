"use client";

import { useSyncExternalStore } from "react";

/** What the learner has done in the Workshop, kept in this browser only. */
export type WorkshopProgress = {
  problems: Record<string, { solved: boolean; tries: number; lang?: string; when: number }>;
  /** labId → chapterId → the ids of tasks that passed. */
  labs: Record<string, Record<string, { passed: string[]; done: boolean; when: number }>>;
  animations: Record<string, { seen: boolean; when: number }>;
  quizzes: Record<string, { best: number; of: number; attempts: number; when: number; timed?: boolean }>;
  interviews: Record<string, { score: number; of: number; when: number }>;
  /** Bench lessons whose check questions were answered. */
  lessons: Record<string, { right: number; of: number; when: number }>;
  /** Best score on each data lab's hidden rows, with the medal it earned: 0 for none, up to 3. */
  data: Record<string, { best: number; medal: number; tries: number; when: number }>;
  /** Arena record against each house bot. */
  arena: Record<string, { won: number; lost: number; drawn: number; when: number }>;
  /** Timed sets finished, by set id. */
  sets: Record<string, { points: number; of: number; seconds: number; when: number }>;
  /** Chapters read to the end, as "book/chapter" → when. */
  reads: Record<string, number>;
  /** Path steps marked done by hand, as "path:index". */
  ticks: string[];
  /** Paths the learner has chosen to follow. */
  paths: string[];
  /** Days with any activity, as YYYY-MM-DD in local time. */
  days: string[];
};

const KEY = "workshop-progress";
const CODE = "workshop-code:";
const EMPTY: WorkshopProgress = { problems: {}, labs: {}, animations: {}, quizzes: {}, interviews: {}, lessons: {}, data: {}, arena: {}, sets: {}, reads: {}, ticks: [], paths: [], days: [] };

let state: WorkshopProgress | null = null;
const listeners = new Set<() => void>();

function read(): WorkshopProgress {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") return { ...EMPTY, ...(saved as Partial<WorkshopProgress>) };
  } catch {
    // Storage blocked or damaged: start fresh for this visit.
  }
  return EMPTY;
}

const current = () => (state ??= read());

export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function commit(next: WorkshopProgress) {
  const day = today();
  if (!next.days.includes(day)) next = { ...next, days: [...next.days, day].slice(-400) };
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: progress lasts until the tab closes.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      state = read();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWorkshop(): WorkshopProgress {
  return useSyncExternalStore(subscribe, current, () => EMPTY);
}

export const getWorkshop = current;

export function recordProblem(id: string, solved: boolean, lang: string) {
  const s = current();
  const was = s.problems[id];
  commit({
    ...s,
    problems: { ...s.problems, [id]: { solved: solved || !!was?.solved, tries: (was?.tries ?? 0) + 1, lang: solved ? lang : was?.lang ?? lang, when: Date.now() } },
  });
}

export function recordTasks(lab: string, chapter: string, passed: string[], total: number) {
  const s = current();
  const chapters = s.labs[lab] ?? {};
  const before = chapters[chapter]?.passed ?? [];
  const all = [...new Set([...before, ...passed])];
  commit({ ...s, labs: { ...s.labs, [lab]: { ...chapters, [chapter]: { passed: all, done: all.length >= total, when: Date.now() } } } });
}

export function recordRead(ref: string) {
  const s = current();
  if (s.reads[ref]) return;
  commit({ ...s, reads: { ...s.reads, [ref]: Date.now() } });
}

export function tickStep(key: string, on: boolean) {
  const s = current();
  const has = s.ticks.includes(key);
  if (has === on) return;
  commit({ ...s, ticks: on ? [...s.ticks, key] : s.ticks.filter((k) => k !== key) });
}

export function recordAnimation(id: string) {
  const s = current();
  if (s.animations[id]?.seen) return;
  commit({ ...s, animations: { ...s.animations, [id]: { seen: true, when: Date.now() } } });
}

export function recordQuiz(id: string, score: number, of: number, timed = false) {
  const s = current();
  const was = s.quizzes[id];
  // Mock exams vary in length, so the best result is the best share, kept with its own total.
  const top = was && was.best / Math.max(1, was.of) > score / Math.max(1, of) ? { best: was.best, of: was.of } : { best: score, of };
  commit({ ...s, quizzes: { ...s.quizzes, [id]: { ...top, attempts: (was?.attempts ?? 0) + 1, when: Date.now(), timed: timed || was?.timed } } });
}

const MISTAKES = "workshop-mistakes";

/** Questions answered wrongly and not yet answered rightly since, as "quizId:questionId". */
export function loadMistakes(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(MISTAKES) ?? "[]");
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function recordAnswers(right: string[], wrong: string[]) {
  const set = new Set(loadMistakes());
  for (const k of right) set.delete(k);
  for (const k of wrong) set.add(k);
  try {
    localStorage.setItem(MISTAKES, JSON.stringify([...set]));
  } catch {
    // Storage full or blocked.
  }
}

export function recordInterview(id: string, score: number, of: number) {
  const s = current();
  const was = s.interviews[id];
  commit({ ...s, interviews: { ...s.interviews, [id]: { score: Math.max(score, was?.score ?? 0), of, when: Date.now() } } });
}

export function recordLesson(id: string, right: number, of: number) {
  const s = current();
  commit({ ...s, lessons: { ...s.lessons, [id]: { right: Math.max(right, s.lessons[id]?.right ?? 0), of, when: Date.now() } } });
}

export function recordData(id: string, score: number, medal: number, higherIsBetter: boolean) {
  const s = current();
  const was = s.data[id];
  const best = !was ? score : higherIsBetter ? Math.max(was.best, score) : Math.min(was.best, score);
  commit({ ...s, data: { ...s.data, [id]: { best, medal: Math.max(medal, was?.medal ?? 0), tries: (was?.tries ?? 0) + 1, when: Date.now() } } });
}

export function recordArena(bot: string, won: number, lost: number, drawn: number) {
  const s = current();
  const was = s.arena[bot] ?? { won: 0, lost: 0, drawn: 0 };
  commit({ ...s, arena: { ...s.arena, [bot]: { won: was.won + won, lost: was.lost + lost, drawn: was.drawn + drawn, when: Date.now() } } });
}

/** Keep the best result of a timed set: more points, then less time. */
export function recordSet(id: string, points: number, of: number, seconds: number) {
  const s = current();
  const was = s.sets[id];
  if (was && (was.points > points || (was.points === points && was.seconds <= seconds))) return commit({ ...s });
  commit({ ...s, sets: { ...s.sets, [id]: { points, of, seconds, when: Date.now() } } });
}

export function followPath(id: string, on: boolean) {
  const s = current();
  const paths = on ? [...new Set([...s.paths, id])] : s.paths.filter((p) => p !== id);
  commit({ ...s, paths });
}

/** Saved code for one editor, such as "problem:two-sum:python". */
export function loadCode(scope: string): string | null {
  try {
    return localStorage.getItem(CODE + scope);
  } catch {
    return null;
  }
}

export function saveCode(scope: string, text: string) {
  try {
    localStorage.setItem(CODE + scope, text);
  } catch {
    // Full or blocked storage: the code stays in the editor for this visit.
  }
}

/** Forget the code of an interview or duel, so the next round starts from the blank starter. */
export function clearRound(round: "interview" | "duel" | "set", problem: string) {
  for (const lang of ["python", "javascript"]) clearCode(`${round}:${problem}:${lang}`);
}

export function clearCode(scope: string) {
  try {
    localStorage.removeItem(CODE + scope);
  } catch {
    // Nothing to clear.
  }
}

export type Submission = { when: number; lang: string; verdict: string; passed: number; total: number; ms?: number; code: string };

const SUBS = "workshop-subs:";

/** The last 20 submissions to one problem, newest first. */
export function loadSubmissions(id: string): Submission[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SUBS + id) ?? "[]");
    return Array.isArray(saved) ? (saved as Submission[]) : [];
  } catch {
    return [];
  }
}

export function addSubmission(id: string, sub: Submission): Submission[] {
  const all = [sub, ...loadSubmissions(id)].slice(0, 20);
  try {
    localStorage.setItem(SUBS + id, JSON.stringify(all));
  } catch {
    // Storage full: keep them for this visit only.
  }
  return all;
}

/** Consecutive days up to today (or yesterday, so a streak survives until midnight). */
export function streak(days: string[]): number {
  const have = new Set(days);
  const d = new Date();
  if (!have.has(today(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (have.has(today(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Keys that belong to the learner and travel in an export. */
const saveable = (k: string) =>
  k === KEY || k === "lab-progress" || k === "workshop-lang" || k === MISTAKES || k === "workshop-sheets" || k === "workshop-pace" || k === "workshop-ai" || [CODE, SUBS, "board:", "notes:"].some((p) => k.startsWith(p));

/** Everything the learner has saved, for export. The AI key is left out on purpose. */
export function exportAll(): string {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (saveable(k)) out[k] = localStorage.getItem(k)!;
  }
  return JSON.stringify({ app: "mdshelf", version: 1, saved: new Date().toISOString(), data: out }, null, 2);
}

/** Restore an export. Returns the number of entries written. */
export function importAll(text: string): number {
  const parsed = JSON.parse(text) as { app?: string; data?: Record<string, string> };
  if (parsed.app !== "mdshelf" || !parsed.data) throw new Error("This file is not an mdshelf export.");
  let n = 0;
  for (const [k, v] of Object.entries(parsed.data)) {
    if (typeof v !== "string") continue;
    if (saveable(k)) {
      localStorage.setItem(k, v);
      n++;
    }
  }
  state = read();
  for (const listener of listeners) listener();
  return n;
}
