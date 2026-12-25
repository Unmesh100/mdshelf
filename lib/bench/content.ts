/**
 * Reads the Bench's problems and lessons, which are Markdown files so that
 * maths and code can be written as they are. Expected answers come from
 * content/cases, written by scripts/bench-cases.py. Server only.
 */
import fs from "node:fs";
import path from "node:path";
import { curly } from "@/lib/typography";
import type { ArgKind, Case, Compare, Difficulty, Problem } from "@/lib/workshop/types";
import type { SubjectId, TopicId } from "./topics";

export const ROOT = path.resolve(process.cwd(), "lib/bench/content");

export type BenchProblem = Problem & { topic: TopicId; /** Chapters that teach it, as "book/chapter". */ reads: string[] };

export type Question = { id: string; q: string; options: string[]; answer: number; explain: string };

export type Lesson = {
  id: string;
  title: string;
  subject: SubjectId;
  /** Place within its subject. */
  order: number;
  summary: string;
  minutes: number;
  /** Markdown and interactive figures, in reading order. */
  parts: ({ kind: "text"; body: string } | { kind: "figure"; id: string })[];
  questions: Question[];
  /** Bench problems that use it. */
  tries: string[];
  reads: string[];
};

export type Metric = "accuracy" | "rmse" | "rmsle";

export type DataLab = {
  id: string;
  title: string;
  order: number;
  summary: string;
  teaches: string;
  body: string;
  target: string;
  metric: Metric;
  /** What the score is measured in, when it has a unit. */
  unit?: string;
  /** Scores that earn bronze, silver and gold. */
  medals: [number, number, number];
  /** How practice rows are held back: "random", or "day>N" for a calendar. */
  holdout: string;
  starter: string;
  hints: string[];
  /** Why the shown answer works, and its code. */
  why: string;
  solution: string;
  credit: { text: string; source: string; licence: string; licenceUrl: string; changed: string };
  tries: string[];
  reads: string[];
};

export function frontMatter(source: string, file: string): { meta: Record<string, string>; body: string } {
  const m = source.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file} has no front matter`);
  const meta: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const at = line.indexOf(":");
    if (at > 0) meta[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return { meta, body: m[2] };
}

/** Split on level-two headings, leaving fenced code alone. The text before the first heading is under "". */
function sections(body: string): Record<string, string> {
  const out: Record<string, string> = { "": "" };
  let name = "";
  let fenced = false;
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    const h = !fenced && line.match(/^## (.+)$/);
    if (h) out[(name = h[1].trim())] = "";
    else out[name] += `${line}\n`;
  }
  return out;
}

export const fence = (text = "") => text.match(/```\w*\n([\s\S]*?)```/)?.[1] ?? "";
export const list = (text = "") => text.split(",").map((x) => x.trim()).filter(Boolean);
export const bullets = (text = "") =>
  text
    .split(/\n(?=- )/)
    .map((x) => x.replace(/^- /, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
export const need = (meta: Record<string, string>, key: string, file: string) => {
  if (!meta[key]) throw new Error(`${file} needs "${key}"`);
  return meta[key];
};
/** Quote marks in a sentence that may hold `code`. */
export const set = (text: string) => text.split(/(`[^`]*`)/).map((p, i) => (i % 2 ? p : curly(p))).join("");

export const files = (dir: string) =>
  fs
    .readdirSync(path.join(ROOT, dir))
    .filter((f) => f.endsWith(".md") && !f.startsWith("."))
    .sort();

function readProblem(file: string): BenchProblem {
  const id = file.replace(/\.md$/, "");
  const { meta, body } = frontMatter(fs.readFileSync(path.join(ROOT, "problems", file), "utf8"), file);
  const s = sections(body);
  const params = list(meta.params).map((p) => p.split(":").map((x) => x.trim()));
  const cases = JSON.parse(fs.readFileSync(path.join(ROOT, "cases", `${id}.json`), "utf8")) as { examples: Case[]; tests: Case[] };
  return {
    id,
    title: need(meta, "title", file),
    topic: need(meta, "topic", file) as TopicId,
    pattern: "",
    difficulty: need(meta, "difficulty", file) as Difficulty,
    summary: set(need(meta, "summary", file)),
    statement: s[""].trim(),
    params: params.map(([name]) => name),
    kinds: params.map(([, kind]) => (kind ?? "plain") as ArgKind),
    entry: { python: need(meta, "entry", file), javascript: "" },
    starter: { python: fence(s.Starter), javascript: "" },
    solution: { python: fence(s.Solution), javascript: "" },
    explanation: s.Why.trim(),
    best: need(meta, "best", file),
    examples: cases.examples,
    tests: cases.tests,
    compare: (meta.compare ?? "float") as Compare,
    hints: bullets(s.Hints).map(set),
    tags: list(meta.tags),
    reads: list(meta.reads),
    langs: ["python"],
    packages: ["numpy"],
    limitMs: 4000,
    home: { page: `/bench/problems/${id}/`, tests: `/bench/tests/${id}.json` },
  };
}

