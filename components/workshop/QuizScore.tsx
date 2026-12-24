"use client";

import { useWorkshop } from "@/lib/workshop/progress";

/** Best score so far on a quiz, or a dash. */
export function QuizScore({ id }: { id: string }) {
  const best = useWorkshop().quizzes[id];
  return <span className="label tabular-nums text-fg-subtle">{best ? `Best ${best.best} / ${best.of}` : "Not taken"}</span>;
}
