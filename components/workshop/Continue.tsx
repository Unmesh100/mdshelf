"use client";

import Link from "next/link";
import { count } from "@/lib/format";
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
  const days = streak(p.days);
  return (
    <div className="rounded-xl bg-surface p-6 sm:p-8">
      <h2 className="head text-2xl">{recent.length ? "Pick up where you left off" : "A good first step"}</h2>
      {recent.length ? (
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {recent.map((r, k) => (
            <li key={k}>
              <Link href={names[r.key].href} className="group block py-3">
                <span className="block text-[0.9375rem] text-fg-subtle">{r.verb}</span>
                <span className="link-of-group font-semibold">{names[r.key].title}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-3 text-lg text-fg-muted">Watch an idea move, then solve a problem that uses it. Everything you do is saved in this browser.</p>
          <p className="mt-6 flex flex-wrap gap-3">
            <Link href="/workshop/patterns/" className="btn-ink">
              Watch an animation
            </Link>
            <Link href="/workshop/problems/" className="btn">
              Pick a problem
            </Link>
          </p>
        </>
      )}
      {recent.length > 0 && (
        <p className="mt-5 text-fg-muted">
          {count(solved, "problem")} solved, {count(days, "day")} in a row.{" "}
          <Link href="/me/" className="link">
            See your progress
          </Link>
        </p>
      )}
    </div>
  );
}
