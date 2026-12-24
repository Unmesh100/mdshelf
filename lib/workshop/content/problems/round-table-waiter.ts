import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: the waiter visits the multiples of gcd(seats, step), so seats / gcd of them. */
function solve(seats: number, step: number): number {
  let x = seats;
  let y = step;
  while (y !== 0) [x, y] = [y, x % y];
  return seats / x;
}

type Args = [number, number];
const make = (seats: number, step: number) => ({ args: [seats, step], expected: solve(seats, step) });

export const problem: Problem = {
  id: "round-table-waiter",
  title: "The Waiter at the Round Table",
  pattern: "15-bits-and-numbers",
  difficulty: "Easy",
  summary: "Count the seats a waiter serves when he keeps stepping the same distance round a circular table.",
  statement: `A banquet table is round, with \`seats\` seats numbered \`0\` to \`seats - 1\` clockwise. A waiter serves seat \`0\` first. Then, again and again, he moves \`step\` seats clockwise and serves whoever sits there, until he arrives at a seat he has already served, and stops.

Return how many different seats he serves.

**Constraints:** \`1 <= seats <= 10^12\` and \`0 <= step <= 10^12\`. Both fit exactly in a JavaScript number, but the waiter would take far too long to walk round.`,
  params: ["seats", "step"],
  entry: { python: "seats_served", javascript: "seatsServed" },
  starter: {
    python: `def seats_served(seats, step):
    # Return how many different seats the waiter serves.
    pass
`,
    javascript: `function seatsServed(seats, step) {
  // Return how many different seats the waiter serves.
}
`,
  },
  solution: {
    python: `def seats_served(seats, step):
    x, y = seats, step
    while y:                    # Euclid: gcd(x, y) = gcd(y, x % y)
        x, y = y, x % y
    return seats // x           # he serves the multiples of the gcd, and there are seats / gcd of them
`,
    javascript: `function seatsServed(seats, step) {
  let x = seats;
  let y = step;
  while (y !== 0) [x, y] = [y, x % y];  // Euclid: gcd(x, y) = gcd(y, x % y)
  return seats / x;                     // he serves the multiples of the gcd, and there are seats / gcd of them
}
`,
  },
  explanation: `After $k$ moves the waiter is at seat $k \\cdot step \\bmod seats$. Which seats can that be?

Let $g = \\gcd(seats, step)$, the largest number that divides both. Every seat he reaches is a multiple of $g$, because $k \\cdot step$ and $seats$ both are. And he reaches *every* multiple of $g$: a classic fact about the greatest common divisor is that some multiple of \`step\`, taken modulo \`seats\`, equals exactly $g$, and walking that many moves again and again visits $g, 2g, 3g, \\ldots$. So he serves exactly the $seats / g$ seats numbered $0, g, 2g, \\ldots$, and returns to seat 0 after that many moves.

Euclid's method finds $g$ by replacing the larger number with a remainder until it reaches zero: $\\gcd(a, b) = \\gcd(b, a \\bmod b)$. The numbers at least halve every two steps, so it takes $O(\\log \\min(seats, step))$ steps, fewer than 60 for numbers up to $10^{12}$, the worst case being two neighbouring Fibonacci numbers. Walking round the table seat by seat takes up to $10^{12}$ steps instead.

The edge cases fall out of the formula: a step of 0 gives $g = seats$ and one seat served, and a step of a whole lap or more behaves like \`step % seats\`. In JavaScript, \`%\` and division are exact for whole numbers this size; the bit operators are not, since they cut numbers to 32 bits, so do not reach for them here.`,
  best: "O(log n)",
  examples: [make(12, 8), make(7, 3), make(10, 0)],
  tests: [
    make(1, 0),
    make(1, 1),
    make(1, 1000000000000),
    make(2, 1),
    make(2, 2),
    make(6, 6),
    make(6, 12),
    make(6, 4),
    make(6, 9),
    make(100, 35),
    make(1000000000000, 1),
    make(1000000000000, 0),
    make(1000000000000, 999999999999),
    make(1000000000000, 1000000000000),
    make(999999999989, 2),
    make(999999999989, 999999999988),
    make(549755813888, 4294967296),
    make(832040, 514229),
    make(956722026041, 591286729879),
    make(720720, 1081080),
    ...generate(1501, 16, (r, i) => [r.int(1, i < 8 ? 30 : 5000), r.int(0, i < 8 ? 60 : 10000)] as Args, solve),
    ...generate(1502, 12, (r) => {
      const g = r.int(1, 1000000);
      return [g * r.int(1, 1000000), g * r.int(0, 1000000)] as Args;
    }, solve),
    ...generate(1503, 6, (r) => [r.int(1, 1000000000000), r.int(0, 1000000000000)] as Args, solve),
  ],
  hints: [
    "Try a few small tables by hand: 12 seats with steps of 8, 9 and 5. Which seats get served?",
    "Every seat he reaches is a multiple of some number that divides both `seats` and `step`. Which number, and does he reach all its multiples?",
    "He serves seats / gcd(seats, step) seats. Euclid's method finds the gcd in a handful of steps.",
  ],
  limitMs: 2000,
  tags: ["gcd"],
};
