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
  stdout?: string[];
  results?: (CaseResult & TaskResult)[];
  points?: { n: number; ms: number }[];
  tables?: Table[];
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
  if (s.status === "failed") return { ok: false, error: s.error ?? "The runner could not start." };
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
