"use client";

import { useWorkshop } from "@/lib/workshop/progress";
import { cn } from "@/lib/utils";
import { Meter } from "./ui";

/** Tasks done in a lab (or one step of it), from saved progress. */
export function LabProgress({ lab, step, total, bar = false }: { lab: string; step?: string; total: number; bar?: boolean }) {
  const p = useWorkshop().labs[lab] ?? {};
  const done = step ? (p[step]?.passed.length ?? 0) : Object.values(p).reduce((n, s) => n + s.passed.length, 0);
  const all = done >= total && total > 0;
  if (!bar) return <span className={cn("text-[0.9375rem] tabular-nums", all ? "font-semibold text-good" : "text-fg-subtle")}>{all ? "Done" : `${done} of ${total} tasks`}</span>;
  return <Meter done={done} total={total} unit="tasks" />;
}
