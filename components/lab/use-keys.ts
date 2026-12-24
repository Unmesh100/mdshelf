"use client";

import { useEffect, useRef } from "react";

/**
 * Page-level shortcuts for a player. Ignored while typing, with a modifier held,
 * or when an overlay (menu, search, course list) is open.
 */
export function useKeys(keys: Record<string, () => void>) {
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) return;
      // Space and Enter belong to whatever button or link has focus.
      if ((e.key === " " || e.key === "Enter") && target.closest("a, button, summary, [role=button]")) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      const action = latest.current[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!action) return;
      e.preventDefault();
      action();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
