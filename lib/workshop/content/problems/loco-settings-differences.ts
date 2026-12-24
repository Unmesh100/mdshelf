import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: count, for each bit, the settings that have it on; every on-off pair at that bit differs once. */
function solve(settings: number[]): number {
  let total = 0;
  for (let bit = 0; bit < 30; bit++) {
    let on = 0;
    for (const s of settings) on += (s >> bit) & 1;
    total += on * (settings.length - on);
  }
  return total;
}

const make = (settings: number[]) => ({ args: [settings], expected: solve(settings) });

export const problem: Problem = {
  id: "loco-settings-differences",
  title: "How Different Are the Locomotives?",
  pattern: "15-bits-and-numbers",
  difficulty: "Medium",
  summary: "Add up, over every pair of numbers, how many bits they differ in.",
  statement: `A model railway club stores the settings of each locomotive as one whole number: bit \`i\` is 1 when function \`i\` (head lamps, whistle, smoke, and so on) is switched on. The settings 5 and 3 are \`101\` and \`011\` in binary, so those two locomotives disagree on functions 1 and 2.

The club's yearly report adds up, over **every pair** of locomotives, the number of functions on which the two disagree. Given the settings of all the club's locomotives in \`settings\`, return that total. With fewer than two locomotives it is \`0\`.

**Constraints:** \`0 <= len(settings) <= 100,000\`, and \`0 <= settings[i] < 2^30\`.`,
  params: ["settings"],
  entry: { python: "total_differences", javascript: "totalDifferences" },
  starter: {
    python: `def total_differences(settings):
    # Return the sum, over every pair of settings, of the number of bits in which they differ.
    pass
`,
    javascript: `function totalDifferences(settings) {
  // Return the sum, over every pair of settings, of the number of bits in which they differ.
}
`,
  },
  solution: {
    python: `def total_differences(settings):
    total = 0
    for bit in range(30):
        on = sum((s >> bit) & 1 for s in settings)   # locomotives with this function on
        total += on * (len(settings) - on)           # each on-off pair differs here once
    return total
`,
    javascript: `function totalDifferences(settings) {
  let total = 0;
  for (let bit = 0; bit < 30; bit++) {
    let on = 0;
    for (const s of settings) on += (s >> bit) & 1;  // locomotives with this function on
    total += on * (settings.length - on);           // each on-off pair differs here once
  }
  return total;
}
`,
  },
  explanation: `The direct way compares every pair: exclusive or keeps exactly the bits where two settings differ, and counting the 1 bits of \`a ^ b\` gives that pair's share. But there are $n(n-1)/2$ pairs, five billion for 100,000 locomotives.

Turn the sum around. Instead of asking, pair by pair, which bits differ, ask, bit by bit, which pairs differ there. At bit \`i\`, suppose \`on\` locomotives have the function on and the other \`n - on\` have it off. A pair differs at that bit exactly when one of them is on and the other off, and there are \`on × (n - on)\` such pairs. The bits are independent, so the total is the sum of that over the 30 bits.

$$\\sum_{i=0}^{29} on_i \\cdot (n - on_i)$$

That is $O(30 \\cdot n)$, one pass per bit, or $O(n \\log M)$ for values below $M$. In JavaScript \`(s >> bit) & 1\` is safe here because every setting is below $2^{30}$, inside the 32 bits the operators use; the total itself can reach about $7.5 \\times 10^{10}$, so keep it in an ordinary number rather than forcing it through a bit operator, which would cut it to 32 bits.

Brackets matter when bits meet comparisons. If you count the zeros instead, \`s >> bit & 1 === 0\` in JavaScript means \`(s >> bit) & (1 === 0)\`, which is always 0; write \`((s >> bit) & 1) === 0\`.`,
  best: "O(n log M)",
  examples: [make([5, 3, 6]), make([12, 12, 12]), make([0, 1023])],
  tests: [
    make([]),
    make([7]),
    make([0, 0]),
    make([0, 1]),
    make([1073741823, 0]),
    make([1073741823, 0, 1073741823, 0]),
    make([1, 2, 4, 8, 16, 32, 64, 128]),
    make([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]),
    make([536870912, 536870912, 536870911]),
    make(Array.from({ length: 100 }, () => 1073741823)),
    ...generate(1511, 24, (r, i) => [r.ints(r.int(2, i < 12 ? 8 : 300), 0, i % 3 === 0 ? 15 : 1073741823)] as [number[]], solve),
    ...generate(1512, 6, (r) => [r.ints(r.int(1000, 5000), 0, 1073741823)] as [number[]], solve),
    ...generate(1513, 3, (r, i) => [r.ints(50000, 0, [1048575, 1023, 1048575][i])] as [number[]], solve),
  ],
  hints: [
    "Comparing every pair is too slow for 100,000 numbers. Can you count the differences one bit position at a time?",
    "At one bit, a pair differs exactly when one number has the bit on and the other has it off.",
    "If `on` numbers have bit i set, bit i contributes on × (n − on) to the total. Add that up over the 30 bits.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => (i * 2654435761) % 1073741824)]`,
  tags: ["bits", "counting"],
};
