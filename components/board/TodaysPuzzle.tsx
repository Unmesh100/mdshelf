"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Puzzle } from "@/lib/board/puzzles";
import { ArrowRight } from "../icons";
import { DifficultyBadge } from "./Brief";

type Teaser = Pick<Puzzle, "id" | "title" | "difficulty" | "description">;

/** The site is built once and served for months, so the reader's browser decides which day it is. */
export function TodaysPuzzle({ puzzles }: { puzzles: Teaser[] }) {
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => setDay(new Date().getDay()), []);
  const puzzle = puzzles[(day ?? 0) % puzzles.length];

  return (
    <div className={`border border-line-strong bg-surface p-6 transition-opacity duration-500 sm:p-9 ${day === null ? "opacity-0" : ""}`}>
      <div className="flex items-center justify-between gap-4">
        <p className="label text-fg-subtle">Today’s question</p>
        <DifficultyBadge level={puzzle.difficulty} />
      </div>
      <h2 className="display mt-8 text-[clamp(2.4rem,4.6vw,4rem)]">{puzzle.title}</h2>
      <p className="mt-5 max-w-xl leading-relaxed text-fg-muted">{puzzle.description}</p>
      <Link href={`/board/${puzzle.id}/`} className="btn-ink mt-8">
        Start designing
        <span className="btn-arrow">
          <ArrowRight width={16} height={16} />
        </span>
      </Link>
    </div>
  );
}
