import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** The first position in sorted xs whose value is at least x (or more than x, when strict). */
function firstFrom(xs: number[], x: number, strict: boolean): number {
  let lo = 0;
  let hi = xs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] < x || (strict && xs[mid] === x)) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Reference: every other talk clashes unless it is over before this one starts or starts after it ends. */
function solve(talks: number[][]): number[] {
  const n = talks.length;
  const starts = talks.map((t) => t[0]).sort((a, b) => a - b);
  const ends = talks.map((t) => t[1]).sort((a, b) => a - b);
  return talks.map(([s, e]) => n - 1 - firstFrom(ends, s, true) - (n - firstFrom(starts, e, false)));
}

const ex = (talks: number[][]) => ({ args: [talks], expected: solve(talks) });

function programme(r: Rng, n: number, horizon: number, longest: number): number[][] {
  return Array.from({ length: n }, () => {
    const s = r.int(0, horizon);
    return [s, s + r.int(1, longest)];
  });
}

export const problem: Problem = {
  id: "festival-talk-clashes",
  title: "How Many Talks Clash With Each",
  pattern: "05-intervals",
  difficulty: "Hard",
  summary: "For every talk in a festival programme, count the other talks that overlap it.",
  statement: `A festival programme lists its talks as \`[start, end]\` pairs, in minutes from the opening: a talk runs from \`start\` up to but not including \`end\`, and every talk lasts at least a minute. Two talks **clash** if some moment belongs to both, so a talk that ends at minute 120 does not clash with one that starts at minute 120.

For each talk, count how many *other* talks clash with it. Return the counts as a list in the same order as \`talks\`.

**Constraints:** \`0 <= len(talks) <= 100,000\`, and \`0 <= start < end <= 1,000,000\`.`,
  params: ["talks"],
  entry: { python: "clash_counts", javascript: "clashCounts" },
  starter: {
    python: `def clash_counts(talks):
    # Return a list: for each talk, how many other talks overlap it.
    pass
`,
    javascript: `function clashCounts(talks) {
  // Return a list: for each talk, how many other talks overlap it.
}
`,
  },
  solution: {
    python: `from bisect import bisect_left, bisect_right


def clash_counts(talks):
    n = len(talks)
    starts = sorted(start for start, _ in talks)
    ends = sorted(end for _, end in talks)
    counts = []
    for start, end in talks:
        over = bisect_right(ends, start)          # talks that end at or before this one starts
        later = n - bisect_left(starts, end)      # talks that start at or after this one ends
        counts.append(n - 1 - over - later)       # everyone else clashes
    return counts
`,
    javascript: `function clashCounts(talks) {
  const n = talks.length;
  const starts = talks.map((t) => t[0]).sort((a, b) => a - b);
  const ends = talks.map((t) => t[1]).sort((a, b) => a - b);
  // The first position in sorted xs whose value is at least x, or more than x when strict.
  const firstFrom = (xs, x, strict) => {
    let lo = 0;
    let hi = xs.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] < x || (strict && xs[mid] === x)) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  return talks.map(([start, end]) => {
    const over = firstFrom(ends, start, true);          // talks that end at or before this one starts
    const later = n - firstFrom(starts, end, false);    // talks that start at or after this one ends
    return n - 1 - over - later;                        // everyone else clashes
  });
}
`,
  },
  explanation: `Counting the clashes directly means testing every other talk. Count the talks that do *not* clash instead, because they come in two simple groups. By the overlap test, another talk misses this one exactly when it ends at or before this one starts, or starts at or after this one ends.

Those two groups never share a talk: one in both would end before this talk starts and start after it ends, which is impossible for a talk that lasts at least a minute. Neither group contains this talk itself, for the same reason. So

$$\\text{clashes} = (n - 1) - \\text{over before it starts} - \\text{starting after it ends}.$$

Each group is a count in a sorted list. Sort all the end times once: the talks over by \`start\` are those with an end at most \`start\`, found by binary search. Sort all the start times once: the talks starting at or after \`end\` are found the same way. Mind the edges: an end *equal* to this talk's start does not clash, so it belongs in the first count, and a start equal to this talk's end belongs in the second.

Two sorts and two binary searches per talk: $O(n \\log n)$ time and $O(n)$ space. Testing each talk against every other costs $O(n^2)$: about 1.3 billion tests for 36,000 talks. A sweep works too: when a talk starts, every talk already running clashes with it, and so does every talk that starts before it ends, which a running count of starts can measure. Counting the complement is shorter to get right.`,
  best: "O(n log n)",
  examples: [ex([[0, 60], [30, 90], [60, 120], [100, 110]]), ex([[10, 20]]), ex([])],
  tests: [
    ex([[0, 1], [1, 2]]),
    ex([[0, 2], [1, 3]]),
    ex([[0, 10], [0, 10], [0, 10]]),
    ex([[0, 100], [10, 20], [30, 40], [50, 60]]),
    ex([[5, 6], [0, 5], [6, 10]]),
    ex([[0, 1000000], [999999, 1000000], [0, 1]]),
    ex([[10, 20], [15, 25], [20, 30], [25, 35], [30, 40]]),
    ex([[3, 9], [1, 4], [8, 12], [4, 8], [0, 20]]),
    ex(Array.from({ length: 50 }, (_, i) => [i, i + 10])),
    ...generate(2301, 22, (r) => [programme(r, r.int(1, 10), 30, 12)] as [number[][]], solve),
    ...generate(2302, 16, (r) => [programme(r, r.int(1, 700), r.int(50, 20000), r.int(1, 300))] as [number[][]], solve),
    ...generate(2303, 2, (r, i) => [programme(r, 36000, 9600, [300, 40][i])] as [number[][]], solve),
  ],
  hints: [
    "Testing every pair is quadratic. Which other talks do NOT clash with a given talk? Describe them in terms of their start or end alone.",
    "A talk misses this one exactly when it ends at or before this one starts, or starts at or after this one ends, and no talk can do both.",
    "Sort the start times and the end times separately. For each talk, two binary searches count the two groups; the rest of the other talks clash.",
  ],
  limitMs: 2000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => {
  const s = (i * 7919) % (n * 10);
  return [s, s + 1 + (i % 50)];
})]`,
  tags: ["intervals", "sorting", "binary search"],
};
