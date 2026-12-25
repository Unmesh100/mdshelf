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
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* storage unavailable */
    }
  };
  return (
    <button type="button" onClick={toggle} aria-label="Toggle dark mode" className="icon-btn">
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </button>
  );
}
