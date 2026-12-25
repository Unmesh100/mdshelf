"use client";

import { Meter } from "@/components/workshop/ui";
import { cn } from "@/lib/utils";
import { useWorkshop } from "@/lib/workshop/progress";

/** How many of these problems are solved. */
export function SolvedMeter({ ids }: { ids: string[] }) {
  const p = useWorkshop();
  return <Meter done={ids.filter((id) => p.problems[id]?.solved).length} total={ids.length} unit="solved" />;
}

/** A mark that fills in when something is done. */
export function Dot({ done, tried }: { done: boolean; tried?: boolean }) {
  return (
    <span className={cn("inline-block size-2.5 shrink-0 rounded-full", done ? "bg-good" : tried ? "shadow-[inset_0_0_0_2px_var(--warn)]" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]")}>
      <span className="sr-only">{done ? "Done" : tried ? "Started" : "Not started"}</span>
    </span>
  );
}

export function SolvedDot({ id }: { id: string }) {
  const p = useWorkshop().problems[id];
  return <Dot done={!!p?.solved} tried={!!p} />;
}

export function LessonDot({ id }: { id: string }) {
  return <Dot done={!!useWorkshop().lessons[id]} />;
}

export function LessonMeter({ ids }: { ids: string[] }) {
  const p = useWorkshop();
  return <Meter done={ids.filter((id) => p.lessons[id]).length} total={ids.length} unit="done" />;
}
