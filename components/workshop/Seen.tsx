"use client";

import { useWorkshop } from "@/lib/workshop/progress";
import { cn } from "@/lib/utils";

/** A small dot that fills in once the learner has done the thing. */
export function Seen({ kind, id }: { kind: "animation" | "problem" | "quiz"; id: string }) {
  const p = useWorkshop();
  const done = kind === "animation" ? !!p.animations[id]?.seen : kind === "problem" ? !!p.problems[id]?.solved : !!p.quizzes[id];
  return <span aria-label={done ? "Done" : "Not done yet"} className={cn("inline-block size-2.5 shrink-0 rounded-full border", done ? "border-[#3f9a5b] bg-[#3f9a5b]" : "border-line-strong")} />;
}
