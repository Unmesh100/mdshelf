"use client";

import Link from "next/link";
import { useState } from "react";
import type { ProblemSummary } from "@/lib/workshop/sheets";

/** Pick a problem to duel on. */
export function DuelPicker({ problems }: { problems: ProblemSummary[] }) {
  const [id, setId] = useState(problems.find((p) => p.difficulty === "Medium")?.id ?? problems[0]?.id ?? "");
  return (
    <div className="max-w-xl">
      <label className="block">
        <span className="label text-fg-subtle">Problem</span>
        <select value={id} onChange={(e) => setId(e.target.value)} className="mt-3 w-full rounded-lg border border-line-strong bg-bg px-3 py-2.5 text-lg">
          {["Easy", "Medium", "Hard"].map((d) => (
            <optgroup key={d} label={d}>
              {problems
                .filter((p) => p.difficulty === d)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} · {p.patternTitle}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <Link href={`/workshop/problems/${id}/#duel`} className="btn-ink mt-6">
        Start a duel on it
      </Link>
    </div>
  );
}
