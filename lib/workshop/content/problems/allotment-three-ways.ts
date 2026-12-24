import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a second cut at boundary b pairs with every earlier boundary whose running total is a third. */
function solve(harvest: number[]): number {
  const n = harvest.length;
  let total = 0;
  for (const h of harvest) total += h;
  if (total % 3 !== 0) return 0;
  const third = total / 3;
  let running = 0;
  let firsts = 0;
  let ways = 0;
  for (let b = 1; b < n; b++) {
    running += harvest[b - 1];
    if (running === 2 * third) ways += firsts;
    if (running === third) firsts++;
  }
  return ways;
}

const ex = (harvest: number[]) => ({ args: [harvest], expected: solve(harvest) });

/** Random profits, with the last plot nudged so the total is a multiple of 3 most of the time. */
function plots(r: Rng, n: number, lo: number, hi: number, zeros: number): number[] {
  const xs = Array.from({ length: n }, () => (r.next() < zeros ? 0 : r.int(lo, hi)));
  if (n > 0 && r.next() < 0.85) {
    const total = xs.reduce((a, b) => a + b, 0);
    const off = ((total % 3) + 3) % 3;
    const last = xs[n - 1] - off;
    xs[n - 1] = last >= lo ? last : last + 3;
  }
  return xs;
}

export const problem: Problem = {
  id: "allotment-three-ways",
  title: "Three Fair Shares of the Allotment",
  pattern: "04-running-totals",
  difficulty: "Medium",
  summary: "Count the ways to cut a row of plots into three pieces with equal total profit.",
  statement: `Three siblings share a row of allotment plots. \`harvest[i]\` is this year's profit from plot \`i\`, in pounds, after paying for seed and water, so it can be negative.

They will make two cuts to split the row into three pieces of neighbouring plots, each with **at least one plot**: the first sibling takes the left piece, the second the middle piece and the third the right piece. Count the ways to place the two cuts so that all three pieces have the same total profit. With fewer than three plots there is no way, so return \`0\`.

**Constraints:** \`0 <= len(harvest) <= 100,000\`, and each profit is a whole number from -1,000 to 1,000.`,
  params: ["harvest"],
  entry: { python: "fair_splits", javascript: "fairSplits" },
  starter: {
    python: `def fair_splits(harvest):
    # Return the number of ways to cut the row into three non-empty pieces with equal totals.
    pass
`,
    javascript: `function fairSplits(harvest) {
  // Return the number of ways to cut the row into three non-empty pieces with equal totals.
}
`,
  },
  solution: {
    python: `def fair_splits(harvest):
    total = sum(harvest)
    if total % 3 != 0:
        return 0
    third = total // 3
    running = firsts = ways = 0
    for b in range(1, len(harvest)):   # b is a boundary that leaves plots b.. for the third sibling
        running += harvest[b - 1]      # the total of plots 0 to b - 1
        if running == 2 * third:
            ways += firsts             # a second cut here pairs with every earlier first cut
        if running == third:
            firsts += 1                # only now may b serve as a first cut
    return ways
`,
    javascript: `function fairSplits(harvest) {
  let total = 0;
  for (const h of harvest) total += h;
  if (total % 3 !== 0) return 0;
  const third = total / 3;
  let running = 0;
  let firsts = 0;
  let ways = 0;
  for (let b = 1; b < harvest.length; b++) {  // b is a boundary that leaves plots b.. for the third sibling
    running += harvest[b - 1];                // the total of plots 0 to b - 1
    if (running === 2 * third) ways += firsts; // a second cut here pairs with every earlier first cut
    if (running === third) firsts++;           // only now may b serve as a first cut
  }
  return ways;
}
`,
  },
  explanation: `Write $P_b$ for the running total of the first $b$ plots, and $S$ for the total of the whole row. A cut is a boundary between plots, so cuts at boundaries $a < b$ give pieces worth $P_a$, $P_b - P_a$ and $S - P_b$. All three are equal exactly when $P_a = S/3$ and $P_b = 2S/3$. If $S$ is not a multiple of 3, there is no way at all.

So the question is about pairs of boundaries: count pairs $a < b$ with $P_a = S/3$ and $P_b = 2S/3$, where $a \\ge 1$ keeps the first piece non-empty and $b \\le n - 1$ keeps the last piece non-empty. Walk the boundaries from left to right with a running total, keeping \`firsts\`, the number of boundaries so far whose total is a third. At each boundary whose total is two thirds, every one of those earlier boundaries is a valid first cut, so add \`firsts\` to the answer.

Order matters when the total is zero, because then a third and two thirds are the same number. Check whether the boundary can be a *second* cut before counting it as a possible first cut, or a boundary would pair with itself and leave the middle piece empty.

One pass after the total: $O(n)$ time and $O(1)$ extra space. Trying every pair of cuts is $O(n^2)$, and adding up each piece from scratch makes it $O(n^3)$. The answer itself can be close to $n^2/2$, about five billion for a long row of zeros, which is why it has to be counted, not listed.

In JavaScript, \`%\` keeps the sign, so \`-7 % 3\` is \`-1\`; testing \`!== 0\` is still right, since only the zero case matters.`,
  best: "O(n)",
  examples: [ex([2, 1, -1, 2, 0, 2, 0]), ex([1, 1, 1]), ex([0, 0, 0, 0])],
  tests: [
    ex([]),
    ex([0]),
    ex([0, 0]),
    ex([3, 3]),
    ex([1, 2, 3]),
    ex([3, 0, 3, 0, 3]),
    ex([-3, 3, -3, 3, 0]),
    ex([1, -1, 1, -1, 1, -1]),
    ex([5, -5, 5, -5, 5, -5, 5]),
    ex([1000, -1000, 1000, 1000]),
    ex(Array.from({ length: 500 }, () => 0)),
    ...generate(1901, 22, (r) => [plots(r, r.int(0, 12), -3, 3, 0.3)] as [number[]], solve),
    ...generate(1902, 18, (r) => [plots(r, r.int(1, 2000), -r.int(1, 1000), r.int(1, 1000), r.next() * 0.6)] as [number[]], solve),
    ...generate(1903, 3, (r, i) => [plots(r, 100000, -1, 1, [0.9, 0.5, 0.2][i])] as [number[]], solve),
  ],
  hints: [
    "With running totals, a piece's total is the difference of two of them. What must the running total be at the first cut, and at the second?",
    "The first cut needs a running total of a third of the whole row, the second of two thirds, and the first must come before the second.",
    "Walk the boundaries once. Keep a count of boundaries so far at one third; at each boundary at two thirds, add that count. Mind the order when the total is zero.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => (i % 3) - 1)]`,
  tags: ["running total", "counting"],
};
