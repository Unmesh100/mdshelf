import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: tickets are in step exactly when number minus place is equal; count equal keys. */
function solve(tickets: number[]): number {
  const seen = new Map<number, number>();
  let pairs = 0;
  for (let j = 0; j < tickets.length; j++) {
    const key = tickets[j] - j;
    const before = seen.get(key) ?? 0;
    pairs += before;
    seen.set(key, before + 1);
  }
  return pairs;
}

const ex = (tickets: number[]) => ({ args: [tickets], expected: solve(tickets) });

export const problem: Problem = {
  id: "raffle-tickets-in-step",
  title: "Raffle Tickets in Step",
  pattern: "03-hash-lookups",
  difficulty: "Medium",
  summary: "Count the pairs of tickets whose numbers are exactly as far apart as their places.",
  statement: `A volunteer laid raffle tickets out in a row on the prize table, meaning to put them in order, each number one more than the last. The wind has moved some of them. \`tickets[i]\` is the number on the ticket now lying in place \`i\`.

Two tickets in places \`i < j\` are **in step** if their numbers are exactly as far apart as their places: \`tickets[j] - tickets[i] == j - i\`. Count the pairs of tickets that are in step.

**Constraints:** \`0 <= len(tickets) <= 100,000\`, and each number is from 1 to 1,000,000. Numbers may repeat, because the table holds tickets from several books.`,
  params: ["tickets"],
  entry: { python: "pairs_in_step", javascript: "pairsInStep" },
  starter: {
    python: `def pairs_in_step(tickets):
    # Return how many pairs i < j have tickets[j] - tickets[i] == j - i.
    pass
`,
    javascript: `function pairsInStep(tickets) {
  // Return how many pairs i < j have tickets[j] - tickets[i] == j - i.
}
`,
  },
  solution: {
    python: `def pairs_in_step(tickets):
    seen = {}                        # key -> how many earlier tickets have it
    pairs = 0
    for j, number in enumerate(tickets):
        key = number - j             # in step exactly when the keys are equal
        pairs += seen.get(key, 0)    # every earlier ticket with this key pairs with this one
        seen[key] = seen.get(key, 0) + 1
    return pairs
`,
    javascript: `function pairsInStep(tickets) {
  const seen = new Map();            // key -> how many earlier tickets have it
  let pairs = 0;
  for (let j = 0; j < tickets.length; j++) {
    const key = tickets[j] - j;      // in step exactly when the keys are equal
    const before = seen.get(key) ?? 0;
    pairs += before;                 // every earlier ticket with this key pairs with this one
    seen.set(key, before + 1);
  }
  return pairs;
}
`,
  },
  explanation: `The condition mixes two things for each ticket, its number and its place, and that makes it look as if every pair must be checked. Move the terms around so that each side talks about one ticket only:

$$t_j - t_i = j - i \\iff t_j - j = t_i - i$$

So give every ticket the key \`number - place\`. Two tickets are in step exactly when their keys are equal, and the question becomes "how many pairs share a key?", which a map of counts answers in one pass. For each ticket, every earlier ticket with the same key makes one pair; add that count, then count the ticket itself. Looking up before adding keeps a ticket from pairing with itself.

That is $O(n)$ time on average and $O(n)$ space for the map, against $O(n^2)$ for checking every pair: nearly two billion pairs for 60,000 tickets.

The answer can be large: a row that is perfectly in order has $n(n-1)/2$ pairs in step, about five billion for 100,000 tickets. That is fine in Python and in a JavaScript number, which is exact up to about $9 \\times 10^{15}$, but it would overflow a 32-bit integer in languages such as Java or C.`,
  best: "O(n)",
  examples: [ex([3, 4, 9, 6, 7, 1]), ex([5, 5, 5]), ex([10, 11, 12])],
  tests: [
    ex([]),
    ex([1]),
    ex([1, 2]),
    ex([2, 1]),
    ex([1, 3]),
    ex([7, 7]),
    ex([4, 1, 6, 3, 8]),
    ex([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
    ex([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]),
    ex([1000000, 1000000, 999999, 1000000]),
    ex(Array.from({ length: 2000 }, (_, i) => 500 + i)),
    ...generate(1601, 20, (r) => {
      const n = r.int(0, 12);
      return [Array.from({ length: n }, (_, i) => Math.max(1, i + r.int(1, 4) + r.int(-1, 1)))] as [number[]];
    }, solve),
    ...generate(1602, 20, (r) => {
      const n = r.int(1, 2000);
      const spread = r.int(1, 50);
      return [Array.from({ length: n }, (_, i) => (r.next() < 0.2 ? r.int(1, 1000000) : 100 + i + r.int(0, spread)))] as [number[]];
    }, solve),
    ...generate(1603, 3, (r, i) => {
      const n = 60000;
      const spread = [2, 40, 1000][i];
      return [Array.from({ length: n }, (_, k) => 1000 + k + r.int(0, spread))] as [number[]];
    }, solve),
  ],
  hints: [
    "Checking every pair is quadratic. Can you rewrite the condition so that one side depends only on ticket i and the other only on ticket j?",
    "tickets[j] - tickets[i] == j - i is the same as tickets[j] - j == tickets[i] - i.",
    "Give each ticket the key number minus place, and count pairs of equal keys with a map: each ticket pairs with every earlier ticket that has its key.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => i + 1 + ((i * 7) % 3))]`,
  tags: ["hash map", "counting pairs"],
};
