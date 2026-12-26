"use client";

import { useEffect, useRef } from "react";
import { onFrame } from "@/lib/clock";

const REST = 74; // the width .spine sets
const AMP = 44;
const WAVE_MS = 2200;

/**
 * A word whose letters widen as the pointer passes over them, like spine lettering
 * opening out into cover lettering (Archivo's width axis). It is a fisheye that keeps its
 * length: as some letters widen the rest narrow to pay for it, so the word never grows
 * into what sits beside it. When it first comes into view
 * a single wave runs through it, left to right, and then it rests: nothing here moves on
 * its own for long. It runs on the site's one clock, only while something is moving, and
 * stands still under reduced motion.
 */
export function StretchWord({ text, className }: { text: string; className?: string }) {
  const box = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = [...el.querySelectorAll<HTMLElement>("[data-l]")];
    const now = letters.map(() => REST);
    // Where each letter sits and how wide it is, as a share of the word, read once.
    let centre: number[] = [];
    let share: number[] = [];
    let pointer: number | null = null;
    let waveFrom: number | null = null;
    let waved = false;
    let stop: (() => void) | null = null;

    const tick = (time: number, delta: number) => {
      const r = el.getBoundingClientRect();
      if (!centre.length) {
        const w = el.scrollWidth || 1;
        centre = letters.map((l) => (l.offsetLeft - el.offsetLeft + l.offsetWidth / 2) / w);
        share = letters.map((l) => l.offsetWidth / w);
      }
      const ease = 1 - Math.pow(0.84, delta / 16.7);
      if (waveFrom === null && !waved) waveFrom = time;
      const wave = waveFrom === null ? -1 : (time - waveFrom) / WAVE_MS;
      if (wave > 1) {
        waveFrom = null;
        waved = true;
      }
      // How much each letter is lifted: a crest under the pointer, or travelling across.
      const lift = centre.map((at) => {
        if (pointer !== null) return Math.exp(-((((pointer - r.left) / r.width - at) / 0.14) ** 2));
        if (wave >= 0 && wave <= 1) return 0.7 * Math.exp(-(((wave * 1.4 - 0.2 - at) / 0.16) ** 2));
        return 0;
      });
      // What the widened letters gain, the others give back, weighted by their width.
      const paid = lift.reduce((sum, g, i) => sum + g * share[i], 0) / share.reduce((a, b) => a + b, 0);
      let moving = false;
      letters.forEach((letter, i) => {
        const target = Math.max(62, Math.min(125, REST + AMP * (lift[i] - paid)));
        now[i] += (target - now[i]) * ease;
        if (Math.abs(target - now[i]) > 0.05) moving = true;
        letter.style.fontStretch = `${now[i].toFixed(1)}%`;
      });
      if (!moving && pointer === null && waveFrom === null) {
        stop?.();
        stop = null;
      }
    };
    const run = () => {
      if (!stop) stop = onFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const near = e.clientY > r.top - 160 && e.clientY < r.bottom + 160;
      if (near || pointer !== null) {
        pointer = near ? e.clientX : null;
        run();
      }
    };
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          window.addEventListener("pointermove", move, { passive: true });
          run();
        } else {
          window.removeEventListener("pointermove", move);
          stop?.();
          stop = null;
          pointer = null;
        }
      },
      { threshold: 0.5 },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      stop?.();
      window.removeEventListener("pointermove", move);
    };
  }, []);

  return (
    <p ref={box} className={className} aria-hidden>
      {[...text].map((ch, i) => (
        <span key={i} data-l className="inline-block">
          {ch}
        </span>
      ))}
    </p>
  );
}
