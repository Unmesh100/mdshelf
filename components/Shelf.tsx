"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { bookStyle, type BookStyle, count } from "@/lib/format";

export type ShelfBook = {
  slug: string;
  title: string;
  lines: string[];
  description: string;
  accent: string;
  chapters: number;
  hours: number;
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
const TURN_MS = 420;

/**
 * Six books, each as thick as it is long to read. One shows its cover; pointing
 * at another turns that one round instead. A thicker book has a wider cover, so
 * the shelf stays full whichever is out. Every book is a plain link.
 */
export function Shelf({ books }: { books: ShelfBook[] }) {
  const [out, setOut] = useState(0);
  const turning = useRef(0);
  const total = books.reduce((n, b) => n + b.hours, 0);
  const thinnest = Math.min(...books.map((b) => b.hours));
  const shown = books[out];

  const turn = (i: number) => {
    if (i === out) return;
    turning.current = performance.now() + TURN_MS;
    setOut(i);
  };

  return (
    <div className="shelf-frame">
      <ul
        data-stand
        className="shelf"
        style={{ "--spread": total - thinnest, "--thinnest": thinnest, "--h-out": books[out].hours } as CSSProperties}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || performance.now() < turning.current || (!e.movementX && !e.movementY)) return;
          const book = (e.target as HTMLElement).closest<HTMLElement>("[data-book]");
          if (book) turn(Number(book.dataset.book));
        }}
      >
        {books.map((b, i) => {
          const before = books.slice(0, i).reduce((n, x, j) => n + (j === out ? 0 : x.hours), 0);
          return (
            <li key={b.slug}>
              <Link
                href={`/${b.slug}/`}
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
            </li>
          );
        })}
      </ul>
      <div className="-mx-5 h-2.5 bg-[var(--board)] max-[899px]:mx-0 max-[899px]:mt-0.5 sm:-mx-8" aria-hidden />
      <div className="mt-5 hidden grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-8 min-[900px]:grid">
        <p className="head text-lg">{shown.title}</p>
        <p className="max-w-[72ch] text-fg-muted">{shown.description}</p>
        <p className="text-fg-muted">
          {count(shown.chapters, "chapter")}, {count(shown.hours, "hour")}
        </p>
      </div>
      <p className="mt-4 text-fg-muted min-[900px]:hidden">A thicker book takes longer to read.</p>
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
