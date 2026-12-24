"use client";

import { useWorkshop } from "@/lib/workshop/progress";
import { cn } from "@/lib/utils";

/** Tasks done in a lab (or one step of it), from saved progress. */
export function LabProgress({ lab, step, total, bar = false }: { lab: string; step?: string; total: number; bar?: boolean }) {
  const p = useWorkshop().labs[lab] ?? {};
  const done = step ? (p[step]?.passed.length ?? 0) : Object.values(p).reduce((n, s) => n + s.passed.length, 0);
  if (!bar) return <span className={cn("label tabular-nums", done >= total && total > 0 ? "text-[#3f9a5b]" : "text-fg-subtle")}>{done >= total && total > 0 ? "Done" : `${done} / ${total} tasks`}</span>;
  return (
    <span className="flex items-center gap-3">
      <span className="h-1 w-24 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <span className="block h-full rounded-full bg-accent" style={{ width: `${(100 * Math.min(done, total)) / Math.max(1, total)}%` }} />
      </span>
      <span className="label tabular-nums text-fg-subtle">
        {done} / {total} tasks
      </span>
    </span>
  );
}
