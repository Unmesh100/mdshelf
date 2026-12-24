"use client";

import { useSyncExternalStore } from "react";

/** What the reader has done, kept in this browser only. */
export type LabProgress = {
  /** at: the step they left off on, 1-based. */
  lessons: Record<string, { at: number; max: number; done: boolean; when: number }>;
  practice: Record<string, { solved: boolean; first?: boolean; best?: number; of?: number; when: number }>;
  blueprints: Record<string, { stage: number; when: number }>;
};

const KEY = "lab-progress";
const EMPTY: LabProgress = { lessons: {}, practice: {}, blueprints: {} };

let state: LabProgress | null = null;
const listeners = new Set<() => void>();

function read(): LabProgress {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") return { ...EMPTY, ...saved };
  } catch {
    // Storage blocked or damaged: start fresh for this visit.
  }
  return EMPTY;
}

const current = () => (state ??= read());

function commit(next: LabProgress) {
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
    if (e.key !== KEY && e.key !== null) return;
    state = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Empty during server rendering and hydration, then the saved progress. */
export const useProgress = (): LabProgress => useSyncExternalStore(subscribe, current, () => EMPTY);

export function visitStep(lesson: string, step: number, total: number) {
  const p = current();
  const old = p.lessons[lesson];
  if (old && old.at === step && (old.done || step < total)) return;
  commit({
    ...p,
    lessons: { ...p.lessons, [lesson]: { at: step, max: Math.max(old?.max ?? 0, step), done: !!old?.done || step >= total, when: Date.now() } },
  });
}

export function saveResult(id: string, result: { solved: boolean; first?: boolean; score?: number; of?: number }) {
  const p = current();
  const old = p.practice[id];
  commit({
    ...p,
    practice: {
      ...p.practice,
      [id]: {
        solved: !!old?.solved || result.solved,
        // Only the first attempt can earn "first try".
        first: old ? old.first : result.first,
        ...(result.score === undefined ? {} : { best: Math.max(old?.best ?? 0, result.score), of: result.of }),
        when: Date.now(),
      },
    },
  });
}

export function visitStage(blueprint: string, stage: number) {
  const p = current();
  if (p.blueprints[blueprint]?.stage === stage) return;
  commit({ ...p, blueprints: { ...p.blueprints, [blueprint]: { stage, when: Date.now() } } });
}

export const clearProgress = () => commit(EMPTY);
