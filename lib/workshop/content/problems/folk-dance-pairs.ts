import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a table over the first i dancers of one line and the first j of the other, with at least one pair. */
function solve(east: number[], west: number[]): number {
  const m = west.length;
  let above = new Array<number>(m + 1).fill(-Infinity);
  for (const e of east) {
    const row = [-Infinity];
    for (let j = 1; j <= m; j++) {
      const pair = e * west[j - 1] + Math.max(0, above[j - 1]);
      row.push(Math.max(pair, above[j], row[j - 1]));
    }
    above = row;
  }
  return above[m];
}

type Args = [number[], number[]];
const make = (east: number[], west: number[]) => ({ args: [east, west], expected: solve(east, west) });

export const problem: Problem = {
  id: "folk-dance-pairs",
  title: "Partners for the Folk Dance",
  pattern: "13-dynamic-programming",
  difficulty: "Hard",
  summary: "Pair dancers from two lines, keeping both orders, to make the sum of their products as large as possible.",
  statement: `At a folk festival, two lines of dancers face each other. Each dancer has a **style** score, a whole number that may be negative: \`east[i]\` for the dancers in the east line, in order, and \`west[j]\` for the west line.

The caller picks some dancers from the east line and the **same number** from the west line, keeping each line's order, and pairs the first picked from one line with the first picked from the other, the second with the second, and so on. A pair's harmony is the product of their two scores, and the dance's harmony is the sum over all pairs.

At least one pair must dance. Return the largest harmony the caller can achieve.

**Constraints:** \`1 <= len(east), len(west) <= 700\`, and every score is from -100 to 100.`,
  params: ["east", "west"],
  entry: { python: "best_harmony", javascript: "bestHarmony" },
  starter: {
    python: `def best_harmony(east, west):
    # Return the largest sum of products over equal-length, order-keeping picks (at least one pair).
    pass
`,
    javascript: `function bestHarmony(east, west) {
  // Return the largest sum of products over equal-length, order-keeping picks (at least one pair).
}
`,
  },
  solution: {
    python: `def best_harmony(east, west):
    m = len(west)
    NONE = float("-inf")                  # no pair has danced yet: not allowed as an answer
    above = [NONE] * (m + 1)              # the row for the east dancers seen so far
    for e in east:
        row = [NONE]
        for j in range(1, m + 1):
            pair = e * west[j - 1] + max(0, above[j - 1])  # pair these two, after the best earlier pairs or none
            row.append(max(pair, above[j], row[j - 1]))    # or leave one of them out
        above = row
    return above[m]
`,
    javascript: `function bestHarmony(east, west) {
  const m = west.length;
  let above = new Array(m + 1).fill(-Infinity);     // no pair yet: not allowed as an answer
  for (const e of east) {
    const row = [-Infinity];
    for (let j = 1; j <= m; j++) {
      const pair = e * west[j - 1] + Math.max(0, above[j - 1]); // pair these two, after the best earlier pairs or none
      row.push(Math.max(pair, above[j], row[j - 1]));          // or leave one of them out
    }
    above = row;
  }
  return above[m];
}
`,
  },
  explanation: `Two sequences side by side call for a table over their beginnings, as in matching recipe steps. Let $h_{i,j}$ be the best harmony using only the first $i$ east dancers and the first $j$ west dancers, **with at least one pair**. Look at the last dancer of each:

- pair them: $east_i \\cdot west_j$ plus the best from the shorter beginnings, $h_{i-1,j-1}$, or plus nothing at all, if that is better;
- or leave the last east dancer out: $h_{i-1,j}$;
- or leave the last west dancer out: $h_{i,j-1}$.

$$h_{i,j} = \\max\\left(east_i \\cdot west_j + \\max(0,\\, h_{i-1,j-1}),\\; h_{i-1,j},\\; h_{i,j-1}\\right)$$

The base cases are the whole difficulty. If an empty line gave 0, as it would for counting matched steps, the answer for \`east = [-4, -2]\` and \`west = [3, 6]\` would come out as 0, which picks nobody. At least one pair must dance, so an empty beginning means "impossible": minus infinity. The \`max(0, …)\` then says that a new pair may start the dance afresh rather than extend earlier pairs that only lower the total.

Each cell reads three neighbours, so the work is $O(mn)$ for lines of $m$ and $n$ dancers, and keeping one row at a time makes the memory $O(n)$. Trying every pair of equally long picks costs about $\\binom{m+n}{m}$ combinations, which is astronomical long before the lines reach 700.`,
  best: "O(m · n)",
  examples: [make([3, -1, 4], [-2, 5, 2]), make([-4, -2], [3, 6]), make([1, -3, 2], [-5])],
  tests: [
    make([0], [0]),
    make([7], [-9]),
    make([-100], [-100]),
    make([100, 100], [-100]),
    make([5, -5], [-5, 5]),
    make([-5, 5], [-5, 5]),
    make([-1, -1, -1], [1, 1, 1]),
    make([2, 2, 2], [3, 3, 3, 3]),
    make([0, 0, 0], [-1, -2]),
    make([-3, 4, -2], [5, -6]),
    make(Array.from({ length: 700 }, () => -100), Array.from({ length: 700 }, () => 100)),
    make(Array.from({ length: 700 }, (_, i) => (i % 2 === 0 ? 100 : -100)), Array.from({ length: 700 }, (_, i) => (i % 2 === 0 ? -100 : 100))),
    ...generate(1321, 26, (r, i) => {
      const hi = i % 4 === 0 ? 10 : 100;
      const lo = i % 4 === 1 ? 1 : -hi;
      return [r.ints(r.int(1, i < 13 ? 6 : 40), lo, hi), r.ints(r.int(1, i < 13 ? 6 : 40), i % 4 === 1 ? -hi : lo, i % 4 === 1 ? -1 : hi)] as Args;
    }, solve),
    ...generate(1322, 4, (r) => [r.ints(r.int(100, 400), -100, 100), r.ints(r.int(100, 400), -100, 100)] as Args, solve),
    ...generate(1323, 2, (r) => [r.ints(700, -100, 100), r.ints(700, -100, 100)] as Args, solve),
  ],
  hints: [
    "This compares two sequences in order, so try a table over the first i dancers of one line and the first j of the other.",
    "For the last dancer of each line, either they pair with each other, or one of them is left out.",
    "Starting the table at 0 lets the empty choice win when every product is negative. Use minus infinity for 'no pair yet', and let a new pair start fresh with max(0, the best before).",
  ],
  limitMs: 5000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 37) % 201) - 100), Array.from({ length: n }, (_, i) => ((i * 53) % 201) - 100)]`,
  tags: ["two sequences"],
};
