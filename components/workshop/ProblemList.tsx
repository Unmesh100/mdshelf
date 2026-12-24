"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useWorkshop } from "@/lib/workshop/progress";
import type { Difficulty } from "@/lib/workshop/types";
import { cn } from "@/lib/utils";

export type ProblemCard = { id: string; title: string; summary: string; difficulty: Difficulty; pattern: string; patternTitle: string; patternNumber: number; tags: string[] };

const DIFF_TONE: Record<Difficulty, string> = { Easy: "text-[#3f9a5b]", Medium: "text-[#b7791f]", Hard: "text-accent" };

export function ProblemList({ cards }: { cards: ProblemCard[] }) {
  const progress = useWorkshop();
  const [q, setQ] = useState("");
  const [pattern, setPattern] = useState("all");
  const [diff, setDiff] = useState<"all" | Difficulty>("all");
  const [state, setState] = useState<"all" | "todo" | "solved">("all");
  const patterns = useMemo(() => [...new Map(cards.map((c) => [c.pattern, c])).values()].sort((a, b) => a.patternNumber - b.patternNumber), [cards]);

  const shown = cards.filter((c) => {
    const solved = !!progress.problems[c.id]?.solved;
    const text = `${c.title} ${c.summary} ${c.tags.join(" ")} ${c.patternTitle}`.toLowerCase();
    return (
      (pattern === "all" || c.pattern === pattern) &&
      (diff === "all" || c.difficulty === diff) &&
      (state === "all" || (state === "solved" ? solved : !solved)) &&
      (!q.trim() || q.toLowerCase().split(/\s+/).every((w) => text.includes(w)))
    );
  });

  const select = "rounded-full border border-line-strong bg-bg px-3 py-1.5 text-[0.86rem] text-fg";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search problems"
          aria-label="Search problems"
          className="min-w-[12rem] flex-1 rounded-full border border-line-strong bg-bg px-4 py-1.5 text-[0.9rem] placeholder:text-fg-subtle"
        />
        <select aria-label="Pattern" value={pattern} onChange={(e) => setPattern(e.target.value)} className={select}>
          <option value="all">All patterns</option>
          {patterns.map((p) => (
            <option key={p.pattern} value={p.pattern}>
              {p.patternNumber}. {p.patternTitle}
            </option>
          ))}
        </select>
        <select aria-label="Difficulty" value={diff} onChange={(e) => setDiff(e.target.value as typeof diff)} className={select}>
          <option value="all">Any difficulty</option>
          <option>Easy</option>
          <option>Medium</option>
          <option>Hard</option>
        </select>
        <select aria-label="Status" value={state} onChange={(e) => setState(e.target.value as typeof state)} className={select}>
          <option value="all">Solved or not</option>
          <option value="todo">Not solved yet</option>
          <option value="solved">Solved</option>
        </select>
      </div>
      <p className="label mt-6 text-fg-subtle" role="status">
        {shown.length} of {cards.length} problems
      </p>
      <ol className="mt-3 divide-y divide-line border-y border-line">
        {shown.map((c) => {
          const solved = !!progress.problems[c.id]?.solved;
          const tried = !!progress.problems[c.id];
          return (
            <li key={c.id}>
              <Link href={`/workshop/problems/${c.id}/`} className="group grid gap-x-6 gap-y-1 py-4 transition-colors hover:bg-surface sm:grid-cols-[1.5rem_minmax(0,1fr)_10rem_5rem] sm:items-center sm:px-2">
                <span
                  aria-label={solved ? "Solved" : tried ? "Tried" : "Not tried"}
                  className={cn("hidden size-3 rounded-full border sm:block", solved ? "border-[#3f9a5b] bg-[#3f9a5b]" : tried ? "border-[#b7791f]" : "border-line-strong")}
                />
                <span className="min-w-0">
                  <span className="font-medium group-hover:underline">{c.title}</span>
                  <span className="mt-0.5 block truncate text-[0.88rem] text-fg-muted">{c.summary}</span>
                </span>
                <span className="text-[0.85rem] text-fg-subtle">{c.patternTitle}</span>
                <span className={cn("label", DIFF_TONE[c.difficulty])}>{c.difficulty}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
