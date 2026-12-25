"use client";

import Link from "next/link";
import type { ExerciseCard } from "@/lib/lab/catalog";
import { useProgress } from "@/lib/lab/progress";
import { cn } from "@/lib/utils";

export function PracticeTally({ ids }: { ids: string[] }) {
  const { practice } = useProgress();
  const done = ids.filter((id) => practice[id]?.solved || practice[id]?.best !== undefined).length;
  return (
    <span>
      {done} of {ids.length} done
    </span>
  );
}

export function ExerciseList({ cards }: { cards: ExerciseCard[] }) {
  const { practice } = useProgress();
  return (
    <ul className="border-t border-line">
      {cards.map((card) => {
        const result = practice[card.id];
        const status = !result ? "" : result.best !== undefined ? `Best ${result.best} of ${result.of ?? card.size}` : result.solved ? (result.first ? "Solved, first try" : "Solved") : "Tried";
        return (
          <li key={card.id} className="border-b border-line">
            <Link href={`/lab/practice/${card.id}/`} className="row-link grid gap-x-6 gap-y-1 px-2 py-4 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)_8.5rem] sm:items-baseline">
              <span className="head text-lg">{card.title}</span>
              <span className="text-fg-muted">{card.blurb}</span>
              <span className="text-[0.9375rem] text-fg-subtle sm:text-right">
                {status ? <span className={cn("font-semibold", result?.solved || result?.best !== undefined ? "text-good" : "text-warn")}>{status}</span> : `${card.level[0].toUpperCase()}${card.level.slice(1)}, ${card.minutes} min`}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
