"use client";

import { MoonIcon, SunIcon } from "./icons";

/**
 * Switches between light and dark and remembers the choice. The theme lives in
 * `data-theme` on <html>, set before first paint by the script in the layout.
 * Both icons are in the markup and CSS shows one, so nothing flashes on load.
 */
export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    // Every colour on the page changes at once, not each at its own transition's pace;
    // only the switch's own sun and moon keep their motion.
    root.dataset.themeSwap = "";
    root.dataset.theme = next;
    requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.themeSwap));
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* storage unavailable */
    }
  };
  return (
    <button type="button" onClick={toggle} data-sound="switch" aria-label="Toggle dark mode" className="icon-btn theme-toggle">
      <span className="theme-glyph" aria-hidden>
        <MoonIcon className="theme-moon" />
        <SunIcon className="theme-sun" />
      </span>
    </button>
  );
}
