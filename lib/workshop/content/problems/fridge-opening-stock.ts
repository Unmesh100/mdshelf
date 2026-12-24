import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: the running total's lowest point says how far below the opening stock the fridge goes. */
function solve(changes: number[]): number {
  let total = 0;
  let need = 0;
  for (const c of changes) {
    total += c;
    need = Math.max(need, -total);
  }
  return need;
}

const ex = (changes: number[]) => ({ args: [changes], expected: solve(changes) });

export const problem: Problem = {
  id: "fridge-opening-stock",
  title: "Stocking the Community Fridge",
  pattern: "04-running-totals",
  difficulty: "Easy",
  summary: "Find the smallest opening stock that keeps a community fridge from ever running below empty.",
  statement: `Neighbours share a community fridge: volunteers put meals in and anyone may take them out. For each day, in order, \`changes[i]\` is the number of meals put in minus the number taken out that day, so it is negative on a busy day.

Before the first day, the organisers stock the fridge with some meals. The number of meals in the fridge at the end of every day must never be below zero. Return the smallest opening stock that makes sure of that. If the fridge never needs any, return \`0\`.

**Constraints:** \`0 <= len(changes) <= 200,000\`, and each change is a whole number from -1,000 to 1,000.`,
  params: ["changes"],
  entry: { python: "opening_stock", javascript: "openingStock" },
  starter: {
    python: `def opening_stock(changes):
    # Return the smallest opening stock that keeps every end-of-day count at zero or more.
    pass
`,
    javascript: `function openingStock(changes) {
  // Return the smallest opening stock that keeps every end-of-day count at zero or more.
}
`,
  },
  solution: {
    python: `def opening_stock(changes):
    total = 0     # meals gained since opening, as of the end of this day
    need = 0      # the deepest the running total has gone below zero
    for change in changes:
        total += change
        need = max(need, -total)
    return need
`,
    javascript: `function openingStock(changes) {
  let total = 0;  // meals gained since opening, as of the end of this day
  let need = 0;   // the deepest the running total has gone below zero
  for (const change of changes) {
    total += change;
    need = Math.max(need, -total);
  }
  return need;
}
`,
  },
  explanation: `If the fridge opens with \`s\` meals, the count at the end of day \`i\` is \`s\` plus the running total of the changes up to that day: $s + P_{i+1}$, in the notation of the chapter. Every one of those must be at least zero, so \`s\` must be at least $-P_{i+1}$ for every day, and the smallest stock that works is the largest of those, or zero if they are all negative.

So keep a running total as you go, and remember the lowest it has been. One pass, $O(n)$ time and $O(1)$ space.

Working out each day's count from scratch, by adding up every change before it, gives the same answer in $O(n^2)$: twenty billion additions for 200,000 days. So does trying opening stocks 0, 1, 2, … and replaying the whole log for each.

The pitfall is the starting value of the minimum. Start it at \`0\`, the running total before the first day, not at the first day's total, or a log whose every day is a gain would ask for a negative opening stock.`,
  best: "O(n)",
  examples: [ex([3, -5, 2, -4, 6]), ex([2, 1]), ex([-3])],
  tests: [
    ex([]),
    ex([0]),
    ex([1000]),
    ex([-1000]),
    ex([5, -5]),
    ex([-5, 5]),
    ex([0, 0, -1, 0, 1]),
    ex([10, -3, -3, -3, -3, 1]),
    ex(Array.from({ length: 200 }, () => -1000)),
    ex(Array.from({ length: 200 }, (_, i) => (i % 2 ? 1000 : -1000))),
    ...generate(1801, 20, (r) => [r.ints(r.int(0, 12), -9, 9)] as [number[]], solve),
    ...generate(1802, 20, (r) => {
      const lean = r.int(-50, 50);
      return [r.ints(r.int(1, 3000), -1000 + Math.max(0, lean), 1000 + Math.min(0, lean))] as [number[]];
    }, solve),
    ...generate(1803, 3, (r, i) => [r.ints(100000, -99 + i, 99 - 2 * i)] as [number[]], solve),
  ],
  hints: [
    "If the fridge opens with s meals, how many does it hold at the end of day i?",
    "That count is s plus the running total of the changes so far. It must be at least zero for every day.",
    "Keep the running total in one pass and remember its lowest point. The answer is how far below zero that lowest point is, or 0.",
  ],
  limitMs: 2000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 37) % 21) - 11)]`,
  tags: ["running total"],
};
