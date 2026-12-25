"use client";

import { useWorkshop } from "@/lib/workshop/progress";
import { cn } from "@/lib/utils";

export const MEDALS = ["No medal yet", "Bronze", "Silver", "Gold"] as const;

/** A medal as a disc with a ribbon. Level 0 is an empty outline. */
export function Medal({ level, className }: { level: number; className?: string }) {
  const [face, edge] = [["none", "var(--line-strong)"], ["#c07a45", "#8a4f24"], ["#b9c0c8", "#7b858f"], ["#e6b93a", "#a87a10"]][level];
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6 shrink-0", className)} aria-hidden>
      {level > 0 && <path d="M7 2h4l2 7H9zM17 2h-4l-2 7h4z" fill={edge} />}
      <circle cx="12" cy="15" r="7" fill={face} stroke={edge} strokeWidth="1.75" />
    </svg>
  );
}

export const showScore = (metric: string, score: number) => (metric === "accuracy" ? `${(100 * score).toFixed(1)}%` : score.toFixed(metric === "rmse" ? 2 : 3));

/** What the learner has reached in a data lab. */
export function DataBest({ id, metric }: { id: string; metric: string }) {
  const d = useWorkshop().data[id];
  return (
    <span className="flex items-center gap-2.5 text-fg-muted">
      <Medal level={d?.medal ?? 0} />
      {d ? (
        <span>
          {MEDALS[d.medal]}, {showScore(metric, d.best)}
        </span>
      ) : (
        <span className="text-fg-subtle">Not tried yet</span>
      )}
    </span>
  );
}
