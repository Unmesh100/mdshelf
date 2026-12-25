"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayNumber, weekNumber, weekStart } from "@/lib/bench/draw";
import type { SetSpec } from "@/lib/bench/sets";
import { count } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useWorkshop } from "@/lib/workshop/progress";

export const weekName = (week: number) => `Week of ${weekStart(week).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" })}`;

/** The best result of a set, for lists. */
export function SetBest({ id }: { id: string }) {
  const best = useWorkshop().sets[id];
  return <span className={cn("tabular-nums", best ? "font-semibold" : "text-fg-subtle")}>{best ? `Best: ${best.points} of ${best.of}` : "Not taken yet"}</span>;
}

/** This week's set, with how long it stays. */
export function WeekCard({ set }: { set: SetSpec }) {
  const [day, setDay] = useState<number | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the date is only known in the browser
  useEffect(() => setDay(dayNumber()), []);
  const sets = useWorkshop().sets;
  const week = weekNumber(day ?? 0);
  const best = sets[`week-${week}`];
  const left = day === null ? 0 : 7 - ((day + 3) % 7);
  return (
    <div className={cn("grid gap-x-14 gap-y-6 rounded-xl bg-surface p-6 transition-opacity duration-200 sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end", day === null && "opacity-0")}>
      <div>
        <p className="text-fg-muted">{weekName(week)}</p>
        <h2 className="display mt-2 text-[clamp(2rem,3.6vw,3rem)]">{set.name}</h2>
        <p className="mt-4 max-w-[42rem] text-lg text-fg-muted">{set.about}</p>
        <p className="mt-3 text-fg-subtle">
          {set.minutes} minutes. {left === 1 ? "The last day" : `${count(left, "day")} left`}.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-5 lg:flex-col lg:items-end">
        {best && (
          <span className="font-semibold tabular-nums">
            {best.points} of {best.of} points
          </span>
        )}
        <Link href={`/bench/sets/${set.id}/`} className="btn-ink">
          {best ? "Look at it again" : "Take it"}
        </Link>
      </div>
    </div>
  );
}
