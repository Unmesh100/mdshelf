"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useWorkshop } from "@/lib/workshop/progress";
import type { Difficulty } from "@/lib/workshop/types";
import { cn } from "@/lib/utils";

export type ProblemCard = { id: string; title: string; summary: string; difficulty: Difficulty; pattern: string; patternTitle: string; patternNumber: number; tags: string[] };

const DIFF_TONE: Record<Difficulty, string> = { Easy: "text-good", Medium: "text-warn", Hard: "text-bad" };

/** A list of problems that can be searched and filtered. `group` is what `pattern` stands for in this list. */
export function ProblemList({ cards, base = "/workshop/problems/", group = "pattern" }: { cards: ProblemCard[]; base?: string; group?: "pattern" | "subject" }) {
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

  const select = "field !w-auto h-11 px-3 max-sm:flex-1";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search problems"
          aria-label="Search problems"
          className="field h-11 min-w-[14rem] flex-1 px-4 max-sm:basis-full"
        />
        <select aria-label={group === "pattern" ? "Pattern" : "Subject"} value={pattern} onChange={(e) => setPattern(e.target.value)} className={select}>
          <option value="all">All {group}s</option>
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
      <p className="mt-6 text-fg-muted" role="status">
        {shown.length} of {cards.length} problems
      </p>
      <ol className="mt-3 border-t border-line">
        {shown.map((c) => {
          const solved = !!progress.problems[c.id]?.solved;
          const tried = !!progress.problems[c.id];
          return (
            <li key={c.id} className="border-b border-line">
              <Link href={`${base}${c.id}/`} className="row-link grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 px-2 py-4 lg:grid-cols-[1.25rem_minmax(0,4fr)_minmax(0,6fr)_minmax(0,2.5fr)_5rem] lg:gap-x-6">
                <span className={cn("size-2.5 rounded-full", solved ? "bg-good" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]", tried && !solved && "shadow-[inset_0_0_0_2px_var(--warn)]")}>
                  <span className="sr-only">{solved ? "Solved" : tried ? "Tried" : "Not tried"}</span>
                </span>
                <span className="head text-lg">{c.title}</span>
                <span className="text-fg-muted max-lg:col-span-2 max-lg:col-start-2 max-lg:row-start-2">{c.summary}</span>
                <span className="text-fg-subtle max-lg:hidden">{c.patternTitle}</span>
                <span className={cn("text-right font-semibold max-lg:col-start-3 max-lg:row-start-1", DIFF_TONE[c.difficulty])}>{c.difficulty}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      {!shown.length && (
        <p className="py-14 text-center text-lg text-fg-muted">
          No problem matches.{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              setQ("");
              setPattern("all");
              setDiff("all");
              setState("all");
            }}
          >
            Clear the filters
          </button>
        </p>
      )}
    </div>
  );
}
