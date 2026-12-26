"use client";

/**
 * Dry runs of the learner's own code on an animation's input. The code may be Python, or
 * pseudocode in the style the animations use (`for i from 0 to n - 1:`, `else if`,
 * `push x onto stack`, `none`); pseudocode is read into Python one line for one line, so
 * line numbers stay the learner's. Python's own tracer then records every variable after
 * each line runs, and each of those moments becomes a frame the player draws: lists as
 * rows of cells with their indices pointing in, tables as grids, the rest beside the code.
 */

import type { ArrayView, Cell, Frame, GridView, ListView, Mark } from "./anim";
import { request } from "./runner";

/* ------------------------------------------------------------------ reading pseudocode */

const WORDS: [RegExp, string][] = [
  [/\bnone\b/g, "None"],
  [/\bnull\b/g, "None"],
  [/\btrue\b/g, "True"],
  [/\bfalse\b/g, "False"],
  [/\bXOR\b|\bxor\b/g, "^"],
  [/\bmod\b/g, "%"],
  [/≠/g, "!="],
  [/≤/g, "<="],
  [/≥/g, ">="],
  [/×/g, "*"],
  [/÷/g, "/"],
  [/←/g, "="],
  [/\bempty (?:list|stack|queue|array|min-heap|heap)\b/g, "[]"],
  [/\bempty (?:map|dict|dictionary)\b/g, "{}"],
  [/\bempty set\b/g, "set()"],
  [/\b(?:length|size) of ([\w.]+(?:\[[^\]]+\])?)/g, "len($1)"],
  [/([\w.]+(?:\[[^\]]+\])?) is not empty\b/g, "len($1) > 0"],
  [/([\w.]+(?:\[[^\]]+\])?) is empty\b/g, "len($1) == 0"],
  [/\btake from the front of ([\w.]+)/g, "$1.pop(0)"],
];

/** Statements, matched on the whole line (without its indent and comment). */
const LINES: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^for each (?:[\w ]+ )?(\w+(?:\s*,\s*\w+)*) (?:in|of) (.+):$/, (m) => `for ${m[1]} in ${m[2]}:`],
  [/^for (\w+) from (.+?) down to (.+?):$/, (m) => `for ${m[1]} in range(${m[2]}, (${m[3]}) - 1, -1):`],
  [/^for (\w+) from (.+?) (?:up )?to (.+?):$/, (m) => `for ${m[1]} in range(${m[2]}, (${m[3]}) + 1):`],
  [/^(?:else if|elsif|elseif) (.+):(.*)$/, (m) => `elif ${cond(m[1])}:${m[2]}`],
  [/^(if|while|elif) (.+?):(.*)$/, (m) => `${m[1]} ${cond(m[2])}:${m[3]}`],
  [/^otherwise:(.*)$/, (m) => `else:${m[1]}`],
  [/^repeat:$/, () => "while True:"],
  [/^(?:repeat )?forever:$/, () => "while True:"],
  [/^(?:stop|break out)$/, () => "break"],
  [/^(?:next|skip)$/, () => "continue"],
  [/^push (.+) (?:onto|on|to) ([\w.]+)$/, (m) => `${m[2]}.append(${m[1]})`],
  [/^(\w+) = pop (?:from )?([\w.]+)$/, (m) => `${m[1]} = ${m[2]}.pop()`],
  [/^pop (?:.+ off |from )?([\w.]+)$/, (m) => `${m[1]}.pop()`],
  [/^add (.+) to (?:the back of )?([\w.]+)$/, (m) => `_add(${m[2]}, ${m[1]})`],
  [/^swap (.+) and (.+)$/, (m) => `${m[1]}, ${m[2]} = ${m[2]}, ${m[1]}`],
  [/^(?:set|let) (\w[\w.[\]]*) (?:to|=) (.+)$/, (m) => `${m[1]} = ${m[2]}`],
  [/^print (?!\()(.+)$/, (m) => `print(${m[1]})`],
  // A function: `fill(start, left):` or `function fill(start, left):`.
  [/^(?:function |procedure )?(?!(?:if|elif|while|for|print|return|def|with)\b)([A-Za-z_]\w*)\(([^()]*)\):$/, (m) => `def ${m[1]}(${m[2]}):`],
];

