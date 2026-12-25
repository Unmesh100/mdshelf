/** Shared shapes for the Workshop: problems, labs, animations, quizzes and interviews. */

import type { Lang } from "./runner";

export type Difficulty = "Easy" | "Medium" | "Hard";

/**
 * How an answer is compared with the expected one, after both are turned into
 * JSON so that Python and JavaScript answers compare alike.
 * - exact: equal, including order.
 * - unordered: the outer list may be in any order.
 * - unordered-deep: the outer list and each inner list may be in any order.
 * - float: numbers within one part in a million.
 */
export type Compare = "exact" | "unordered" | "unordered-deep" | "float";

export type Case = { args: unknown[]; expected: unknown };

export type CodeLang = Extract<Lang, "python" | "javascript">;

/**
 * How an argument reaches a Python function that works on arrays. JSON cannot
 * tell 1 from 1.0, so the type is written down: a float array, an integer
 * array, a float, or the plain JSON value.
 */
export type ArgKind = "array" | "ints" | "float" | "plain";

export type Problem = {
  id: string;
  title: string;
  /** Slug of the Problem Patterns chapter it practises, e.g. "02-sliding-windows". */
  pattern: string;
  difficulty: Difficulty;
  /** One sentence for lists. */
  summary: string;
  /** Markdown. */
  statement: string;
  /** Parameter names, in order, for showing examples. */
  params: string[];
  /** The function the learner writes, per language (snake_case and camelCase). */
  entry: Record<CodeLang, string>;
  starter: Record<CodeLang, string>;
  solution: Record<CodeLang, string>;
  /** Markdown: why the solution works and what it costs. */
  explanation: string;
  /** The complexity of the solution, e.g. "O(n)". */
  best: string;
  examples: Case[];
  tests: Case[];
  compare?: Compare;
  /** The answer is this argument after the call, for problems solved in place. */
  inPlace?: number;
  hints: string[];
  /** Milliseconds allowed for all the hidden tests together. */
  limitMs?: number;
  /**
   * JavaScript source of a function (n) => args that builds an input of size n
   * for the complexity meter, such as "(n) => [Array.from({ length: n }, (_, i) => i)]".
   * Kept as text so it can travel from the server-built page to the browser.
   */
  growth?: string;
  tags?: string[];
  /** Languages it can be solved in. Both, unless it says otherwise. */
  langs?: CodeLang[];
  /** Python packages to load before running, such as "numpy". */
  packages?: string[];
  /** One for each parameter, when the function takes arrays. */
  kinds?: ArgKind[];
  /** Where its page and its hidden tests live, when that is not the Workshop. */
  home?: { page: string; tests: string };
};

/** A problem as the browser receives it: text rendered, and the hidden tests left out (they are fetched on Submit). */
export type ProblemView = Omit<Problem, "statement" | "explanation" | "tests"> & { statementHtml: string; explanationHtml: string; testCount: number };

export type Verdict = "accepted" | "wrong" | "error" | "slow";

/** One multiple-choice question. Text fields are markdown (inline code and short code blocks are fine). */
export type QuizQuestion = {
  /** Unique within its quiz, such as "q07". */
  id: string;
  q: string;
  options: string[];
  /** Index of the right option. */
  answer: number;
  /** Why the answer is right, and why the tempting wrong ones are wrong. */
  explain: string;
  /** Slug of the chapter in the same book that teaches this, such as "04-caching-with-care". */
  see: string;
};

export type Quiz = {
  id: string;
  title: string;
  /** Book slug, such as "systems-at-scale". */
  book: string;
  about: string;
  questions: QuizQuestion[];
};

/** A quiz as the browser receives it, with its markdown rendered. */
export type QuizView = Omit<Quiz, "questions"> & {
  questions: (Omit<QuizQuestion, "q" | "options" | "explain"> & { q: string; options: string[]; explain: string; seeTitle: string; seeHref: string })[];
};

/** A SQL check: compare a query file's result with rows, or run files and then a query that must return a true value. */
export type SqlCheck =
  | { kind: "rows"; file: string; before?: string[]; rows: (string | number | null)[][]; ordered?: boolean; columns?: string[] }
  | { kind: "check"; run: string[]; sql: string; message?: string };

