import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: best[v] is the most a ribbon of v cm can fetch; the last piece cut has some length i. */
function solve(prices: number[], length: number): number {
  const best = new Array<number>(length + 1).fill(0);
  for (let v = 1; v <= length; v++) {
    let top = 0;
    for (let i = 1; i <= Math.min(v, prices.length); i++) top = Math.max(top, prices[i - 1] + best[v - i]);
    best[v] = top;
  }
  return best[length];
}

type Args = [number[], number];
const make = (prices: number[], length: number) => ({ args: [prices, length], expected: solve(prices, length) });

export const problem: Problem = {
  id: "ribbon-shop-cuts",
  title: "Cutting Ribbon for the Shop",
  pattern: "13-dynamic-programming",
  difficulty: "Easy",
  summary: "Cut a roll end of ribbon into pieces that fetch the most money.",
  statement: `A haberdashery sells ribbon by the piece. A piece exactly \`i\` centimetres long sells for \`prices[i - 1]\` pence, for \`i\` from 1 to \`len(prices)\`. No piece may be longer than \`len(prices)\` centimetres.

The shop has a roll end \`length\` centimetres long. It is cut into whole-centimetre pieces, every centimetre ending up in some piece, and every piece is sold. Return the most money the pieces can fetch. A roll end of length 0 fetches 0.

**Constraints:** \`1 <= len(prices) <= 200\`, \`0 <= length <= 3,000\`, and \`0 <= prices[i] <= 10,000\`.`,
  params: ["prices", "length"],
  entry: { python: "best_ribbon_sale", javascript: "bestRibbonSale" },
  starter: {
    python: `def best_ribbon_sale(prices, length):
    # Return the most money a ribbon of \`length\` cm can fetch when cut into pieces.
    pass
`,
    javascript: `function bestRibbonSale(prices, length) {
  // Return the most money a ribbon of \`length\` cm can fetch when cut into pieces.
}
`,
  },
  solution: {
    python: `def best_ribbon_sale(prices, length):
    best = [0] * (length + 1)            # best[v]: the most a ribbon of v cm can fetch
    for v in range(1, length + 1):
        best[v] = max(prices[i - 1] + best[v - i] for i in range(1, min(v, len(prices)) + 1))
    return best[length]
`,
    javascript: `function bestRibbonSale(prices, length) {
  const best = new Array(length + 1).fill(0);   // best[v]: the most a ribbon of v cm can fetch
  for (let v = 1; v <= length; v++) {
    for (let i = 1; i <= Math.min(v, prices.length); i++) {
      best[v] = Math.max(best[v], prices[i - 1] + best[v - i]);  // the last piece is i cm
    }
  }
  return best[length];
}
`,
  },
  explanation: `Look at the last decision: the length \`i\` of the last piece cut. Whatever it is, the rest of the ribbon, \`v - i\` centimetres, must itself have been cut as profitably as possible, or the whole could earn more. So

$$best_v = \\max_{1 \\le i \\le \\min(v, P)} (price_i + best_{v - i})$$

with $best_0 = 0$, where $P$ is the longest piece on sale. Fill the table from short ribbons to long ones, so that every cell read is already final. A length can be cut any number of times, so there is no "each at most once" rule to protect: reading \`best[v - i]\`, which may already contain an \`i\`-centimetre piece, is exactly right.

There are $length + 1$ cells and each looks at up to $P$ last pieces: $O(length \\cdot P)$ time and $O(length)$ space. Trying every way to cut the ribbon instead means $2^{length - 1}$ cuttings, already over a billion for 31 centimetres.

The tempting shortcut is to keep cutting the piece with the best price per centimetre. With prices \`[1, 5, 8, 9]\` and 4 centimetres, the 3-centimetre piece has the best rate, 8/3, but cutting it leaves 1 centimetre worth 1, for 9 in all, while two 2-centimetre pieces fetch 10. Choices interact through what they leave behind, which is exactly when a table is needed.`,
  best: "O(length · P)",
  examples: [make([3, 8, 10, 13], 6), make([1, 5, 8, 9], 4), make([4], 3)],
  tests: [
    make([7], 0),
    make([0], 5),
    make([10000], 3000),
    make([1, 2, 3, 4, 5], 5),
    make([5, 1, 1, 1, 1], 5),
    make([0, 0, 0, 0, 100], 4),
    make([0, 0, 0, 0, 100], 9),
    make([2, 5, 7, 8], 1),
    make([2, 5, 7, 8], 7),
    make([1, 5, 8, 9, 10, 17, 17, 20], 8),
    make([3, 5, 8, 9, 10, 17, 17, 20], 23),
    ...generate(1301, 24, (r, i) => {
      const p = r.int(1, i < 12 ? 6 : 30);
      return [r.ints(p, 0, i % 3 === 0 ? 20 : 500), r.int(0, i < 12 ? 14 : 200)] as Args;
    }, solve),
    ...generate(1302, 6, (r) => {
      const p = r.int(20, 200);
      // Prices that grow a little faster than the length, with noise, so long pieces sometimes win.
      return [Array.from({ length: p }, (_, k) => Math.min(10000, (k + 1) * 20 + r.int(0, (k + 1) * 3))), r.int(500, 3000)] as Args;
    }, solve),
    ...generate(1303, 3, (r) => [r.ints(200, 0, 10000), 3000] as Args, solve),
  ],
  hints: [
    "Think about the last piece cut. If it is i cm long, what problem is left?",
    "Let best[v] be the most a ribbon of v cm can fetch. Then best[v] is the best, over every last piece i, of prices[i - 1] + best[v - i].",
    "Fill best from v = 0 upwards, so every cell you read is already final. Selling by best price per centimetre is a trap: try prices [1, 5, 8, 9] with 4 cm.",
  ],
  limitMs: 4000,
  growth: `(n) => [Array.from({ length: 60 }, (_, i) => (i + 1) * 10 + ((i * 7) % 11)), n]`,
  tags: ["unbounded knapsack"],
};
