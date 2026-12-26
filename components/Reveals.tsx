"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Section titles below the first screen are printed as they scroll into view (see
 * `[data-reveal]` in globals.css). Only titles that start out of sight wait, so nothing
 * on screen ever blinks out; without JavaScript, or with reduced motion, all is shown.
 */
export function Reveals() {
  const pathname = usePathname();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const titles = [...document.querySelectorAll<HTMLElement>("main h2.display, main h2.head-xl, main [data-reveal]")].filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight,
    );
    if (!titles.length) return;
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "shown";
          seen.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    for (const el of titles) {
      el.dataset.reveal = "waiting";
      seen.observe(el);
    }
    return () => {
      seen.disconnect();
      for (const el of titles) delete el.dataset.reveal;
    };
  }, [pathname]);
  return null;
}