/** A condition says `=` where Python needs `==`. */
const cond = (text: string) => text.replace(/(^|[^=!<>])=(?!=)/g, "$1==");

/** Split on commas that are not inside brackets or quotes. */
function topLevel(text: string, sep: string) {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote && text[i - 1] !== "\\") quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth--;
    else if (ch === sep && depth === 0) {
      parts.push(text.slice(from, i));
      from = i + 1;
    }
  }
  parts.push(text.slice(from));
  return parts;
}

/** `lo = 0, hi = n - 1` is two assignments. */
function assignments(stmt: string) {
  const parts = topLevel(stmt, ",");
  const one = /^\s*[A-Za-z_][\w.]*(?:\[[^\]]+\])*\s*=(?!=)/;
  return parts.length > 1 && parts.every((p) => one.test(p) && !/=.*=(?!=)/.test(p.replace(one, ""))) ? parts.map((p) => p.trim()).join("; ") : stmt;
}

function statement(text: string) {
  let s = text.trim();
  if (!s) return s;
  for (const [re, to] of WORDS) s = s.replace(re, to);
  for (const [re, to] of LINES) {
    const m = s.match(re);
    if (m) return to(m);
  }
  return assignments(s);
}

/** Read one line of pseudocode or Python as Python, keeping its indent and comment. */
export function lineToPython(line: string) {
  const indent = line.match(/^\s*/)![0];
  const body = line.slice(indent.length);
  // A comment starts at a # outside quotes.
  let cut = body.length;
  let quote = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "#") {
      cut = i;
      break;
    }
  }
  const code = body.slice(0, cut).trimEnd();
  const comment = body.slice(cut);
  // Several statements on a line, as in `total = total - x; start = start + 1`.
  const head = code.match(/^(if|elif|else if|while|for|else|otherwise)\b[^:]*:\s*(.*)$/);
  let out: string;
  if (head && head[2]) {
    const opener = code.slice(0, code.length - head[2].length).trimEnd();
    out = `${statement(opener)} ${topLevel(head[2], ";").map(statement).join("; ")}`;
  } else out = topLevel(code, ";").map(statement).join("; ");
  return indent + out + (comment ? (out ? "  " : "") + comment : "");
}

/** Lines that only close a block in some pseudocode (`end if`, `endwhile`, `done`, `}`). */
const CLOSER = /^\s*(?:end(?:\s*(?:if|for|while|loop|function|procedure|def|repeat))?|endif|endfor|endwhile|done|fi|})\s*;?\s*$/i;
/** Lines that open a block, whatever their syntax. */
const OPENER = /^\s*(?:for|while|if|elif|else if|elsif|elseif|else|otherwise|repeat|def|function|procedure|try|except|with)\b/;

