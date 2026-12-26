"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { bookStyle } from "@/lib/format";

/** Sound levels in a library reading room, one reading a minute. */
const LEVELS = [44, 41, 58, 63, 47, 39, 42, 71, 45, 43, 40, 52, 49, 66, 46, 42, 38, 41, 55, 48, 44, 74, 69, 47, 43, 40, 45, 51, 62, 46, 42, 39, 44, 57, 41, 78, 48, 43, 53, 46, 60, 44, 42, 50];
const FLOOR = 30;
const CEILING = 82;

const CODE: [string, string?][][] = [
  [["def ", "tk"], ["longest_quiet", "tf"], ["(levels, limit, allowed):"]],
  [["    left = loud = best = "], ["0", "tn"]],
  [["    for ", "tk"], ["right, level "], ["in ", "tk"], ["enumerate", "tf"], ["(levels):"]],
  [["        loud += level > limit"]],
  [["        while ", "tk"], ["loud > allowed:"]],
  [["            loud -= levels[left] > limit"]],
  [["            left += "], ["1", "tn"]],
  [["        best = "], ["max", "tf"], ["(best, right - left + "], ["1", "tn"], [")"]],
  [["    return ", "tk"], ["best"]],
];

/** The same algorithm as the listing beside it, also remembering where the best window starts. */
function longestQuiet(limit: number, allowed: number) {
  let left = 0;
  let loud = 0;
  let best = 0;
  let start = 0;
  LEVELS.forEach((level, right) => {
    loud += level > limit ? 1 : 0;
    while (loud > allowed) loud -= LEVELS[left++] > limit ? 1 : 0;
    if (right - left + 1 > best) {
      best = right - left + 1;
      start = left;
    }
  });
  return { best, start };
}

/** One Workshop problem, small enough to play with on the home page. */
export function QuietStretch() {
  const [limit, setLimit] = useState(56);
  const [allowed, setAllowed] = useState(1);
  const id = useId();
  const { best, start } = longestQuiet(limit, allowed);
  const height = (level: number) => `${((level - FLOOR) / (CEILING - FLOOR)) * 100}%`;

  return (
    <div className="grid overflow-hidden rounded-xl bg-surface" style={bookStyle("#2443d6")}>
      <div className="flex flex-col p-5 sm:p-8">
        <p className="head text-xl" aria-live="polite">
          {best === 0 ? "No quiet minute at this limit" : `Longest quiet stretch: ${best} minute${best === 1 ? "" : "s"}`}
        </p>
        <div className="relative mt-6 flex h-52 items-end gap-[2px] sm:h-64 sm:gap-[3px]" aria-hidden>
          {LEVELS.map((level, i) => {
            const inside = i >= start && i < start + best;
            return (
              <span
                key={i}
                className="flex-1 rounded-t-[2px]"
                style={{ height: height(level), background: inside ? "var(--book)" : "var(--line-strong)", opacity: inside && level > limit ? 0.5 : 1 }}
              />
            );
          })}
          <span className="absolute inset-x-0 border-t-2 border-fg" style={{ bottom: height(limit) }} />
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 sm:gap-8">
          <Slider id={`${id}a`} label="Loud means above" value={`${limit} decibels`} min={38} max={80} at={limit} onChange={setLimit} />
          <Slider id={`${id}b`} label="Loud minutes allowed" value={String(allowed)} min={0} max={5} at={allowed} onChange={setAllowed} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col justify-between gap-6 border-t border-line p-5 sm:flex-row sm:items-end sm:p-8">
        <pre className="edge-fade scroll-thin min-w-0 overflow-x-auto font-mono text-[0.875rem] leading-[1.75]" tabIndex={0} aria-label="The algorithm in Python">
          {CODE.map((line, i) => (
            <span key={i} className="block">
              {line.map(([text, token], k) => (
                <span key={k} className={token}>
                  {text}
                </span>
              ))}
            </span>
          ))}
        </pre>
        <Link href="/workshop/problems/quiet-stretch/" className="btn shrink-0 self-start sm:self-end">
          Solve this problem yourself
        </Link>
      </div>
    </div>
  );
}

function Slider({ id, label, value, min, max, at, onChange }: { id: string; label: string; value: string; min: number; max: number; at: number; onChange: (n: number) => void }) {
  return (
    <div>
      <label htmlFor={id} className="flex justify-between gap-4 text-[0.9375rem]">
        <span className="font-medium">{label}</span>
        <output htmlFor={id} className="tabular-nums text-fg-muted">
          {value}
        </output>
      </label>
      <input id={id} type="range" min={min} max={max} value={at} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 h-6 w-full accent-[var(--accent)]" />
    </div>
  );
}
