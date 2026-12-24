import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a stack of candidate start days (each lower than every earlier day), then a sweep of end days from the right. */
function solve(levels: number[]): number {
  const starts: number[] = [];
  for (let i = 0; i < levels.length; i++) {
    if (starts.length === 0 || levels[i] < levels[starts[starts.length - 1]]) starts.push(i);
  }
  let best = 0;
  for (let j = levels.length - 1; j >= 0 && starts.length; j--) {
    while (starts.length && levels[starts[starts.length - 1]] <= levels[j]) {
      best = Math.max(best, j - (starts.pop() as number));
    }
  }
  return best;
}

const c = (levels: number[]) => ({ args: [levels], expected: solve(levels) });

export const problem: Problem = {
  id: "reservoir-level-spell",
  title: "The Longest Spell That Ends No Lower",
  pattern: "07-stacks",
  difficulty: "Medium",
  summary: "Find the longest spell of days that ends with the reservoir at least as full as it began.",
  statement: `A reservoir keeper writes down the water level, in millimetres, at noon every day: \`levels[i]\` is the level on day \`i\`.

After a long drought, the water board wants good news. Find the longest spell from one day to a **later** day that ended no lower than it began: two days \`i < j\` with \`levels[j] >= levels[i]\`. Return the largest \`j - i\`.

If the level on every day was lower than on every day before it (or there are fewer than two days), return \`0\`.

**Constraints:** \`0 <= len(levels) <= 100,000\`, and each level is a whole number from 0 to 100,000.`,
  params: ["levels"],
  entry: { python: "longest_spell", javascript: "longestSpell" },
  starter: {
    python: `def longest_spell(levels):
    # Return the largest j - i with i < j and levels[j] >= levels[i], or 0 if there is none.
    pass
`,
    javascript: `function longestSpell(levels) {
  // Return the largest j - i with i < j and levels[j] >= levels[i], or 0 if there is none.
}
`,
  },
  solution: {
    python: `def longest_spell(levels):
    starts = []                          # days lower than every earlier day; their levels fall
    for i, level in enumerate(levels):
        if not starts or level < levels[starts[-1]]:
            starts.append(i)
    best = 0
    for j in range(len(levels) - 1, -1, -1):
        while starts and levels[starts[-1]] <= levels[j]:
            best = max(best, j - starts.pop())   # no later end exists for this start
        if not starts:
            break
    return best
`,
    javascript: `function longestSpell(levels) {
  const starts = [];                     // days lower than every earlier day; their levels fall
  for (let i = 0; i < levels.length; i++) {
    if (starts.length === 0 || levels[i] < levels[starts[starts.length - 1]]) starts.push(i);
  }
  let best = 0;
  for (let j = levels.length - 1; j >= 0 && starts.length; j--) {
    while (starts.length && levels[starts[starts.length - 1]] <= levels[j]) {
      best = Math.max(best, j - starts.pop()); // no later end exists for this start
    }
  }
  return best;
}
`,
  },
  explanation: `Two observations make this linear.

**Only some days can start the best spell.** If an earlier day was no higher than day \`i\`, any end that works for \`i\` also works for that earlier day, and gives a longer spell. So the only days worth trying as starts are those lower than every day before them. Collect them in one pass; their levels strictly fall, so they sit on a stack with the lowest, and latest, on top.

**Ends are best found from the right.** Walk the end day \`j\` from the last day backwards. If the start on top of the stack is no higher than \`levels[j]\`, then \`j\` is the latest end that start will ever get, because every later day has already been tried. Record \`j - start\` and pop it. If the top start is higher than \`levels[j]\`, so is every start below it, since they are higher still, and the walk moves on.

Each candidate is pushed once and popped at most once, so the whole thing is $O(n)$. Checking every pair of days costs $O(n^2)$, about five billion comparisons for 100,000 days, and scanning from the right for each start is just as slow when the level keeps falling.

The trap is ties. "No lower" means \`>=\`, so a day that equals the start counts as an end, and a day only joins the stack of starts if it is *strictly* lower than the start on top: an equal later day can never beat the earlier one as a start.`,
  best: "O(n)",
  examples: [c([50, 46, 52, 41, 47, 44, 49, 40]), c([9, 7, 4, 2]), c([3, 3])],
  tests: [
    c([]),
    c([100000]),
    c([0, 0]),
    c([5, 4]),
    c([4, 5]),
    c([7, 7, 7, 7, 7]),
    c([1, 2, 3, 4, 5, 6]),
    c([6, 5, 4, 3, 2, 1]),
    c([3, 9, 1, 8, 2, 7, 0]),
    c([10, 1, 1, 1, 1, 10]),
    ...generate(721, 20, (r) => [r.ints(r.int(0, 12), 0, 20)] as [number[]], solve),
    ...generate(722, 16, (r, i) => {
      const n = r.int(2, 600);
      if (i % 2) return [r.ints(n, 0, 100000)] as [number[]];
      // a falling trend with noise, so long spells are rare
      return [Array.from({ length: n }, (_, k) => Math.max(0, 100000 - k * 150 + r.int(0, 400)))] as [number[]];
    }, solve),
    ...generate(723, 3, (r, i) => {
      const n = 70000;
      if (i === 2) return [r.ints(n, 0, 100000)] as [number[]];
      return [Array.from({ length: n }, (_, k) => Math.max(0, 100000 - Math.floor((k * 100000) / n) + r.int(0, 40)))] as [number[]];
    }, solve),
  ],
  hints: [
    "If some earlier day was no higher than day `i`, can day `i` be the start of the best spell?",
    "So only days lower than every earlier day are worth keeping as starts. Their levels strictly fall: keep them on a stack.",
    "Walk the end days from the right. While the start on top is no higher than this day, this is the longest spell that start will ever get: record it and pop.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => Math.max(0, 99950 - i + ((i * 37) % 50)))]`,
  tags: ["monotonic stack"],
};