export function toPython(text: string) {
  const lines = text.split("\n");
  const indentOf = (l: string) => /^\s*/.exec(l)![0].length;
  return lines
    .map((line, k) => {
      if (CLOSER.test(line)) return "";
      // A block opener with no colon, followed by an indented line, wants one.
      const next = lines.slice(k + 1).find((l) => l.trim() && !CLOSER.test(l));
      const bare = line.replace(/\s*#.*$/, "").trimEnd();
      const opens = OPENER.test(line) && !bare.endsWith(":") && next !== undefined && indentOf(next) > indentOf(line);
      const fixed = opens ? bare.replace(/\s*(?:then|do|\{)$/i, "") + ":" + line.slice(bare.length) : line;
      return lineToPython(fixed);
    })
    .join("\n");
}

/* ------------------------------------------------------------------ running */

/** A value as the tracer sends it. */
type Seen =
  | null
  | boolean
  | number
  | string
  | Seen[]
  | { tuple: Seen[] }
  | { map: [Seen, Seen][] }
  | { set: Seen[] }
  | { obj: Record<string, Seen> }
  | { chain: Seen[]; loops?: boolean }
  | { node: Seen }
  | { repr: string };

type Step = { line: number; fn: string; depth: number; vars: Record<string, Seen>; out: number; calls?: string; returned?: [string, Seen] };

type Trace = {
  ok: boolean;
  error?: string;
  line?: number;
  steps?: Step[];
  stdout?: string[];
  capped?: boolean;
  value?: Seen;
  failed?: { message: string; line: number | null };
  timedOut?: boolean;
  offline?: boolean;
};

export type DryRun = {
  frames: Frame[];
  capped: boolean;
  /** Set when the code could not be read or stopped with an error. */
  error?: { message: string; line?: number; python?: string };
  stdout: string[];
};

const CAP = 1500;

/** The input as named values, with `n` (and `m`) at hand when the code uses them. */
export function namedInput(input: unknown, dry?: (input: never) => Record<string, unknown>, code = ""): Record<string, unknown> {
  const named: Record<string, unknown> = dry
    ? dry(input as never)
    : input && typeof input === "object" && !Array.isArray(input)
      ? { ...(input as Record<string, unknown>) }
      : { items: input };
  const lists = Object.values(named).filter((v): v is unknown[] | string => Array.isArray(v) || typeof v === "string");
  if (!("n" in named) && /\bn\b/.test(code) && lists[0] !== undefined) named.n = lists[0].length;
  if (!("m" in named) && /\bm\b/.test(code) && lists[1] !== undefined) {
    // With two sequences, m is the first one's length and n the second's, as in the tables.
    named.m = lists[0].length;
    named.n = lists[1].length;
  }
  return named;
}

export async function dryRun(code: string, named: Record<string, unknown>): Promise<DryRun> {
  const python = toPython(code);
  const reply = (await request("python", { kind: "trace", code: python, input: named, cap: CAP }, { timeoutMs: 8000 })) as Trace;
  const pyLines = python.split("\n");
  if (!reply.ok || !reply.steps) {
    const line = reply.line;
    return {
      frames: [startFrame(named)],
      capped: false,
      stdout: [],
      error: {
        message: reply.timedOut ? "It ran for too long without finishing. Is there a loop that never ends?" : (reply.error ?? "The code could not run."),
        line,
        python: line && pyLines[line - 1] !== code.split("\n")[line - 1] ? pyLines[line - 1]?.trim() : undefined,
      },
    };
  }
  const total = code.split("\n").length;
  const steps = reply.steps.filter((s) => s.line >= 1 && s.line <= total);
  const stdout = reply.stdout ?? [];
  const frames: Frame[] = [startFrame(named)];
  const letters = lettersOf(named);
  let before: Record<string, Seen> = toSeen(named);
  let printed = 0;
  const sourceLines = code.split("\n");
  for (const step of steps) {
    frames.push(frameOf(step, before, sourceLines, step.out > printed ? stdout[step.out - 1] : "", letters));
    before = step.vars;
    printed = step.out;
  }
  const last = frames[frames.length - 1];
  const end: Frame = { ...last, note: "", result: undefined };
  if (reply.failed) {
    end.note = `Stopped on line ${reply.failed.line ?? "?"}: ${reply.failed.message}`;
    end.line = reply.failed.line ?? last.line;
  } else if (reply.capped) {
    end.note = `Stopped after ${CAP} steps. Is there a loop that never ends, or is the input too big to watch?`;
  } else {
    end.note = "Finished.";
    end.result = reply.value !== undefined && reply.value !== null ? text(reply.value) : stdout.length ? stdout[stdout.length - 1] : "nothing returned";
  }
  frames.push(end);
  return {
    frames,
    capped: !!reply.capped,
    stdout,
    error: reply.failed ? { message: reply.failed.message, line: reply.failed.line ?? undefined } : undefined,
  };
}

/* ------------------------------------------------------------------ drawing */

const POINTER = /^(?:i|j|k|l|r|p|q|lo|hi|low|high|mid|left|right|start|end|begin|slow|fast|front|back|top|cur|idx|index|pos|ptr|w|row|col|[a-z]_?(?:idx|index|pos))\d?$/;

const isScalar = (v: Seen): v is null | boolean | number | string => v === null || typeof v !== "object";

/** A value as text, the way the code would print it. */
export function text(v: Seen, quote = true): string {
  if (v === null) return "none";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
  if (typeof v === "string") return quote ? JSON.stringify(v) : v;
  if (Array.isArray(v)) return `[${v.map((x) => text(x)).join(", ")}]`;
  if ("tuple" in v) return `(${v.tuple.map((x) => text(x)).join(", ")})`;
  if ("map" in v) return `{${v.map.map(([k, x]) => `${text(k)}: ${text(x)}`).join(", ")}}`;
  if ("set" in v) return v.set.length ? `{${v.set.map((x) => text(x)).join(", ")}}` : "empty set";
  if ("chain" in v) return v.chain.map((x) => text(x, false)).join(" → ") + (v.loops ? " → …" : "");
  if ("node" in v) return `node ${text(v.node, false)}`;
  if ("obj" in v) return `{${Object.entries(v.obj).map(([k, x]) => `${k}: ${text(x)}`).join(", ")}}`;
  return v.repr;
}

const cell = (v: Seen): Cell => (v === null ? null : typeof v === "string" || typeof v === "number" ? v : text(v, false));

/** The input, as the tracer would send it back: linked lists as chains, tree nodes by value. */
function seen(v: unknown, depth = 0): Seen {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
  if (Array.isArray(v)) return v.slice(0, 64).map((x) => seen(x, depth + 1));
  if (typeof v !== "object" || depth > 3) return { repr: String(v) };
  const o = v as Record<string, unknown>;
  if ("next" in o) {
    const chain: Seen[] = [];
    for (let node = o as Record<string, unknown> | null; node && chain.length < 32; node = node.next as Record<string, unknown> | null) chain.push(seen(node.value, 4));
    return { chain };
  }
  if ("left" in o || "right" in o) return { node: seen(o.value, 4) };
  return { obj: Object.fromEntries(Object.entries(o).map(([k, x]) => [k, seen(x, depth + 1)])) };
}

function toSeen(named: Record<string, unknown>): Record<string, Seen> {
  return Object.fromEntries(Object.entries(named).map(([k, v]) => [k, seen(v)]));
}

/** Words in the input (as in comparing two words) are drawn letter by letter, with their indices. */
const lettersOf = (named: Record<string, unknown>) =>
  new Set(Object.entries(named).filter(([, v]) => typeof v === "string" && v.length >= 2 && v.length <= 32).map(([k]) => k));

export function startFrame(named: Record<string, unknown>): Frame {
  const vars = toSeen(named);
  return { line: 0, note: "The input, before your first line runs.", ...draw(vars, vars, lettersOf(named)) };
}

function draw(vars: Record<string, Seen>, before: Record<string, Seen>, letters: Set<string>): Pick<Frame, "vars" | "arrays" | "grid" | "lists"> {
  const scalars: Record<string, Cell | boolean> = {};
  const arrays: ArrayView[] = [];
  const lists: ListView[] = [];
  let grid: GridView | undefined;
  const pointers = Object.entries(vars).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isInteger(e[1]) && POINTER.test(e[0]));

  for (const [name, v] of Object.entries(vars)) {
    const was = before[name];
    if (isScalar(v)) {
      if (typeof v === "string" && letters.has(name)) arrays.push(row(name, [...v], pointers, typeof was === "string" ? [...was] : undefined));
      else scalars[name] = typeof v === "string" ? JSON.stringify(v) : v;
      continue;
    }
    if (Array.isArray(v)) {
      const kind = /stack|waiting/i.test(name) ? "stack" : /queue/i.test(name) ? "queue" : /heap/i.test(name) ? "heap" : null;
      if (v.every(isScalar)) {
        if (kind || v.length === 0) lists.push({ name, kind: kind ?? "list", items: v.map(cell) });
        else if (v.length <= 40) arrays.push(row(name, v, pointers, Array.isArray(was) ? was : undefined));
        else scalars[name] = text(v);
        continue;
      }
      const rows = v.every((r) => Array.isArray(r) && r.every(isScalar)) ? (v as Seen[][]) : null;
      if (!grid && rows && rows.length <= 24 && rows.every((r) => r.length <= 24)) {
        grid = table(name, rows, Array.isArray(was) ? (was as Seen[][]) : undefined, pointers);
        continue;
      }
      // Rows of text, all the same width, are a map of squares.
      if (!grid && v.length >= 2 && v.length <= 24 && v.every((r) => typeof r === "string" && r.length === (v[0] as string).length && r.length <= 24)) {
        grid = table(name, (v as string[]).map((r) => [...r]), Array.isArray(was) ? (was as string[]).map((r) => (typeof r === "string" ? [...r] : [])) : undefined, pointers);
        continue;
      }
      lists.push({ name, kind: kind ?? "list", items: v.slice(0, 30).map(cell) });
      continue;
    }
    if ("set" in v) lists.push({ name, kind: "set", items: v.set.map(cell) });
    else if ("map" in v) lists.push({ name, kind: "list", items: v.map.map(([k, x]) => `${text(k, false)}: ${text(x, false)}`) });
    else if ("chain" in v) lists.push({ name, kind: "list", items: v.chain.map(cell) });
    else scalars[name] = text(v);
  }
  return { vars: scalars, arrays, grid, lists: lists.length ? lists : undefined };
}

function row(name: string, values: Seen[], pointers: [string, number][], was?: Seen[]): ArrayView {
  const marks: Record<number, Mark> = {};
  if (was) values.forEach((v, i) => i < was.length && text(v) !== text(was[i]) && (marks[i] = "done"));
  const at: Record<string, number> = {};
  for (const [p, i] of pointers) {
    if (i >= 0 && i < values.length) at[p] = i;
  }
  Object.values(at).forEach((i, n) => (marks[i] = n === 0 ? "active" : "compare"));
  return { name, values: values.map(cell), pointers: at, marks };
}

function table(name: string, rows: Seen[][], was: Seen[][] | undefined, pointers: [string, number][]): GridView {
  const marks: Record<string, Mark> = {};
  rows.forEach((r, i) => r.forEach((v, j) => was?.[i] && j < was[i].length && text(v) !== text(was[i][j]) && (marks[`${i},${j}`] = "done")));
  const get = (...names: string[]) => pointers.find(([p]) => names.includes(p))?.[1];
  const r = get("i", "r", "row");
  const c = get("j", "c", "col");
  if (r !== undefined && c !== undefined && rows[r] && c < rows[r].length) marks[`${r},${c}`] = "active";
  return {
    name,
    values: rows.map((rw) => rw.map(cell)),
    rowLabels: rows.map((_, i) => String(i)),
    colLabels: (rows[0] ?? []).map((_, j) => String(j)),
    marks,
  };
}

function frameOf(step: Step, before: Record<string, Seen>, source: string[], printed: string, letters: Set<string>): Frame {
  const changes: string[] = [];
  for (const [name, v] of Object.entries(step.vars)) {
    if (!(name in before)) changes.push(`${name} is ${short(v)}`);
    else if (text(v) !== text(before[name])) {
      const was = before[name];
      if (Array.isArray(v) && Array.isArray(was) && v.length === was.length) {
        const i = v.findIndex((x, k) => text(x) !== text(was[k]));
        changes.push(`${name}[${i}] becomes ${short(v[i])}`);
      } else if (Array.isArray(v) && Array.isArray(was) && v.length === was.length + 1) changes.push(`${short(v[v.length - 1])} joins ${name}`);
      else if (Array.isArray(v) && Array.isArray(was) && v.length === was.length - 1) changes.push(`${name} gives up one`);
      else changes.push(`${name} becomes ${short(v)}`);
    }
  }
  const src = (source[step.line - 1] ?? "").trim();
  const said: string[] = [];
  if (step.calls) said.push(`Calls ${step.calls}.`);
  if (step.returned) said.push(`${step.returned[0]} gives back ${short(step.returned[1])}.`);
  const where = step.fn !== "__yours__" ? `In ${step.fn}: ` : "";
  let note: string;
  if (changes.length) note = `${where}${changes.slice(0, 3).join(", ")}${changes.length > 3 ? ", and more" : ""}.`;
  else if (/^(if|elif|else if|while)\b/.test(src)) note = `${where}Checks ${src.replace(/^(?:if|elif|else if|while)\s+/, "").replace(/:.*$/, "")}.`;
  else note = `${where}${src.replace(/:$/, "")}`;
  if (said.length) note += ` ${said.join(" ")}`;
  if (printed) note += ` Prints ${printed}.`;
  return { line: step.line, note, ...draw(step.vars, before, letters) };
}

const short = (v: Seen) => {
  const t = text(v);
  return t.length > 40 ? t.slice(0, 39) + "…" : t;
};
