"use client";

import { useSyncExternalStore } from "react";

export type MySheet = { id: string; title: string; problems: string[]; made: number };

const KEY = "workshop-sheets";
let cache: { raw: string | null; list: MySheet[] } = { raw: null, list: [] };
const EMPTY: MySheet[] = [];

function read(): MySheet[] {
  const raw = localStorage.getItem(KEY);
  if (raw === cache.raw) return cache.list;
  let list: MySheet[] = [];
  try {
    const parsed = JSON.parse(raw ?? "[]");
    if (Array.isArray(parsed)) list = parsed.filter((s) => s && typeof s.id === "string" && Array.isArray(s.problems));
  } catch {
    // Damaged: treat as none.
  }
  cache = { raw, list };
  return list;
}

const subscribe = (fn: () => void) => {
  window.addEventListener("workshop-sheets", fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener("workshop-sheets", fn);
    window.removeEventListener("storage", fn);
  };
};

export const useMySheets = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function saveSheets(list: MySheet[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("workshop-sheets"));
}

export function upsertSheet(sheet: MySheet) {
  const list = read();
  saveSheets(list.some((s) => s.id === sheet.id) ? list.map((s) => (s.id === sheet.id ? sheet : s)) : [...list, sheet]);
}

export function deleteSheet(id: string) {
  saveSheets(read().filter((s) => s.id !== id));
}

export const newSheetId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
