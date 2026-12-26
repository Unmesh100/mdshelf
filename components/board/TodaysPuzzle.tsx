"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayNumber } from "@/lib/bench/draw";
import type { Puzzle } from "@/lib/board/puzzles";

type Teaser = Pick<Puzzle, "id" | "title" | "difficulty" | "description">;

/** The site is built once and served for months, so the reader's browser decides which day it is. */
export function TodaysPuzzle({ puzzles }: { puzzles: Teaser[] }) {
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => setDay(dayNumber()), []);
  const puzzle = puzzles[(day ?? 0) % puzzles.length];

  return (
    <div className={`slip transition-opacity duration-200 ${day === null ? "opacity-0" : ""}`}>
      <p className="text-fg-muted">Today’s puzzle, {puzzle.difficulty.toLowerCase()}</p>
      <h2 className="head mt-1.5 text-[1.625rem] leading-tight">{puzzle.title}</h2>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-fg-muted">{puzzle.description}</p>
      <Link href={`/board/${puzzle.id}/`} className="btn-ink mt-7">
        Start designing
      </Link>
    </div>
  );
}
