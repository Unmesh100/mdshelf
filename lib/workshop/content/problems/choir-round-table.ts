import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a window as wide as the choir, slid once round the table. */
function solve(seats: string): number {
  const n = seats.length;
  let m = 0;
  for (const s of seats) if (s === "C") m++;
  if (m === 0 || m === n) return 0;
  let inside = 0;
  for (let i = 0; i < m; i++) if (seats[i] === "C") inside++;
  let best = inside;
  for (let start = 1; start < n; start++) {
    if (seats[start - 1] === "C") inside--;
    if (seats[(start + m - 1) % n] === "C") inside++;
    best = Math.max(best, inside);
  }
  return m - best;
}

const ex = (seats: string) => ({ args: [seats], expected: solve(seats) });

const table = (r: Rng, n: number, share: number) => Array.from({ length: n }, () => (r.next() < share ? "C" : ".")).join("");

export const problem: Problem = {
  id: "choir-round-table",
  title: "Seat the Choir Together",
  pattern: "02-sliding-windows",
  difficulty: "Medium",
  summary: "Find the fewest seat swaps that bring every choir member together at a round table.",
  statement: `At a wedding breakfast the guests sit around one big round table. \`seats\` describes it seat by seat: \`"C"\` for a member of the choir and \`"."\` for anyone else. Seat 0 is next to seat 1, and so on, and because the table is round the last seat is next to seat 0 again.

The choir wants to sit in one unbroken arc of neighbouring seats so that they can sing together. A **swap** exchanges the seats of any two guests, wherever they are at the table. Return the fewest swaps that bring every choir member into one unbroken arc. If there is no choir member, or nobody else, return \`0\`.

**Constraints:** \`1 <= len(seats) <= 200,000\`, and \`seats\` contains only \`"C"\` and \`"."\`.`,
  params: ["seats"],
  entry: { python: "fewest_swaps", javascript: "fewestSwaps" },
  starter: {
    python: `def fewest_swaps(seats):
    # Return the fewest swaps that seat every "C" in one unbroken arc of the round table.
    pass
`,
    javascript: `function fewestSwaps(seats) {
  // Return the fewest swaps that seat every "C" in one unbroken arc of the round table.
}
`,
  },
  solution: {
    python: `def fewest_swaps(seats):
    n = len(seats)
    m = seats.count("C")
    if m == 0 or m == n:
        return 0
    inside = seats[:m].count("C")        # choir members in the arc of seats 0 to m - 1
    best = inside
    for start in range(1, n):            # the arc that starts at seat \`start\`
        if seats[start - 1] == "C":
            inside -= 1                  # this seat leaves the arc
        if seats[(start + m - 1) % n] == "C":
            inside += 1                  # this seat joins it, wrapping round the table
        best = max(best, inside)
    return m - best
`,
    javascript: `function fewestSwaps(seats) {
  const n = seats.length;
  let m = 0;
  for (const s of seats) if (s === "C") m++;
  if (m === 0 || m === n) return 0;
  let inside = 0;
  for (let i = 0; i < m; i++) if (seats[i] === "C") inside++;  // the arc of seats 0 to m - 1
  let best = inside;
  for (let start = 1; start < n; start++) {                     // the arc that starts at seat \`start\`
    if (seats[start - 1] === "C") inside--;                     // this seat leaves the arc
    if (seats[(start + m - 1) % n] === "C") inside++;           // this seat joins it, wrapping round
    best = Math.max(best, inside);
  }
  return m - best;
}
`,
  },
  explanation: `Count the choir: say there are \`m\` members. However they end up, they fill some arc of exactly \`m\` neighbouring seats. So the question becomes: which arc of width \`m\` is cheapest to fill?

For a chosen arc, the cost is the number of non-choir guests sitting in it. Each of them can swap with a choir member sitting outside the arc, and there are exactly as many of those, so that many swaps are enough. And no fewer will do, because one swap moves at most one choir member into the arc. So the answer is \`m\` minus the most choir members already sitting in any arc of width \`m\`.

That is a fixed window of width \`m\`, slid all the way round the table: \`n\` arcs, one starting at each seat. Moving the arc one seat on, one seat leaves on the left and one joins on the right, so each move costs $O(1)$. The arcs near the end wrap past the last seat back to seat 0, which \`% n\` handles; you could also slide over the string written out twice. The whole job is $O(n)$ time and $O(1)$ extra space.

Counting the choir in each arc from scratch costs $O(n \\cdot m)$: for 150,000 seats and a choir of 75,000, about eleven billion steps.

The pitfall is forgetting that the table is round. In \`"C..C"\` the two singers already sit side by side, in seats 3 and 0, and the answer is 0, but a window that never wraps says 1.`,
  best: "O(n)",
  examples: [ex("C..CC.C.."), ex("C..C"), ex("CCC")],
  tests: [
    ex("."),
    ex("C"),
    ex("C."),
    ex("...."),
    ex(".C.C"),
    ex("C.C.C.C."),
    ex("CC..CC.."),
    ex("C....C....C"),
    ex("..CCC.."),
    ex("C.C.CC..C.CC"),
    ...generate(1401, 25, (r) => [table(r, r.int(1, 12), r.next())] as [string], solve),
    ...generate(1402, 15, (r) => [table(r, r.int(1, 2000), r.next())] as [string], solve),
    ...generate(1403, 3, (r, i) => [table(r, 150000 + 20000 * i, [0.5, 0.3, 0.7][i])] as [string], solve),
  ],
  hints: [
    "However the choir ends up, it fills an arc of exactly as many seats as there are choir members. What does it cost to fill one particular arc?",
    "One swap can bring at most one choir member into the arc, and every outsider in the arc can swap with a singer outside it. So the cost of an arc is the number of non-singers in it.",
    "Slide a window as wide as the choir all the way round the table, wrapping past the end, and keep the count of singers inside it.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7) % 10 < 4 ? "C" : ".")).join("")]`,
  tags: ["sliding window", "circular"],
};
