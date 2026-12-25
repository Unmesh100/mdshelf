"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayNumber, pickFor } from "@/lib/bench/draw";
import { cn } from "@/lib/utils";
import { useWorkshop } from "@/lib/workshop/progress";

export type Daily = { id: string; title: string; summary: string; difficulty: string; topic: string };

/** The same problem for everyone on the same date. The reader's browser decides which day it is. */
export function Today({ problems }: { problems: Daily[] }) {
  const [day, setDay] = useState<number | null>(null);
  const progress = useWorkshop();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the date is only known in the browser
  useEffect(() => setDay(dayNumber()), []);
  const p = problems[pickFor(day ?? 0, problems.length)];
  const solved = !!progress.problems[p.id]?.solved;
  return (
    <div className={cn("rounded-xl bg-surface p-6 transition-opacity duration-200 sm:p-8", day === null && "opacity-0")}>
      <p className="text-fg-muted">
        Today&rsquo;s problem, {p.difficulty.toLowerCase()}, {p.topic.toLowerCase()}
      </p>
      <h2 className="display mt-2 text-[clamp(1.75rem,3vw,2.5rem)]">{p.title}</h2>
      <p className="mt-3 text-lg text-fg-muted">{p.summary}</p>
      <p className="mt-6 flex flex-wrap items-center gap-4">
        <Link href={`/bench/problems/${p.id}/`} className="btn-ink">
          {solved ? "Look at it again" : "Solve it"}
        </Link>
        {solved && <span className="font-semibold text-good">Solved. A new one comes at midnight.</span>}
      </p>
    </div>
  );
}
