import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: count every flavour, then walk the counts in order of first appearance. */
function solve(orders: string[]): string {
  const counts = new Map<string, number>();
  for (const f of orders) counts.set(f, (counts.get(f) ?? 0) + 1);
  let best = "";
  let bestCount = 0;
  for (const [f, c] of counts) {
    if (c > bestCount) {
      best = f;
      bestCount = c;
    }
  }
  return best;
}

const ex = (orders: string[]) => ({ args: [orders], expected: solve(orders) });

const FLAVOURS = ["vanilla", "mint", "fudge", "lemon", "toffee", "raspberry", "pistachio", "mango", "coffee", "honeycomb"];

/** Draw orders from a small pool, so that ties are common. */
const fromPool = (r: Rng, n: number, pool: string[]) => Array.from({ length: n }, () => r.pick(pool));

export const problem: Problem = {
  id: "flavour-of-the-day",
  title: "The Flavour of the Day",
  pattern: "03-hash-lookups",
  difficulty: "Easy",
  summary: "Find the most ordered flavour, breaking ties by whichever was ordered first.",
  statement: `An ice-cream van writes down the flavour of every cone it sells, in order, in \`orders\`. At closing time the driver chalks the day's favourite on the board: the flavour ordered most often. If several flavours tie, the one whose **first** order came earliest in the day wins.

Return the favourite flavour, or an empty string \`""\` if nothing was sold.

**Constraints:** \`0 <= len(orders) <= 100,000\`, and each flavour is 1 to 12 lowercase letters.`,
  params: ["orders"],
  entry: { python: "flavour_of_the_day", javascript: "flavourOfTheDay" },
  starter: {
    python: `def flavour_of_the_day(orders):
    # Return the most ordered flavour; on a tie, the one first ordered earliest. "" if no orders.
    pass
`,
    javascript: `function flavourOfTheDay(orders) {
  // Return the most ordered flavour; on a tie, the one first ordered earliest. "" if no orders.
}
`,
  },
  solution: {
    python: `def flavour_of_the_day(orders):
    counts = {}
    for flavour in orders:
        counts[flavour] = counts.get(flavour, 0) + 1
    best, best_count = "", 0
    for flavour, count in counts.items():   # in the order each flavour was first ordered
        if count > best_count:              # strictly more, so an earlier flavour keeps a tie
            best, best_count = flavour, count
    return best
`,
    javascript: `function flavourOfTheDay(orders) {
  const counts = new Map();
  for (const flavour of orders) counts.set(flavour, (counts.get(flavour) ?? 0) + 1);
  let best = "";
  let bestCount = 0;
  for (const [flavour, count] of counts) {  // in the order each flavour was first ordered
    if (count > bestCount) {                // strictly more, so an earlier flavour keeps a tie
      best = flavour;
      bestCount = count;
    }
  }
  return best;
}
`,
  },
  explanation: `Count each flavour with a map in one pass. Then pick the largest count.

The tie rule comes free. Both Python's \`dict\` and JavaScript's \`Map\` remember the order in which keys were first added, so walking the counts visits flavours in the order of their first order. Replace the leader only when a count is *strictly* greater, and an earlier flavour keeps any tie. If you would rather not rely on that order, store each flavour's first position alongside its count and compare those on a tie.

Counting is $O(n)$ on average and the walk is $O(d)$ for $d$ different flavours, so $O(n)$ in all, with $O(d)$ extra space. Counting each flavour by scanning the whole list again, with \`orders.count(flavour)\` or a loop, costs $O(n \\cdot d)$, which for 70,000 orders of 25,000 flavours is getting on for two billion steps.

In JavaScript, use a \`Map\`, not a plain object. Every object already inherits a property called \`constructor\`, so \`counts["constructor"]\` starts out as a function rather than missing, and a van selling a flavour of that name would get its count badly wrong.`,
  best: "O(n)",
  examples: [ex(["mint", "vanilla", "fudge", "vanilla", "mint", "lemon"]), ex(["lemon"]), ex([])],
  tests: [
    ex(["a"]),
    ex(["a", "b", "c"]),
    ex(["toffee", "mint", "mint", "toffee"]),
    ex(["b", "a", "a", "b", "c", "c", "c"]),
    ex(["constructor", "constructor", "mint"]),
    ex(["mint", "constructor", "constructor"]),
    ex(["toffee", "constructor", "constructor", "toffee", "toffee"]),
    ex(["zz", "z", "z", "zz"]),
    ex(Array.from({ length: 1000 }, (_, i) => FLAVOURS[i % 10])),
    ...generate(1501, 25, (r) => [fromPool(r, r.int(1, 12), FLAVOURS.slice(0, r.int(1, 5)))] as [string[]], solve),
    ...generate(1502, 15, (r) => {
      const pool = Array.from({ length: r.int(2, 60) }, () => r.word(r.int(1, 12)));
      return [fromPool(r, r.int(1, 3000), pool)] as [string[]];
    }, solve),
    ...generate(1503, 2, (r) => {
      const pool = Array.from({ length: 25000 }, () => r.word(r.int(3, 5)));
      return [fromPool(r, 70000, pool)] as [string[]];
    }, solve),
  ],
  hints: [
    "How many times was each flavour ordered? One pass with a map answers that for every flavour at once.",
    "For the tie rule you need to know which flavour was first ordered earliest. Does your map already remember the order in which keys arrived?",
    "Walk the counts in insertion order and replace the leader only when a count is strictly greater.",
  ],
  limitMs: 2500,
  growth: `(n) => {
  const d = Math.max(1, Math.floor(n / 3));
  const name = (k) => String.fromCharCode(97 + (k % 26), 97 + (Math.floor(k / 26) % 26), 97 + (Math.floor(k / 676) % 26));
  return [Array.from({ length: n }, (_, i) => name((i * 7919) % d))];
}`,
  tags: ["hash map", "counting"],
};