/**
 * One hidden check. For Python and JavaScript, `code` runs after the learner's
 * files are in place: Python imports them (`from cart import Cart`) and uses
 * plain `assert`; JavaScript uses `require("./cart")` and the `assert` helper
 * (ok, equal, notEqual, deepEqual, close, throws, rejects). For SQL, `sql`.
 */
export type LabTest = { id: string; name: string; code?: string; sql?: SqlCheck };

export type LabTask = {
  id: string;
  title: string;
  /** Markdown: what to do. */
  body: string;
  tests: LabTest[];
  hints: string[];
};

export type LabStep = {
  id: string;
  title: string;
  /** Markdown: the idea of this step and what to build. */
  body: string;
  /** File name → starting text. Each step starts from its own files. */
  files: Record<string, string>;
  /** Files the learner reads but does not edit, such as given helpers or the schema. */
  readOnly?: string[];
  /** The file Run executes (Python and JavaScript), or the query file Run shows (SQL). */
  main: string;
  tasks: LabTask[];
  /** File name → finished text, for "Show solution". */
  solution: Record<string, string>;
};

export type Lab = {
  id: string;
  title: string;
  /** lab: build something step by step. bug: find and fix bugs. project: a bigger build you can download. */
  kind: "lab" | "bug" | "project";
  lang: "python" | "javascript" | "sql";
  level: "Beginner" | "Intermediate" | "Advanced";
  /** One sentence for lists. */
  summary: string;
  /** Markdown shown on the lab's first page. */
  about: string;
  /** Chapters the lab practises, as "book/chapter". */
  chapters?: string[];
  /** SQL only: the schema and rows every check starts from. */
  setup?: string;
  /** Python packages to load before running, such as "numpy". */
  packages?: string[];
  /** Where its pages are, when not under /workshop/labs/. */
  home?: string;
  steps: LabStep[];
};

export type LabStepView = Omit<LabStep, "body" | "tasks"> & {
  bodyHtml: string;
  tasks: (Omit<LabTask, "body"> & { bodyHtml: string })[];
};

/** One beat of a written round (LLD or system design): a prompt, what a strong answer covers, and a model answer shown afterwards. */
export type Beat = {
  id: string;
  title: string;
  /** Markdown: what the interviewer asks. */
  prompt: string;
  /** Suggested minutes for this beat. */
  minutes: number;
  /** Points a strong answer covers, for self-review afterwards. */
  rubric: string[];
  /** Markdown: one good answer. */
  model: string;
};

/** A real problem in the review code, found when a comment lands on one of its lines. */
export type ReviewIssue = { id: string; lines: number[]; severity: "high" | "medium" | "low"; title: string; explain: string };
/** A line that looks wrong but is fine; flagging it costs a point. */
export type ReviewHerring = { lines: number[]; explain: string };

export type Interview = {
  id: string;
  title: string;
  kind: "coding" | "review" | "lld" | "design";
  level: "Junior" | "Mid" | "Senior";
  /** Whole minutes on the clock. */
  minutes: number;
  summary: string;
  /** Markdown: the brief read before the clock starts. */
  brief: string;
  /** Chapters this round draws on, as "book/chapter" slugs. */
  chapters: string[];
  /** coding: a problem id from content/problems, and what the interviewer says to clarifying questions. */
  coding?: { problem: string; clarify: { q: string; a: string }[]; followUps: string[] };
  /** review: one file with its pull-request description, and the key. */
  review?: { file: string; lang: "python" | "javascript" | "sql"; description: string; code: string; issues: ReviewIssue[]; herrings: ReviewHerring[] };
  /** lld and design: the beats. design may name a Board puzzle to sketch on. */
  beats?: Beat[];
  board?: string;
};

export type InterviewView = Omit<Interview, "brief" | "beats" | "review"> & {
  briefHtml: string;
  beats?: (Omit<Beat, "prompt" | "model"> & { promptHtml: string; modelHtml: string })[];
  review?: Omit<NonNullable<Interview["review"]>, "description"> & { descriptionHtml: string };
  chapterLinks: { title: string; href: string }[];
};
