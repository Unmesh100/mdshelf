import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: sort both lists, then walk them with one index each. */
function solve(riders: number[], bikes: number[], slack: number): number {
  const rs = [...riders].sort((x, y) => x - y);
  const bs = [...bikes].sort((x, y) => x - y);
  let i = 0;
  let j = 0;
  let matched = 0;
  while (i < rs.length && j < bs.length) {
    if (bs[j] < rs[i] - slack) j++;
    else if (bs[j] > rs[i] + slack) i++;
    else {
      matched++;
      i++;
      j++;
    }
  }
  return matched;
}

const ex = (riders: number[], bikes: number[], slack: number) => ({ args: [riders, bikes, slack], expected: solve(riders, bikes, slack) });

export const problem: Problem = {
  id: "bike-hire-fit",
  title: "A Bike for Every Rider",
  pattern: "01-two-indices",
  difficulty: "Medium",
  summary: "Hand out bikes so that as many riders as possible get a frame close enough to their size.",
  statement: `A seaside shop hires out bikes for the day. The frame size of each bike, in millimetres, is in \`bikes\`, and the ideal frame size of each rider in the queue is in \`riders\`. A rider is happy on any bike whose frame is within \`slack\` millimetres of their ideal size, bigger or smaller.

Each bike goes to at most one rider, and each rider takes at most one bike. Return the largest number of riders who can ride at the same time. If either list is empty, return \`0\`.

**Constraints:** \`0 <= len(riders), len(bikes) <= 100,000\`, every size is a whole number from 300 to 700, and \`0 <= slack <= 400\`.`,
  params: ["riders", "bikes", "slack"],
  entry: { python: "most_riders", javascript: "mostRiders" },
  starter: {
    python: `def most_riders(riders, bikes, slack):
    # Return the largest number of riders who can each get a bike within \`slack\` of their size.
    pass
`,
    javascript: `function mostRiders(riders, bikes, slack) {
  // Return the largest number of riders who can each get a bike within \`slack\` of their size.
}
`,
  },
  solution: {
    python: `def most_riders(riders, bikes, slack):
    riders = sorted(riders)
    bikes = sorted(bikes)
    i = j = matched = 0
    while i < len(riders) and j < len(bikes):
        if bikes[j] < riders[i] - slack:
            j += 1        # too small for this rider, and for every rider after
        elif bikes[j] > riders[i] + slack:
            i += 1        # every bike left is too big for this rider
        else:
            matched += 1  # the smallest rider takes the smallest bike that fits
            i += 1
            j += 1
    return matched
`,
    javascript: `function mostRiders(riders, bikes, slack) {
  const rs = [...riders].sort((a, b) => a - b);
  const bs = [...bikes].sort((a, b) => a - b);
  let i = 0;
  let j = 0;
  let matched = 0;
  while (i < rs.length && j < bs.length) {
    if (bs[j] < rs[i] - slack) j++;        // too small for this rider, and for every rider after
    else if (bs[j] > rs[i] + slack) i++;   // every bike left is too big for this rider
    else {
      matched++;                           // the smallest rider takes the smallest bike that fits
      i++;
      j++;
    }
  }
  return matched;
}
`,
  },
  explanation: `Sort the riders and the bikes, and keep one index in each list, both starting at the smallest. Each step settles one rider or one bike for good.

- If the bike is more than \`slack\` below the rider, it is too small for this rider and for every rider after, since they are all at least as big. Drop the bike.
- If the bike is more than \`slack\` above the rider, every bike still in the list is at least as big, so nothing fits this rider. Drop the rider.
- Otherwise the bike fits. Pair them and move both indices.

Why is it safe to pair them? Suppose a best plan gives this bike to a bigger rider and gives this rider a bigger bike. Swap the two bikes. The bigger bike is at least as big as this one, which was big enough for the bigger rider; and it fitted this rider, so it is at most this rider's size plus \`slack\`, which is no more than the bigger rider's size plus \`slack\`. Both riders are still happy. If the best plan left this rider or this bike unused, moving the bike to this rider loses nothing. So some best plan always contains this pair.

Every step drops a rider or a bike, so after the sorts the walk is $O(r + b)$, and the whole job is $O(r \\log r + b \\log b)$. Trying every way of pairing riders with bikes grows exponentially, and even the plain fix of scanning all bikes for each rider costs $O(r \\cdot b)$, two and a half billion steps for 50,000 of each.

The tempting mistake is to give each rider the *closest* bike. With riders 500 and 512, bikes 492 and 503 and a slack of 10, rider 500's closest bike is 503, which leaves 492 for rider 512, twenty millimetres out. Taking the smallest bike that fits instead lets both ride.`,
  best: "O(n log n)",
  examples: [ex([480, 520, 610], [650, 540, 500, 560], 30), ex([500, 512], [503, 492], 10), ex([400, 400, 400], [395, 410], 5)],
  tests: [
    ex([], [500], 10),
    ex([500], [], 10),
    ex([], [], 0),
    ex([500], [500], 0),
    ex([500], [501], 0),
    ex([300, 700], [700, 300], 0),
    ex([500, 500, 500], [500, 500], 0),
    ex([300, 700], [500], 200),
    ex([300, 310, 320, 330], [700, 690, 680], 400),
    ex([450, 460, 470], [455, 465, 475, 445], 5),
    ex([500, 510, 520, 530], [495, 505, 515, 525], 5),
    ...generate(1101, 24, (r, i) => {
      const lo = 300 + r.int(0, 300);
      const span = r.int(5, 100);
      return [r.ints(r.int(0, i < 12 ? 6 : 12), lo, lo + span), r.ints(r.int(0, i < 12 ? 6 : 12), lo, lo + span), r.int(0, 20)] as [number[], number[], number];
    }, solve),
    ...generate(1102, 16, (r) => [r.ints(r.int(1, 400), 300, 700), r.ints(r.int(1, 400), 300, 700), r.int(0, 30)] as [number[], number[], number], solve),
    ...generate(1103, 3, (r, i) => [r.ints(40000 + 2000 * i, 300, 700), r.ints(45000 - 2000 * i, 300, 700), [0, 3, 12][i]] as [number[], number[], number], solve),
  ],
  hints: [
    "Sort both lists. Look at the smallest rider and the smallest bike. If the bike is too small for that rider, who else could it fit?",
    "If the smallest bike is too big for the smallest rider, can any bike fit that rider? And if it fits, is there any harm in pairing them straight away?",
    "Keep one index in each sorted list. At every step drop the bike, drop the rider, or pair them, so the walk is linear.",
  ],
  limitMs: 1500,
  growth: `(n) => [
  Array.from({ length: n }, (_, i) => 300 + ((i * 7919) % 401)),
  Array.from({ length: n }, (_, i) => 300 + ((i * 104729) % 401)),
  15,
]`,
  tags: ["sorting", "two pointers", "greedy"],
};
