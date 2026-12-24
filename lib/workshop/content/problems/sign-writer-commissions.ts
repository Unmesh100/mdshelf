import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: by deadline, keeping the accepted fees in a min-heap and dropping the smallest when days run out. */
function solve(deadlines: number[], fees: number[]): number {
  const order = deadlines.map((_, i) => i).sort((a, b) => deadlines[a] - deadlines[b]);
  const heap: number[] = [];
  const push = (x: number) => {
    heap.push(x);
    let i = heap.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up] <= heap[i]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const pop = () => {
    const last = heap.pop()!;
    if (heap.length === 0) return;
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      let small = i;
      if (l < heap.length && heap[l] < heap[small]) small = l;
      if (l + 1 < heap.length && heap[l + 1] < heap[small]) small = l + 1;
      if (small === i) break;
      [heap[small], heap[i]] = [heap[i], heap[small]];
      i = small;
    }
  };
  for (const i of order) {
    push(fees[i]);
    if (heap.length > deadlines[i]) pop();
  }
  return heap.reduce((s, x) => s + x, 0);
}

type Args = [number[], number[]];
const make = (deadlines: number[], fees: number[]) => ({ args: [deadlines, fees], expected: solve(deadlines, fees) });

export const problem: Problem = {
  id: "sign-writer-commissions",
  title: "The Sign-Writer's Commissions",
  pattern: "14-greedy-choices",
  difficulty: "Medium",
  summary: "Choose which one-day jobs to accept, each with a deadline and a fee, to earn the most.",
  statement: `A sign-writer paints exactly one sign a day, on days 1, 2, 3 and so on. Commission \`i\` pays \`fees[i]\` pounds if its sign is painted on or before day \`deadlines[i]\`. A commission she cannot finish in time is turned down and pays nothing.

Choose which commissions to accept, and which day to paint each one, so that she earns as much as possible. Return that amount. With no commissions, return \`0\`.

**Constraints:** \`0 <= len(deadlines) = len(fees) <= 100,000\`, \`1 <= deadlines[i] <= 100,000\`, and \`1 <= fees[i] <= 1,000\`.`,
  params: ["deadlines", "fees"],
  entry: { python: "most_fees", javascript: "mostFees" },
  starter: {
    python: `def most_fees(deadlines, fees):
    # Return the most she can earn painting one sign a day, each by its deadline.
    pass
`,
    javascript: `function mostFees(deadlines, fees) {
  // Return the most she can earn painting one sign a day, each by its deadline.
}
`,
  },
  solution: {
    python: `import heapq


def most_fees(deadlines, fees):
    accepted = []                                    # a min-heap of the fees accepted so far
    for deadline, fee in sorted(zip(deadlines, fees)):
        heapq.heappush(accepted, fee)
        if len(accepted) > deadline:                 # more jobs than days up to this deadline
            heapq.heappop(accepted)                  # turn down the cheapest
    return sum(accepted)
`,
    javascript: `function mostFees(deadlines, fees) {
  const order = deadlines.map((_, i) => i).sort((a, b) => deadlines[a] - deadlines[b]);
  const heap = [];                                   // a min-heap of the fees accepted so far
  const push = (x) => {
    heap.push(x);
    let i = heap.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up] <= heap[i]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const popSmallest = () => {
    const last = heap.pop();
    if (heap.length === 0) return;
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      let small = i;
      if (l < heap.length && heap[l] < heap[small]) small = l;
      if (l + 1 < heap.length && heap[l + 1] < heap[small]) small = l + 1;
      if (small === i) break;
      [heap[small], heap[i]] = [heap[i], heap[small]];
      i = small;
    }
  };
  for (const i of order) {
    push(fees[i]);
    if (heap.length > deadlines[i]) popSmallest();   // more jobs than days: turn down the cheapest
  }
  return heap.reduce((sum, fee) => sum + fee, 0);
}
`,
  },
  explanation: `First, when is a set of commissions possible at all? Paint them in order of deadline. That works exactly when, for every day \`d\`, at most \`d\` of the chosen commissions are due by day \`d\`; painting in deadline order never misses a deadline that some other order would meet, by the same neighbour swap that orders the tailor's alterations.

So walk through the commissions in order of deadline, keeping the fees accepted so far in a min-heap, and accept each one. If that makes more accepted jobs than there are days up to this deadline, one of them must go, and it should be the **cheapest**. Every accepted job is due by the current deadline, so whichever one goes, the same number of days is freed for the jobs still to come, which are all due later and only care how many earlier days are taken. Dropping the cheapest has exactly the same effect on the future and keeps the most money now: that is the exchange argument.

Sorting costs $O(n \\log n)$ and each job enters and leaves the heap at most once, for $O(n \\log n)$ in all. An equally good method takes jobs from the dearest down and paints each on the latest free day before its deadline. Searching for that free day by walking backwards one day at a time is the trap: when many jobs share late deadlines, each search walks past every day already filled, $O(n^2)$, which is over a billion steps for 50,000 commissions. A "next free day" table with union-find from Chapter 11 fixes that.

Note what does not work: taking the best-paid jobs first and painting each on the *earliest* free day. It can fill day 1 with a well-paid job that was not due until day 9, leaving no room for a job due on day 1.`,
  best: "O(n log n)",
  examples: [make([1, 3, 2, 3, 1, 2], [40, 50, 30, 10, 60, 45]), make([1, 1, 1], [5, 9, 7]), make([], [])],
  tests: [
    make([1], [1000]),
    make([5], [3]),
    make([2, 2], [4, 6]),
    make([1, 1], [4, 6]),
    make([3, 3, 3, 3], [1, 2, 3, 4]),
    make([9, 1], [100, 1]),
    make([100000, 100000, 1], [1, 1, 1]),
    make([2, 1, 2, 1], [8, 9, 7, 10]),
    make([4, 4, 4, 4, 1, 1, 1, 1], [5, 5, 5, 5, 6, 6, 6, 6]),
    ...generate(1411, 24, (r, i) => {
      const n = r.int(1, i < 12 ? 8 : 60);
      return [r.ints(n, 1, Math.max(1, Math.floor(n / 2))), r.ints(n, 1, i % 3 === 0 ? 5 : 1000)] as Args;
    }, solve),
    ...generate(1412, 6, (r) => {
      const n = r.int(1000, 5000);
      return [r.ints(n, 1, r.int(Math.floor(n / 10), n)), r.ints(n, 1, 1000)] as Args;
    }, solve),
    ...generate(1413, 3, (r, i) => {
      // Far more jobs than days, all due late: the days fill from the top down, and most jobs are turned down.
      const n = [50000, 60000, 20000][i];
      const [lo, hi] = [[n / 2 - 50, n / 2], [n / 2, n / 2], [n / 2, n]][i];
      return [r.ints(n, lo, hi), r.ints(n, 1, 99)] as Args;
    }, solve),
  ],
  hints: [
    "A chosen set of jobs can all be finished in time exactly when, for every day d, at most d of them are due by day d.",
    "Go through the jobs in order of deadline and accept each one. When there are more accepted jobs than days so far, one has to go. Which?",
    "Keep the accepted fees in a min-heap and drop the smallest whenever the count passes the current deadline. The heap's total is the answer.",
  ],
  limitMs: 1000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => Math.floor(n / 2) + (i % Math.max(1, Math.floor(n / 2)))), Array.from({ length: n }, (_, i) => ((i * 7919) % 1000) + 1)]`,
  tags: ["deadlines", "heap"],
};
