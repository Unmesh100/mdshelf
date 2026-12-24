import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: for each question, binary search for the first sold number with at least k unsold numbers below it. */
function solve(sold: number[], queries: number[]): number[] {
  return queries.map((k) => {
    let lo = 0;
    let hi = sold.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (sold[mid] - mid - 1 >= k) hi = mid;
      else lo = mid + 1;
    }
    return k + lo;
  });
}

const c = (sold: number[], queries: number[]) => ({ args: [sold, queries], expected: solve(sold, queries) });

/** Strictly increasing ticket numbers with random gaps. */
function roll(r: { int: (lo: number, hi: number) => number }, n: number, gap: number): number[] {
  const out: number[] = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    x += r.int(1, gap);
    out.push(x);
  }
  return out;
}

export const problem: Problem = {
  id: "unsold-raffle-tickets",
  title: "The Raffle Tickets Nobody Bought",
  pattern: "06-binary-search",
  difficulty: "Easy",
  summary: "Answer many questions of the form \"what is the k-th smallest ticket number nobody bought?\" from a sorted list of sold numbers.",
  statement: `A school fete sells raffle tickets from a roll numbered 1, 2, 3 and so on. Buyers may ask for any number, so the numbers sold have gaps. \`sold\` lists the numbers sold, in increasing order, with no repeats.

After the draw, the organisers give the unsold tickets away as door prizes, and they keep asking questions such as "what is the 5th smallest number nobody bought?".

For each \`k\` in \`queries\`, return the \`k\`-th smallest positive whole number that is **not** in \`sold\`. Return the answers in the order of the questions. The roll never runs out, so every question has an answer; if nothing was sold, the answer to \`k\` is \`k\`.

**Constraints:** \`0 <= len(sold) <= 100,000\`, the numbers in \`sold\` are strictly increasing and from 1 to 1,000,000,000, \`1 <= len(queries) <= 100,000\`, and each \`k\` is from 1 to 1,000,000,000.`,
  params: ["sold", "queries"],
  entry: { python: "kth_unsold", javascript: "kthUnsold" },
  starter: {
    python: `def kth_unsold(sold, queries):
    # Return a list: for each k in queries, the k-th smallest number not in sold.
    pass
`,
    javascript: `function kthUnsold(sold, queries) {
  // Return an array: for each k in queries, the k-th smallest number not in sold.
}
`,
  },
  solution: {
    python: `def kth_unsold(sold, queries):
    answers = []
    for k in queries:
        lo, hi = 0, len(sold)
        while lo < hi:
            mid = (lo + hi) // 2
            if sold[mid] - mid - 1 >= k:   # at least k unsold numbers below sold[mid]
                hi = mid
            else:
                lo = mid + 1
        answers.append(k + lo)             # k unsold and lo sold numbers up to the answer
    return answers
`,
    javascript: `function kthUnsold(sold, queries) {
  return queries.map((k) => {
    let lo = 0;
    let hi = sold.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (sold[mid] - mid - 1 >= k) hi = mid; // at least k unsold numbers below sold[mid]
      else lo = mid + 1;
    }
    return k + lo;                            // k unsold and lo sold numbers up to the answer
  });
}
`,
  },
  explanation: `Ask how many unsold numbers lie below \`sold[i]\`. The numbers from 1 to \`sold[i]\` are \`sold[i]\` in all, and exactly \`i + 1\` of them were sold (the ones at positions 0 to \`i\`), so the count is \`sold[i] - i - 1\`. It never goes down as \`i\` grows, because each step along the list adds at least one number and exactly one sale.

So for a question \`k\`, "are there at least \`k\` unsold numbers below \`sold[i]\`?" reads *no, no, …, yes, yes* along the list, and binary search finds the first *yes*, at position \`p\`. The answer lies before \`sold[p]\` and after \`sold[p - 1]\`, so the numbers up to and including it are \`k\` unsold ones and \`p\` sold ones: the answer is \`k + p\`. If no position says *yes*, \`p\` is \`len(sold)\` and the formula still holds.

Each question costs $O(\\log n)$, so $q$ questions cost $O(q \\log n)$. Walking along the list for every question costs $O(n)$ each and $O(nq)$ in all: ten billion steps for 100,000 of each. Counting up from 1 is far worse, since an answer can be a billion.

The usual slip is an off-by-one in the count. Position \`i\` is the \`(i + 1)\`-th sale, so the count is \`sold[i] - (i + 1)\`; check it on \`sold = [1, 2, 3]\`, where every count must be 0.`,
  best: "O(q log n)",
  examples: [c([2, 3, 7, 11], [1, 2, 5, 9]), c([], [3]), c([1, 2, 3, 4], [1, 2])],
  tests: [
    c([], [1, 1000000000]),
    c([1], [1]),
    c([5], [1, 4, 5, 6]),
    c([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [1, 3, 10]),
    c([1000000000], [999999999, 1000000000, 1000000000]),
    c([2, 4, 6, 8, 10], [1, 2, 3, 4, 5, 6, 7]),
    ...generate(611, 20, (r) => {
      const sold = roll(r, r.int(0, 12), r.int(1, 4));
      return [sold, r.ints(r.int(1, 8), 1, 25)] as [number[], number[]];
    }, solve),
    ...generate(612, 20, (r) => {
      const gap = r.pick([1, 2, 3, 50, 1000]);
      const sold = roll(r, r.int(1, 600), gap);
      const top = sold[sold.length - 1];
      return [sold, r.ints(r.int(1, 300), 1, top + 50)] as [number[], number[]];
    }, solve),
    ...generate(613, 2, (r) => {
      const sold = roll(r, 50000, 2);
      const qs = Array.from({ length: 25000 }, () => (r.int(1, 10) <= 7 ? r.int(30000, 200000) : r.int(1, 30000)));
      return [sold, qs] as [number[], number[]];
    }, solve),
  ],
  hints: [
    "How many unsold numbers are smaller than `sold[i]`? You can say it using only `sold[i]` and `i`.",
    "That count never goes down along the list. For a question `k`, find the first position whose count is at least `k`.",
    "If that position is `p`, the answer is `k + p`: up to it there are `k` unsold numbers and `p` sold ones.",
  ],
  limitMs: 1500,
  growth: `(n) => [Array.from({ length: n }, (_, i) => 3 * i + 1 + (i % 2)), Array.from({ length: n }, (_, i) => ((i * 7919) % (3 * n)) + 1)]`,
  tags: ["binary search", "counting"],
};
