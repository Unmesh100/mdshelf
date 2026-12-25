"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Path, PathStep } from "@/lib/workshop/paths";
import { useWorkshop } from "@/lib/workshop/progress";
import { stepDone } from "./PathView";

const KEY = "workshop-pace";
const HOURS = [2, 4, 6, 8, 12, 20];

const inHours = (minutes: number) => (minutes < 60 ? `${Math.max(5, Math.round(minutes / 5) * 5)} minutes` : minutes < 90 ? "1 hour" : `${Math.round(minutes / 60)} hours`);

/** Says when a path will be finished at so many hours a week, and what fits in this one. */
export function Pace({ path }: { path: Path }) {
  const p = useWorkshop();
  const [hours, setHours] = useState(6);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const saved = Number(localStorage.getItem(KEY));
    /* eslint-disable react-hooks/set-state-in-effect -- the date and the saved pace are only known in the browser */
    if (HOURS.includes(saved)) setHours(saved);
    setNow(Date.now());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const left: PathStep[] = [];
  let k = 0;
  for (const m of path.milestones) for (const s of m.steps) if (!stepDone(path.id, k++, s, p)) left.push(s);
  if (!left.length || now === null) return null;

  const minutes = left.reduce((n, s) => n + s.minutes, 0);
  const weeks = Math.max(1, Math.ceil(minutes / (hours * 60)));
  const end = new Date(now + weeks * 7 * 86400000);
  // The steps of this week: in order, as long as they fit. The first one always counts, however long it is.
  const week: PathStep[] = [];
  let spent = 0;
  for (const s of left) {
    if (week.length && spent + s.minutes > hours * 60) break;
    week.push(s);
    spent += s.minutes;
  }

  return (
    <div className="rounded-xl bg-surface p-6">
      <h2 className="head text-xl">Your pace</h2>
      <label className="mt-3 flex items-center gap-3">
        <select
          value={hours}
          onChange={(e) => {
            setHours(Number(e.target.value));
            localStorage.setItem(KEY, e.target.value);
          }}
          className="field h-10 w-auto px-2.5"
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        hours a week
      </label>
      <p className="mt-3 text-fg-muted">
        About {inHours(minutes)} left. At this pace you finish {weeks === 1 ? "this week" : <>around <b className="font-semibold text-fg">{end.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(end.getFullYear() !== new Date(now).getFullYear() ? { year: "numeric" } : {}) })}</b></>}.
      </p>
      <h3 className="mt-5 font-semibold">Next, for this week</h3>
      <ol className="mt-2 divide-y divide-line border-y border-line">
        {week.slice(0, 6).map((s) => (
          <li key={`${s.kind}:${s.ref}`} className="flex items-baseline justify-between gap-4 py-2">
            <Link href={s.href} className="min-w-0 underline-offset-4 hover:underline">
              {s.title}
            </Link>
            <span className="shrink-0 text-[0.9375rem] tabular-nums text-fg-subtle">{s.minutes} min</span>
          </li>
        ))}
      </ol>
      {week.length > 6 && <p className="mt-2 text-[0.9375rem] text-fg-subtle">and {week.length - 6} more</p>}
    </div>
  );
}
