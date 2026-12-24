"use client";

import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}

/**
 * A 1-based position kept in the URL as `#name-3`, so that every step has an
 * address. Returns 1 during server rendering and whenever the hash is absent.
 */
export function useHashIndex(name: string, count: number): [number, (index: number) => void] {
  const read = () => {
    const at = Number(new RegExp(`^#${name}-(\\d+)$`).exec(window.location.hash)?.[1] ?? 1);
    return Math.min(count, Math.max(1, at));
  };
  const index = useSyncExternalStore(subscribe, read, () => 1);
  const set = useCallback(
    (next: number) => {
      window.history.replaceState(null, "", `#${name}-${Math.min(count, Math.max(1, next))}`);
      for (const listener of listeners) listener();
    },
    [name, count],
  );
  return [index, set];
}
