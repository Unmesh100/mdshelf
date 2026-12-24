"use client";

import { useEffect, useState } from "react";
import { lockScroll } from "@/lib/scroll";

/** Full-screen mode for a player: page scroll is frozen and Escape leaves. */
export function useFull(): [boolean, () => void] {
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const unlock = lockScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector('[aria-modal="true"]')) setFull(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      unlock();
      document.removeEventListener("keydown", onKey);
    };
  }, [full]);
  return [full, () => setFull((f) => !f)];
}
