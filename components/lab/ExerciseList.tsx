"use client";

import Link from "next/link";
import { CheckIcon } from "@/components/icons";
import { bookStyle } from "@/lib/format";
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
    <ul className={cn("grid gap-px border border-line bg-line sm:grid-cols-2 sm:[&>li:last-child:nth-child(odd)]:col-span-2 xl:[&>li:last-child:nth-child(odd)]:col-span-1", cards.length === 3 ? "xl:grid-cols-3" : "xl:grid-cols-4")}>
      {cards.map((card) => {
        const result = practice[card.id];
        const status = !result ? "" : result.best !== undefined ? `Best ${result.best} of ${result.of ?? card.size}` : result.solved ? (result.first ? "Solved, first try" : "Solved") : "Tried";
        return (
          <li key={card.id} style={bookStyle(card.accent)} className="bg-bg">
            <Link href={`/lab/practice/${card.id}/`} className="group flex h-full min-h-[13.5rem] flex-col p-6 transition-colors duration-500 hover:bg-surface">
              <span className="label flex items-center justify-between gap-3 text-fg-subtle">
                <span className="flex items-center gap-2.5">
                  <span className="size-1.5 rounded-full bg-book" />
                  {card.level}
                </span>
                {card.minutes} min
              </span>
              <span className="mt-6 font-serif text-[1.55rem] leading-[1.08] tracking-[-0.01em]">
                <span className="link-sweep">{card.title}</span>
              </span>
              <span className="mt-2.5 text-[0.9rem] leading-relaxed text-fg-muted">{card.blurb}</span>
              <span className={cn("label mt-auto flex items-center gap-2 pt-5 text-book", !status && "invisible")}>
                {result?.solved && <CheckIcon width={12} height={12} strokeWidth={3} />}
                {status || "New"}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
