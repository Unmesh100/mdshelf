"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState, ViewTransition } from "react";
import { onFrame } from "@/lib/clock";
import { bookStyle, type BookStyle, count } from "@/lib/format";
import { ArrowRight } from "./icons";

export type ShelfBook = {
  slug: string;
  title: string;
  lines: string[];
  description: string;
  accent: string;
  chapters: number;
  hours: number;
  first: string;
  cover: ReactNode;
};

/** Width of the longest title line, in ems, as set on a spine; keeps long titles from running off it. */
const LENGTH: Record<string, number> = {
  "problem-patterns": 3.88,
  "systems-at-scale": 4,
  "objects-with-purpose": 5.8,
  "learning-systems": 4.03,
  "generative-systems": 5.04,
  "pocket-apps": 5.42,
};

/** How far each book sticks out of the pile on a narrow screen. */
const NUDGE = ["0rem", "0.5rem", "0.125rem", "0.75rem", "0.25rem", "0.625rem"];

/** While a book is turning, moving over its neighbours does not turn another. */
const TURN_MS = 460;

/**
 * Six books, each as thick as it is long to read. One shows its cover; pointing
 * at another turns that one round instead. A thicker book has a wider cover, so
 * the shelf stays full whichever is out. Every book is a plain link, and opening
 * one carries its cloth into the book's own page.
 */
export function Shelf({ books }: { books: ShelfBook[] }) {
  const [out, setOut] = useState(0);
  const turning = useRef(0);
  const stage = useRef<HTMLDivElement>(null);
  const lamp = useRef<HTMLDivElement>(null);
  const total = books.reduce((n, b) => n + b.hours, 0);
  const thinnest = Math.min(...books.map((b) => b.hours));
  const shown = books[out];

  const current = useRef(0);
  const pending = useRef<number | null>(null);
  const later = useRef(0);

  const turn = (i: number) => {
    if (i === current.current) return;
    current.current = i;
    turning.current = performance.now() + TURN_MS;
    setOut(i);
  };

  // While one book turns the others wait, but the book the pointer comes to rest on always turns next.
  const want = (i: number) => {
    const wait = turning.current - performance.now();
    if (wait <= 0) return turn(i);
    pending.current = i;
    if (later.current) return;
    later.current = window.setTimeout(() => {
      later.current = 0;
      const next = pending.current;
      pending.current = null;
      if (next !== null) want(next);
    }, wait + 20);
  };

  useEffect(() => () => window.clearTimeout(later.current), []);

  // The lamp hangs over the book that faces you, leans towards the pointer, and sways a little at rest.
  useEffect(() => {
    const box = stage.current;
    const light = lamp.current;
    if (!box || !light) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let pointer: number | null = null;
    let x = -1;
    let stop: (() => void) | null = null;

    const aim = () => {
      const face = box.querySelector<HTMLElement>("[data-out] .bk-cover");
      const r = box.getBoundingClientRect();
      const f = face?.getBoundingClientRect();
      const home = f && f.width ? f.left + f.width / 2 - r.left : r.width * 0.2;
      return pointer === null ? home : home * 0.55 + pointer * 0.45;
    };
    const place = (v: number) => light.style.setProperty("--lamp", `${v.toFixed(1)}px`);
    const tick = (time: number, delta: number) => {
      const target = aim() + Math.sin(time / 2300) * 14;
      x = x < 0 ? target : x + (target - x) * (1 - Math.pow(0.92, delta / 16.7));
      place(x);
    };
    const run = (on: boolean) => {
      if (on && !stop && !reduce.matches) stop = onFrame(tick);
      if (!on && stop) {
        stop();
        stop = null;
      }
      if (reduce.matches) place(aim());
    };
    const seen = new IntersectionObserver(([e]) => run(e.isIntersecting && !document.hidden));
    seen.observe(box);
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pointer = e.clientX - box.getBoundingClientRect().left;
    };
    const leave = () => (pointer = null);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerleave", leave);
    return () => {
      seen.disconnect();
      run(false);
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div className="shelf-frame">
      <div ref={stage} className="shelf-stage">
        <ul
          data-stand
          className="shelf"
          style={{ "--spread": total - thinnest, "--thinnest": thinnest, "--h-out": books[out].hours } as CSSProperties}
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse" || (!e.movementX && !e.movementY)) return;
            const book = (e.target as HTMLElement).closest<HTMLElement>("[data-book]");
            if (book) want(Number(book.dataset.book));
          }}
          onPointerLeave={() => (pending.current = null)}
        >
          {books.map((b, i) => {
            const before = books.slice(0, i).reduce((n, x, j) => n + (j === out ? 0 : x.hours), 0);
            return (
              <li key={b.slug}>
                <ViewTransition name={`cloth-${b.slug}`} share="cloth" default="none">
                  <Link
                    href={`/${b.slug}/`}
                    transitionTypes={["open-book"]}
                    data-book={i}
                    data-out={i === out ? "" : undefined}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && turn(i)}
                    className="bk"
                    style={{ ...bookStyle(b.accent), "--h": b.hours, "--i": i, "--before": before, "--after-cover": out < i ? 1 : 0, "--len": LENGTH[b.slug] ?? 6, "--nudge": NUDGE[i % NUDGE.length] } as BookStyle}
                  >
                    <span className="bk-box">
                      <span className="bk-spine">
                        <Title lines={b.lines} />
                        <span className="bk-note">
                          {count(b.hours, "hour")}
                          <span className="sr-only">, {count(b.chapters, "chapter")}</span>
                        </span>
                      </span>
                      <span className="bk-cover" aria-hidden>
                        {b.cover}
                        <Title lines={b.lines} />
                      </span>
                    </span>
                  </Link>
                </ViewTransition>
              </li>
            );
          })}
        </ul>
        <div className="shelf-light max-[899px]:hidden" aria-hidden>
          <div ref={lamp} className="shelf-lamp" />
        </div>
      </div>
      <div className="board -mx-[var(--gutter)] max-[899px]:mx-0 max-[899px]:mt-0.5" aria-hidden />

      {/* The shelf label: what the book facing you is, and a way into it. */}
      <div className="mt-6 hidden grid-cols-12 items-start gap-x-[var(--gutter)] min-[900px]:grid" style={bookStyle(shown.accent)}>
        <p className="col-span-3 flex items-baseline gap-3">
          <span className="inline-block size-3 shrink-0 translate-y-[0.05rem] bg-book" aria-hidden />
          <span className="head text-xl">{shown.title}</span>
        </p>
        <p key={shown.slug} className="shelf-swap col-span-5 text-[1.0625rem] leading-relaxed text-fg-muted">
          {shown.description}
        </p>
        <p className="col-span-2 text-fg-muted tabular-nums">
          {count(shown.chapters, "chapter")}
          <br />
          {count(shown.hours, "hour")} of reading
        </p>
        <div className="col-span-2 flex justify-end">
          <Link href={`/${shown.slug}/${shown.first}/`} className="btn-ink whitespace-nowrap">
            Read chapter 1 <ArrowRight />
          </Link>
        </div>
      </div>
    </div>
  );
}

function Title({ lines }: { lines: string[] }) {
  return (
    <span className="bk-title">
      {lines.map((line, i) => (
        <span key={line}>
          {line}
          {i < lines.length - 1 && " "}
        </span>
      ))}
    </span>
  );
}
