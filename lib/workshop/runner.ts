"use client";

/**
 * Runs learners' code in Web Workers: plain JavaScript, Python through Pyodide
 * and SQL through sql.js. One worker per language is kept warm. A run that
 * goes over its time limit is stopped by throwing the worker away and starting
 * a new one, which is the only reliable way to stop an infinite loop.
 */

export type Lang = "javascript" | "python" | "sql";
export type Status = "idle" | "loading" | "ready" | "failed";

export type CaseResult = { passed: boolean; got?: unknown; error?: string; ms?: number; stdout?: string[] };
export type TaskResult = { id: string; passed: boolean; error?: string; stdout?: string[]; table?: Table };
export type Table = { columns: string[]; values: unknown[][] };
export type Reply = {
  ok: boolean;
  error?: string;
  timedOut?: boolean;
  /** The language or a package could not be fetched, so the learner's code never ran. */
  offline?: boolean;
  stdout?: string[];
  results?: (CaseResult & TaskResult)[];
  points?: { n: number; ms: number }[];
  tables?: Table[];
  /** What a `call` request's function returned. */
  value?: unknown;
};

const SCRIPT: Record<Lang, string> = {
  javascript: "/workshop/js-worker.js",
  python: "/workshop/py-worker.js",
  sql: "/workshop/sql-worker.js",
};

type Slot = {
  worker: Worker;
  status: Status;
  error?: string;
  ready: Promise<void>;
  pending: Map<number, { resolve: (r: Reply) => void; progress?: (p: { n: number; ms: number }) => void }>;
};

const CRASH = /Maximum call stack size exceeded|too much recursion|fatally failed|memory access out of bounds/;

const slots = new Map<Lang, Slot>();
const listeners = new Set<() => void>();
let nextId = 1;

const notify = () => listeners.forEach((l) => l());

function start(lang: Lang): Slot {
  // Pyodide only runs in module workers; the others use importScripts, which needs a classic one.
  const worker = new Worker(SCRIPT[lang], lang === "python" ? { type: "module" } : undefined);
  let settle!: () => void;
  const slot: Slot = { worker, status: "loading", ready: new Promise<void>((r) => (settle = r)), pending: new Map() };
  worker.onmessage = ({ data }) => {
    if ("ready" in data && !("id" in data)) {
      slot.status = data.ready ? "ready" : "failed";
      slot.error = data.error;
      settle();
      notify();
      return;
    }
    if (data.progress) {
      for (const p of slot.pending.values()) p.progress?.({ n: data.n, ms: data.ms });
      return;
    }
    const waiting = slot.pending.get(data.id);
    if (waiting) {
      slot.pending.delete(data.id);
      // Python itself can crash, for example when very deep recursion overflows the browser's stack. It is of no use after that.
      if (lang === "python" && !data.ok && CRASH.test(data.error ?? "")) {
        waiting.resolve({ ok: false, error: "Python crashed and had to start again. This usually means that something calls itself, or is nested, thousands of levels deep. A loop with a list of what is left to do avoids that." });
        if (slots.get(lang) === slot) restart(lang);
        return;
      }
      waiting.resolve(data as Reply);
    }
  };
  worker.onerror = (e) => {
    slot.status = "failed";
    slot.error = e.message || "The runner stopped.";
    settle();
    for (const p of slot.pending.values()) p.resolve({ ok: false, error: slot.error });
    slot.pending.clear();
    notify();
  };
  slots.set(lang, slot);
  notify();
  return slot;
}

const slot = (lang: Lang) => {
  const s = slots.get(lang);
  return s && s.status !== "failed" ? s : start(lang);
};

/** Start loading a language before the learner presses anything. */
export function warm(lang: Lang) {
  slot(lang);
}

/**
 * Fetch Python packages ahead of a run, with a generous limit of their own, so
 * that a slow connection is never mistaken for slow code. Repeats cost nothing.
 */
export async function loadPackages(packages: string[] | undefined): Promise<Reply> {
  if (!packages?.length) return { ok: true };
  const r = await request("python", { kind: "load", packages }, { timeoutMs: 90000 });
  return r.ok ? r : { ok: false, offline: true, error: "Part of Python could not be fetched. Check your connection and try again." };
}

export function status(lang: Lang): { status: Status; error?: string } {
  const s = slots.get(lang);
  return s ? { status: s.status, error: s.error } : { status: "idle" };
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function restart(lang: Lang) {
  const s = slots.get(lang);
  if (s) {
    s.worker.terminate();
    for (const p of s.pending.values()) p.resolve({ ok: false, timedOut: true, error: "Stopped: it ran for too long." });
    slots.delete(lang);
  }
  start(lang);
}

/** Send one request. The clock starts only once the language has loaded. */
export async function request(
  lang: Lang,
  message: Record<string, unknown>,
  { timeoutMs = 5000, onProgress }: { timeoutMs?: number; onProgress?: (p: { n: number; ms: number }) => void } = {},
): Promise<Reply> {
  const s = slot(lang);
  await s.ready;
  if (s.status === "failed") return { ok: false, offline: true, error: s.error ?? "The runner could not start." };
  const id = nextId++;
  return new Promise<Reply>((resolve) => {
    const timer = setTimeout(() => restart(lang), timeoutMs);
    s.pending.set(id, {
      resolve: (r) => {
        clearTimeout(timer);
        resolve(r);
      },
      progress: onProgress,
    });
    s.worker.postMessage({ ...message, id });
  });
}

/** Stop whatever is running in a language. */
export const stop = restart;
