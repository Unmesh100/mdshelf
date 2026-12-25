"use client";

import Link from "next/link";
import { count } from "@/lib/format";
import { streak, useWorkshop } from "@/lib/workshop/progress";

type Named = Record<string, { title: string; href: string }>;
type Start = { text: string; links: { href: string; label: string }[] };

const START: Start = {
  text: "Watch an idea move, then solve a problem that uses it. Everything you do is saved in this browser.",
  links: [
    { href: "/workshop/patterns/", label: "Watch an animation" },
    { href: "/workshop/problems/", label: "Pick a problem" },
  ],
};

/** The most recent things touched among those named, and a few numbers, for an overview. `start` is what to do first. */
export function Continue({ names, start = START }: { names: Named; start?: Start }) {
  const p = useWorkshop();
  const recent: { when: number; key: string; verb: string }[] = [
    ...Object.entries(p.problems).map(([id, x]) => ({ when: x.when, key: `problem:${id}`, verb: x.solved ? "Solved" : "Working on" })),
    ...Object.entries(p.labs).flatMap(([id, steps]) => Object.values(steps).map((x) => ({ when: x.when, key: `lab:${id}`, verb: x.done ? "Finished a step of" : "Building" }))),
    ...Object.entries(p.quizzes).map(([id, x]) => ({ when: x.when, key: `quiz:${id}`, verb: `Scored ${x.best}/${x.of} in` })),
    ...Object.entries(p.interviews).map(([id, x]) => ({ when: x.when, key: `interview:${id}`, verb: "Practised" })),
    ...Object.entries(p.animations).map(([id, x]) => ({ when: x.when, key: `animation:${id}`, verb: "Watched" })),
    ...Object.entries(p.lessons).map(([id, x]) => ({ when: x.when, key: `lesson:${id}`, verb: "Learnt" })),
    ...Object.entries(p.data).map(([id, x]) => ({ when: x.when, key: `data:${id}`, verb: ["Modelling", "Bronze in", "Silver in", "Gold in"][x.medal] })),
    ...Object.entries(p.arena).map(([id, x]) => ({ when: x.when, key: `arena:${id}`, verb: x.won ? "Beat" : "Played" })),
    ...Object.entries(p.sets).map(([id, x]) => ({ when: x.when, key: `set:${id.startsWith("week-") ? "week" : id}`, verb: `Scored ${x.points} of ${x.of} in` })),
  ]
    .filter((r) => names[r.key])
    .sort((a, b) => b.when - a.when)
    .slice(0, 4);
  const solved = Object.entries(p.problems).filter(([id, x]) => x.solved && names[`problem:${id}`]).length;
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
          <p className="mt-3 text-lg text-fg-muted">{start.text}</p>
          <p className="mt-6 flex flex-wrap gap-3">
            {start.links.map((l, k) => (
              <Link key={l.href} href={l.href} className={k ? "btn" : "btn-ink"}>
                {l.label}
              </Link>
            ))}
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
