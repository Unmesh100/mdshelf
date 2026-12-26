"use client";

import { useEffect } from "react";
import { type Cue, isCue, keySound, play } from "@/lib/sound";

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
 * sounds on the click, so a scroll that began on a link stays silent. The keyboard
 * sounds like a keyboard: every key that goes down clicks, wherever the focus is, and a
 * click that a key caused stays silent so nothing sounds twice.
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
    // Every key sounds as it goes down and again, more softly, as it comes back up. A held
    // key repeats silently, except erasing, which chatters the way a held Backspace does.
    const down = new Set<string>();
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.repeat) {
        if (e.key === "Backspace" || e.key === "Delete") keySound(e.code, e.key);
        return;
      }
      down.add(e.code || e.key);
      keySound(e.code, e.key);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!down.delete(e.code || e.key)) return;
      keySound(e.code, e.key, true);
    };
    document.addEventListener("pointerdown", onDown, { capture: true, passive: true });
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("keydown", onKey, { capture: true, passive: true });
    document.addEventListener("keyup", onKeyUp, { capture: true, passive: true });
    return () => {
      document.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("keydown", onKey, { capture: true });
      document.removeEventListener("keyup", onKeyUp, { capture: true });
    };
  }, []);
  return null;
}