function readQuestions(text = ""): Question[] {
  return text
    .split(/^### /m)
    .slice(1)
    .map((block, i) => {
      const lines = block.trim().split("\n");
      const options = lines.filter((l) => /^- \[[ x]\] /.test(l));
      const explain = lines.filter((l) => l.startsWith("> ")).map((l) => l.slice(2)).join(" ");
      const answer = options.findIndex((l) => l.startsWith("- [x]"));
      if (options.length < 3 || answer < 0 || !explain) throw new Error(`Question "${lines[0]}" needs three options, one marked [x], and a reason`);
      return { id: `q${i + 1}`, q: lines[0], options: options.map((l) => l.slice(6)), answer, explain };
    });
}

function readLesson(file: string): Lesson {
  const { meta, body } = frontMatter(fs.readFileSync(path.join(ROOT, "lessons", file), "utf8"), file);
  const [text, check] = body.split(/^## Check yourself$/m);
  const parts = text
    .split(/^::figure ([\w-]+)::$/m)
    .map((x, i) => (i % 2 ? { kind: "figure" as const, id: x } : { kind: "text" as const, body: x.trim() }))
    .filter((p) => p.kind === "figure" || p.body);
  const words = text.split(/\s+/).length;
  return {
    id: file.replace(/\.md$/, ""),
    title: need(meta, "title", file),
    subject: need(meta, "subject", file) as SubjectId,
    order: Number(need(meta, "order", file)),
    summary: set(need(meta, "summary", file)),
    // Reading, plus a few minutes with each figure and half a minute for each question.
    minutes: Math.round(words / 200 + 3 * parts.filter((p) => p.kind === "figure").length + readQuestions(check).length / 2),
    parts,
    questions: readQuestions(check),
    tries: list(meta.tries),
    reads: list(meta.reads),
  };
}

function readDataLab(file: string): DataLab {
  const { meta, body } = frontMatter(fs.readFileSync(path.join(ROOT, "data", file), "utf8"), file);
  const s = sections(body);
  const get = (key: string) => need(meta, key, file);
  return {
    id: file.replace(/\.md$/, ""),
    title: get("title"),
    order: Number(get("order")),
    summary: set(get("summary")),
    teaches: get("teaches"),
    body: s[""].trim(),
    target: get("target"),
    metric: get("metric") as Metric,
    unit: meta.unit,
    medals: list(get("medals")).map(Number) as DataLab["medals"],
    holdout: meta.holdout ?? "random",
    starter: fence(s.Starter),
    hints: bullets(s.Hints).map(set),
    why: s["One way"].replace(/```\w*\n[\s\S]*?```/, "").trim(),
    solution: fence(s["One way"]),
    credit: { text: get("credit"), source: get("source"), licence: get("licence"), licenceUrl: get("licenceUrl"), changed: set(get("changed")) },
    tries: list(meta.tries),
    reads: list(meta.reads),
  };
}

/** The first rows of a lab's table, for showing what the data looks like. */
export function previewRows(id: string, n: number): { columns: string[]; rows: string[][] } {
  const [head, ...rest] = fs.readFileSync(path.resolve(process.cwd(), `public/bench/data/${id}.csv`), "utf8").split("\n", n + 1);
  const cells = (line: string) => [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"')).slice(0, head.split(",").length);
  return { columns: cells(head), rows: rest.map(cells) };
}

let dataCache: DataLab[] | undefined;
let problemCache: BenchProblem[] | undefined;
let lessonCache: Lesson[] | undefined;
const keep = process.env.NODE_ENV === "production";

const LEVEL = { Easy: 0, Medium: 1, Hard: 2 } as const;

/** Every problem, easiest first within its topic. */
export function benchProblems(): BenchProblem[] {
  if (problemCache && keep) return problemCache;
  return (problemCache = files("problems").map(readProblem).sort((a, b) => LEVEL[a.difficulty] - LEVEL[b.difficulty] || a.title.localeCompare(b.title)));
}
export const getBenchProblem = (id: string) => benchProblems().find((p) => p.id === id);

export function lessons(): Lesson[] {
  if (lessonCache && keep) return lessonCache;
  return (lessonCache = files("lessons").map(readLesson).sort((a, b) => a.order - b.order));
}
export const getLesson = (id: string) => lessons().find((l) => l.id === id);

export function dataLabs(): DataLab[] {
  if (dataCache && keep) return dataCache;
  return (dataCache = files("data").map(readDataLab).sort((a, b) => a.order - b.order));
}
export const getDataLab = (id: string) => dataLabs().find((d) => d.id === id);
