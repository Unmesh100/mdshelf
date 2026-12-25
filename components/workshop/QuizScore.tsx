"use client";

import { useWorkshop } from "@/lib/workshop/progress";

/** Best score so far on a quiz, or a dash. */
export function QuizScore({ id }: { id: string }) {
  const best = useWorkshop().quizzes[id];
  return <span className="tabular-nums">{best ? `Best ${best.best} of ${best.of}` : "Not taken"}</span>;
}
