import { generate } from "../../rng";
import type { Problem } from "../../types";

function trips(crates: number[], size: number): number {
  let used = 1;
  let load = 0;
  for (const c of crates) {
    if (load + c > size) {
      used++;
      load = 0;
    }
    load += c;
  }
  return used;
}

/** Reference: binary search on the answer. */
function solve(crates: number[], days: number): number {
  let lo = Math.max(...crates);
  let hi = crates.reduce((a, b) => a + b, 0);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (trips(crates, mid) <= days) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

export const problem: Problem = {
  id: "smallest-van",
  title: "The Smallest Van That Will Do",
  pattern: "06-binary-search",
  difficulty: "Medium",
  summary: "Choose the smallest van that delivers every crate, in order, within the deadline.",
  statement: `A bakery sends one van a day to a café. The crates must go **in the order given** in \`crates\` (their weights in kilograms), because the oldest bread goes first.

Each day the van takes as many of the next crates as fit within its capacity, then drives. A crate is never split, and a day's load never skips a crate to fit a lighter one.

Return the smallest whole-number capacity that delivers every crate within \`days\` days.

**Constraints:** \`1 <= len(crates) <= 100,000\`, each crate weighs 1 to 500 kg, and \`1 <= days <= len(crates)\`.`,
  params: ["crates", "days"],
  entry: { python: "smallest_van", javascript: "smallestVan" },
  starter: {
    python: `def smallest_van(crates, days):
    # Return the smallest capacity that delivers every crate, in order, within \`days\` days.
    pass
`,
    javascript: `function smallestVan(crates, days) {
  // Return the smallest capacity that delivers every crate, in order, within \`days\` days.
}
`,
  },
  solution: {
    python: `def smallest_van(crates, days):
    def days_needed(size):
        used, load = 1, 0
        for c in crates:
            if load + c > size:      # this crate waits for tomorrow's van
                used += 1
                load = 0
            load += c
        return used

    lo, hi = max(crates), sum(crates)  # the heaviest crate must fit; one day for everything always works
    while lo < hi:
        mid = (lo + hi) // 2
        if days_needed(mid) <= days:
            hi = mid                   # mid works, so the answer is mid or smaller
        else:
            lo = mid + 1               # mid is too small
    return lo
`,
    javascript: `function smallestVan(crates, days) {
  const daysNeeded = (size) => {
    let used = 1;
    let load = 0;
    for (const c of crates) {
      if (load + c > size) {           // this crate waits for tomorrow's van
        used++;
        load = 0;
      }
      load += c;
    }
    return used;
  };
  let lo = Math.max(...crates);        // the heaviest crate must fit
  let hi = crates.reduce((a, b) => a + b, 0); // one day for everything always works
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (daysNeeded(mid) <= days) hi = mid;    // mid works, so the answer is mid or smaller
    else lo = mid + 1;                        // mid is too small
  }
  return lo;
}
`,
  },
  explanation: `You are not searching a list here. You are searching the *answers*.

For any capacity you can count the days it needs, in one pass: fill the van until the next crate would not fit, then start a new day. And a bigger van never needs *more* days. So if you lay the capacities out in a row, the answer "fits within the deadline?" reads no, no, no, … yes, yes, yes. The first yes is the answer, and binary search finds it.

The smallest sensible capacity is the heaviest crate, and the largest you ever need is the total weight, which does it in one day. That range has at most $500 \\times 100{,}000$ values, so about 26 halvings, each a pass of $n$ crates: $O(n \\log W)$, where $W$ is the total weight.

In JavaScript, \`Math.max(...crates)\` spreads every crate into one call, which can overflow the call stack for very long lists. A loop or \`reduce\` is safer for millions of items.`,
  best: "O(n log W)",
  examples: [
    { args: [[8, 5, 7, 3, 6, 4], 3], expected: 13 },
    { args: [[10, 10, 10], 3], expected: 10 },
    { args: [[2, 9, 4], 1], expected: 15 },
  ],
  tests: [
    { args: [[500], 1], expected: 500 },
    { args: [[1, 1, 1, 1], 4], expected: 1 },
    { args: [[1, 1, 1, 1], 2], expected: 2 },
    ...generate(301, 40, (r, i) => {
      const crates = r.ints(r.int(1, i < 20 ? 12 : 600), 1, 500);
      return [crates, r.int(1, crates.length)] as [number[], number];
    }, solve),
    ...generate(302, 3, (r) => {
      const crates = r.ints(80000, 1, 500);
      return [crates, r.int(1, 2000)] as [number[], number];
    }, solve),
  ],
  hints: [
    "Given a capacity, can you count the days it needs in one pass?",
    "If a capacity works, does every larger capacity also work?",
    "Binary search over capacities between the heaviest crate and the total weight.",
  ],
  limitMs: 5000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 131) % 500) + 1), Math.max(1, Math.floor(n / 20))]`,
  tags: ["binary search on the answer"],
};

