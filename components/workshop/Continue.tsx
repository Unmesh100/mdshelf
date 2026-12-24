"use client";

import Link from "next/link";
import { streak, useWorkshop } from "@/lib/workshop/progress";

type Named = Record<string, { title: string; href: string }>;

/** The most recent thing touched, and a few numbers, for the overview. */
export function Continue({ names }: { names: Named }) {
  const p = useWorkshop();
  const recent: { when: number; key: string; verb: string }[] = [
    ...Object.entries(p.problems).map(([id, x]) => ({ when: x.when, key: `problem:${id}`, verb: x.solved ? "Solved" : "Working on" })),
    ...Object.entries(p.labs).flatMap(([id, steps]) => Object.values(steps).map((x) => ({ when: x.when, key: `lab:${id}`, verb: x.done ? "Finished a step of" : "Building" }))),
    ...Object.entries(p.quizzes).map(([id, x]) => ({ when: x.when, key: `quiz:${id}`, verb: `Scored ${x.best}/${x.of} in` })),
    ...Object.entries(p.interviews).map(([id, x]) => ({ when: x.when, key: `interview:${id}`, verb: "Practised" })),
    ...Object.entries(p.animations).map(([id, x]) => ({ when: x.when, key: `animation:${id}`, verb: "Watched" })),
  ]
    .filter((r) => names[r.key])
    .sort((a, b) => b.when - a.when)
    .slice(0, 4);
  const solved = Object.values(p.problems).filter((x) => x.solved).length;
  return (
    <div className="rounded-2xl border border-line-strong p-6 sm:p-7">
      <div className="flex items-baseline justify-between gap-4">
        <p className="label text-fg-subtle">Pick up where you left off</p>
        <Link href="/me/" className="label text-fg-subtle hover:text-fg">
          {solved} solved · {streak(p.days)} day streak
        </Link>
      </div>
      {recent.length ? (
        <ul className="mt-4 divide-y divide-line">
          {recent.map((r, k) => (
            <li key={k}>
              <Link href={names[r.key].href} className="group flex items-baseline gap-3 py-3">
                <span className="w-36 shrink-0 text-[0.85rem] text-fg-subtle">{r.verb}</span>
                <span className="min-w-0 flex-1 group-hover:underline">{names[r.key].title}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-fg-muted">Nothing yet. A good first step: watch an idea move, then solve a problem that uses it. Everything you do is saved in this browser.</p>
      )}
    </div>
  );
}
