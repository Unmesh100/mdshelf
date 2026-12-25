"use client";

import { useWorkshop } from "@/lib/workshop/progress";

/** Best debrief score on a round, or a dash. */
export function InterviewScore({ id }: { id: string }) {
  const best = useWorkshop().interviews[id];
  return <span className="tabular-nums">{best ? `Best ${best.score} of ${best.of}` : "Not taken"}</span>;
}
