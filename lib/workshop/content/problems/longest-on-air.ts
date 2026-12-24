import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: sort by start, merge what overlaps or touches, keep the longest merged period. */
function solve(shifts: number[][]): number {
  const ordered = [...shifts].sort((a, b) => a[0] - b[0]);
  let best = 0;
  let start = 0;
  let end = -1;
  for (const [s, e] of ordered) {
    if (end >= 0 && s <= end) end = Math.max(end, e);
    else {
      start = s;
      end = e;
    }
    best = Math.max(best, end - start);
  }
  return best;
}

const ex = (shifts: number[][]) => ({ args: [shifts], expected: solve(shifts) });

function shifts(r: Rng, n: number, horizon: number, longest: number): number[][] {
  return Array.from({ length: n }, () => {
    const s = r.int(0, horizon);
    return [s, s + r.int(1, longest)];
  });
}

export const problem: Problem = {
  id: "longest-on-air",
  title: "The Longest Time on Air",
  pattern: "05-intervals",
  difficulty: "Easy",
  summary: "Merge presenters' shifts and report the longest unbroken stretch on air.",
  statement: `A community radio station is on air whenever at least one volunteer presenter is in the studio. \`shifts\` lists every presenter's shift as \`[start, end]\`, in minutes since the station first opened: the presenter is there from \`start\` up to but not including \`end\`. Shifts come in no particular order and may overlap.

A shift that ends at minute 60 and another that starts at minute 60 make one unbroken broadcast. Return the length, in minutes, of the longest unbroken stretch on air. If there are no shifts, return \`0\`.

**Constraints:** \`0 <= len(shifts) <= 100,000\`, and \`0 <= start < end <= 1,000,000,000\`.`,
  params: ["shifts"],
  entry: { python: "longest_on_air", javascript: "longestOnAir" },
  starter: {
    python: `def longest_on_air(shifts):
    # Return the length of the longest unbroken stretch covered by the shifts.
    pass
`,
    javascript: `function longestOnAir(shifts) {
  // Return the length of the longest unbroken stretch covered by the shifts.
}
`,
  },
  solution: {
    python: `def longest_on_air(shifts):
    best = 0
    start = end = None
    for s, e in sorted(shifts):
        if end is not None and s <= end:   # overlaps or touches the current stretch
            end = max(end, e)
        else:                              # a gap: a new stretch begins
            start, end = s, e
        best = max(best, end - start)
    return best
`,
    javascript: `function longestOnAir(shifts) {
  const ordered = [...shifts].sort((a, b) => a[0] - b[0]);
  let best = 0;
  let start = 0;
  let end = -1;
  for (const [s, e] of ordered) {
    if (end >= 0 && s <= end) end = Math.max(end, e);  // overlaps or touches the current stretch
    else {                                             // a gap: a new stretch begins
      start = s;
      end = e;
    }
    best = Math.max(best, end - start);
  }
  return best;
}
`,
  },
  explanation: `Sort the shifts by start time. Then each shift either continues the current stretch on air or begins a new one, and nothing earlier can matter: every earlier stretch ended before the current one began, or it would have been merged into it.

A shift continues the stretch when it starts at or before the stretch's end. The test is \`<=\`, not \`<\`, because a shift that starts the minute another ends leaves no silence between them. When it continues, the stretch ends at the *later* of the two ends; a short shift inside a long one must not pull the end back. After each shift, compare the current stretch's length with the best so far.

Sorting costs $O(n \\log n)$ and the pass $O(n)$, with $O(n)$ space for the sorted copy. Finding which shifts join up by comparing every pair costs $O(n^2)$: over a billion comparisons for 50,000 shifts.

A common slip is to add up the lengths of the shifts in a stretch instead of measuring from its start to its end. Overlapping minutes would then count twice.`,
  best: "O(n log n)",
  examples: [ex([[60, 120], [0, 45], [100, 180], [180, 200], [300, 330]]), ex([]), ex([[10, 20], [12, 15]])],
  tests: [
    ex([[0, 1]]),
    ex([[5, 10], [10, 15]]),
    ex([[5, 10], [11, 15]]),
    ex([[0, 100], [10, 20], [30, 40]]),
    ex([[30, 40], [10, 20], [0, 100]]),
    ex([[0, 10], [0, 10], [0, 10]]),
    ex([[0, 1000000000]]),
    ex([[0, 5], [6, 30], [31, 35], [5, 6]]),
    ex([[100, 200], [0, 50], [50, 99]]),
    ex(Array.from({ length: 300 }, (_, i) => [i * 10, i * 10 + 10])),
    ...generate(2101, 22, (r) => [shifts(r, r.int(0, 10), 60, 15)] as [number[][]], solve),
    ...generate(2102, 18, (r) => [shifts(r, r.int(1, 1500), r.int(100, 100000), r.int(1, 500))] as [number[][]], solve),
    ...generate(2103, 2, (r, i) => [shifts(r, 40000, 99990, [5, 3][i])] as [number[][]], solve),
  ],
  hints: [
    "If the shifts were sorted by start time, what is the only stretch a new shift could join?",
    "A shift joins the current stretch when it starts at or before the stretch's end. Should a shift that starts exactly when the stretch ends join it?",
    "Sort, then merge in one pass, extending the end with the larger of the two ends, and keep the longest end minus start.",
  ],
  limitMs: 2000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => {
  const s = (i * 7919) % (n * 10);
  return [s, s + 1 + (i % 20)];
})]`,
  tags: ["intervals", "merging"],
};
