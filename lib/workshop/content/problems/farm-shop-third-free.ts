import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: sort from dearest to cheapest; in every group of three, the third is free. */
function solve(prices: number[]): number {
  const sorted = [...prices].sort((a, b) => b - a);
  let total = 0;
  for (let i = 0; i < sorted.length; i++) if (i % 3 !== 2) total += sorted[i];
  return total;
}

const make = (prices: number[]) => ({ args: [prices], expected: solve(prices) });

export const problem: Problem = {
  id: "farm-shop-third-free",
  title: "Buy Two, Take One Free",
  pattern: "14-greedy-choices",
  difficulty: "Easy",
  summary: "Group a basket into buy-two-take-one deals so that the customer pays as little as possible.",
  statement: `A farm shop has an offer: whenever you pay for two items, you may take a third item free, as long as it costs **no more** than the cheaper of the two you paid for. Each item can be part of at most one deal, and the customer chooses how to group the items at the till.

A customer is buying every item whose price is in \`prices\`. Return the least she has to pay.

**Constraints:** \`0 <= len(prices) <= 100,000\`, and \`1 <= prices[i] <= 10,000\`.`,
  params: ["prices"],
  entry: { python: "least_to_pay", javascript: "leastToPay" },
  starter: {
    python: `def least_to_pay(prices):
    # Return the least total to pay when every third item can be free.
    pass
`,
    javascript: `function leastToPay(prices) {
  // Return the least total to pay when every third item can be free.
}
`,
  },
  solution: {
    python: `def least_to_pay(prices):
    total = 0
    for i, price in enumerate(sorted(prices, reverse=True)):
        if i % 3 != 2:           # pay for the two dearest of each group of three; the third is free
            total += price
    return total
`,
    javascript: `function leastToPay(prices) {
  const sorted = [...prices].sort((a, b) => b - a);
  let total = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i % 3 !== 2) total += sorted[i];  // pay for the two dearest of each group of three; the third is free
  }
  return total;
}
`,
  },
  explanation: `Sort the prices from dearest to cheapest and walk along them in threes: pay for the first two of each group and take the third free. Any one or two items left at the end are paid for.

Why is that the best grouping? Paying the least means getting the most value free, and a bound shows the greedy free items are as valuable as any can be. A free item needs two paid items at least as dear as itself. So in any grouping, list the free items from dearest down: the first, with its two payers, is three items costing at least its price, so it costs no more than the 3rd dearest price in the basket. The first two free items and their four payers are six items costing at least the second free item's price, so that costs no more than the 6th dearest price, and so on. The greedy grouping frees exactly the 3rd, 6th, 9th, … dearest items, meeting every one of those limits, so no grouping can get more free. This is the *matching a bound* argument.

The cost is the sort, $O(n \\log n)$, plus one pass. Trying every way to group the basket into deals grows faster than exponentially.

In JavaScript, copy the list before sorting it, and pass a comparison function, \`(a, b) => b - a\`; the default sort compares numbers as text, so it puts 10 before 9.`,
  best: "O(n log n)",
  examples: [make([6, 2, 5, 3, 3, 1, 4]), make([10, 10]), make([7, 7, 7, 7, 7, 7])],
  tests: [
    make([]),
    make([1]),
    make([10000]),
    make([5, 5, 5]),
    make([1, 2, 3]),
    make([3, 2, 1, 3]),
    make([10, 9, 1]),
    make([100, 1, 1, 1, 1, 1]),
    make([2, 2, 2, 2, 2, 2, 2]),
    make([9, 10, 100, 1000]),
    ...generate(1401, 24, (r, i) => [r.ints(r.int(1, i < 12 ? 8 : 60), 1, i % 3 === 0 ? 5 : 10000)] as [number[]], solve),
    ...generate(1402, 6, (r) => [r.ints(r.int(1000, 5000), 1, 10000)] as [number[]], solve),
    ...generate(1403, 3, (r) => [r.ints(50000, 1, 10000)] as [number[]], solve),
  ],
  hints: [
    "Which item can never be free, however you group the basket?",
    "The most expensive item that could possibly be free is the third dearest. What would it take to get it free?",
    "Sort from dearest to cheapest and take every third item free.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7919) % 10000) + 1)]`,
  tags: ["sorting", "exchange argument"],
};
