import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: two indices walking towards each other over the sorted prices. */
function solve(prices: number[], budget: number): number {
  const p = [...prices].sort((a, b) => a - b);
  let lo = 0;
  let hi = p.length - 1;
  let best = -1;
  while (lo < hi) {
    const total = p[lo] + p[hi];
    if (total > budget) hi--;
    else {
      best = Math.max(best, total);
      lo++;
    }
  }
  return best;
}

export const problem: Problem = {
  id: "best-pair-under-budget",
  title: "Two Gifts Under Budget",
  pattern: "01-two-indices",
  difficulty: "Easy",
  summary: "Pick two different gifts whose total is as large as possible without going over the budget.",
  statement: `A school is buying a leaving present for two retiring teachers. The shop's prices are in \`prices\` (whole pounds, in no particular order), and the class has collected \`budget\` pounds.

Return the largest total of **two different items** that is at most \`budget\`. If no two items fit, return \`-1\`.

Two items may have the same price, but you may not use the same item twice.

**Constraints:** \`2 <= len(prices) <= 100,000\`, each price is from 1 to 1,000,000, and \`1 <= budget <= 2,000,000\`.`,
  params: ["prices", "budget"],
  entry: { python: "best_pair", javascript: "bestPair" },
  starter: {
    python: `def best_pair(prices, budget):
    # Return the largest total of two different items that is at most budget, or -1.
    pass
`,
    javascript: `function bestPair(prices, budget) {
  // Return the largest total of two different items that is at most budget, or -1.
}
`,
  },
  solution: {
    python: `def best_pair(prices, budget):
    p = sorted(prices)
    lo, hi = 0, len(p) - 1
    best = -1
    while lo < hi:
        total = p[lo] + p[hi]
        if total > budget:
            hi -= 1          # the dearest item cannot pair with anything that is left
        else:
            best = max(best, total)
            lo += 1          # try a dearer partner for the expensive item
    return best
`,
    javascript: `function bestPair(prices, budget) {
  const p = [...prices].sort((a, b) => a - b);
  let lo = 0;
  let hi = p.length - 1;
  let best = -1;
  while (lo < hi) {
    const total = p[lo] + p[hi];
    if (total > budget) hi--;        // the dearest item cannot pair with anything that is left
    else {
      best = Math.max(best, total);
      lo++;                          // try a dearer partner for the expensive item
    }
  }
  return best;
}
`,
  },
  explanation: `Sort the prices, then keep one finger on the cheapest item left and one on the dearest.

If the two together are over budget, the dearest item is too dear to go with *anything* that is left, because the cheapest is already as cheap as it gets. Drop it by moving the right finger.

If they fit, record the total, then move the left finger: this cheap item has now found its best partner, since every remaining partner is cheaper.

Each step throws away one item for good, so the walk takes $n$ steps after an $O(n \\log n)$ sort. Comparing every pair would take about $n^2/2$ steps: five billion for 100,000 prices.

In JavaScript, \`sort\` compares items as text unless you give it a comparison, so \`[10, 9].sort()\` keeps 10 first. Always pass \`(a, b) => a - b\` for numbers.`,
  best: "O(n log n)",
  examples: [
    { args: [[30, 12, 45, 25, 8], 50], expected: 42 },
    { args: [[40, 40, 15], 80], expected: 80 },
    { args: [[60, 70], 100], expected: -1 },
  ],
  tests: [
    { args: [[1, 1], 2], expected: 2 },
    { args: [[1, 1], 1], expected: -1 },
    { args: [[5, 5, 5], 9], expected: -1 },
    { args: [[1000000, 1000000], 2000000], expected: 2000000 },
    ...generate(101, 40, (r, i) => [r.ints(r.int(2, i < 20 ? 12 : 400), 1, 500), r.int(1, 1000)] as [number[], number], solve),
    ...generate(102, 4, (r) => [r.ints(60000, 1, 1000000), r.int(1, 2000000)] as [number[], number], solve),
  ],
  hints: [
    "Comparing every pair works but is far too slow for 100,000 prices. What does sorting let you rule out?",
    "After sorting, look at the cheapest and the dearest item. If they are over budget, which of the two can never be part of an answer?",
    "Move one finger at a time and record each total that fits. Stop when the fingers meet.",
  ],
  limitMs: 4000,
  growth: `(n) => {
  const prices = Array.from({ length: n }, (_, i) => ((i * 7919) % 1000003) + 1);
  return [prices, 1500000];
}`,
  tags: ["sorting", "two pointers"],
};

