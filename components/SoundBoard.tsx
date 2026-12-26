"use client";

import { useEffect } from "react";
import { type Cue, isCue, play } from "@/lib/sound";

// Only controls make sounds: a click on bare page is silent.
const PRESSABLE = 'a[href], button, summary, [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"]';

/** A link to another page of this site turns a page; any other link is a tap. */
function linkCue(a: HTMLAnchorElement): Cue {
  if (a.target === "_blank" || a.origin !== location.origin) return "tap";
  return a.pathname === location.pathname ? "tap" : "page";
}

function cueFor(el: HTMLElement): Cue | null {
  if (el.matches(":disabled, [aria-disabled='true']")) return null;
  const named = el.dataset.sound;
  if (named === "none") return null;
  if (isCue(named)) return named;
  return el instanceof HTMLAnchorElement ? linkCue(el) : "press";
}

/**
 * One listener for the whole site: whatever is pressed makes the sound of its kind.
 * A mouse sounds on the way down, on the same frame as the press it hears; a finger
 * sounds on the click, so a scroll that began on a link stays silent. Keys stay silent
 * too: someone moving through the page from the keyboard should not hear every step.
 * Anything can name its own cue with `data-sound`, or keep quiet with `data-sound="none"`.
 */
export function SoundBoard() {
  useEffect(() => {
    let pressed: Element | null = null;
    const onDown = (e: PointerEvent) => {
      pressed = null;
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      const el = (e.target as Element | null)?.closest<HTMLElement>(PRESSABLE);
      const cue = el && cueFor(el);
      if (!el || !cue) return;
      pressed = el;
      play(cue);
    };
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>(PRESSABLE);
      const already = pressed !== null && el === pressed;
      pressed = null;
      if (!el || already || e.detail === 0) return;
      const cue = cueFor(el);
      if (cue) play(cue);
    };
    document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    document.addEventListener("click", onClick, { capture: true });
    return () => {
      document.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("click", onClick, { capture: true });
    };
  }, []);
  return null;
}
