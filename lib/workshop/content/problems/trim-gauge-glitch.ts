import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: the longest rising front and back, then one index in each. */
function solve(levels: number[]): number {
  const n = levels.length;
  let left = 0;
  while (left + 1 < n && levels[left] <= levels[left + 1]) left++;
  if (left === n - 1) return 0;
  let right = n - 1;
  while (right > 0 && levels[right - 1] <= levels[right]) right--;
  let best = Math.min(n - left - 1, right);
  let i = 0;
  let j = right;
  while (i <= left && j < n) {
    if (levels[i] <= levels[j]) {
      best = Math.min(best, j - i - 1);
      i++;
    } else j++;
  }
  return best;
}

const ex = (levels: number[]) => ({ args: [levels], expected: solve(levels) });

const rising = (r: Rng, n: number, lo: number, hi: number) => r.ints(n, lo, hi).sort((a, b) => a - b);

/** A rising front, a jumble, then a rising back: the shape the problem is about. */
function shaped(r: Rng, front: number, middle: number, back: number, hi: number): [number[]] {
  const levels = [...rising(r, front, 0, hi), ...r.ints(middle, 0, hi), ...rising(r, back, 0, hi)];
  if (levels.length === 0) levels.push(r.int(0, hi));
  return [levels];
}

export const problem: Problem = {
  id: "trim-gauge-glitch",
  title: "Trim the Glitch From the River Gauge",
  pattern: "01-two-indices",
  difficulty: "Hard",
  summary: "Delete the shortest stretch of readings so that what is left never goes down.",
  statement: `During the spring melt a river only rises, so the hourly readings of its gauge, in \`levels\`, should never go down. A glitch has corrupted part of the log.

The engineer will delete **one** stretch of consecutive readings, possibly an empty one, so that the readings left, in their original order, never go down: each is at least as high as the one before it.

Return the length of the shortest stretch that does this. If the log already never goes down, return \`0\`.

**Constraints:** \`1 <= len(levels) <= 100,000\`, and each reading is a whole number from 0 to 1,000,000.`,
  params: ["levels"],
  entry: { python: "shortest_cut", javascript: "shortestCut" },
  starter: {
    python: `def shortest_cut(levels):
    # Return the length of the shortest stretch to delete so the rest never goes down.
    pass
`,
    javascript: `function shortestCut(levels) {
  // Return the length of the shortest stretch to delete so the rest never goes down.
}
`,
  },
  solution: {
    python: `def shortest_cut(levels):
    n = len(levels)
    left = 0
    while left + 1 < n and levels[left] <= levels[left + 1]:
        left += 1                      # levels[0..left] never goes down
    if left == n - 1:
        return 0
    right = n - 1
    while levels[right - 1] <= levels[right]:
        right -= 1                     # levels[right..] never goes down
    best = min(n - left - 1, right)    # keep only the front, or only the back
    i, j = 0, right
    while i <= left and j < n:
        if levels[i] <= levels[j]:
            best = min(best, j - i - 1)  # keep levels[..i] and levels[j..]
            i += 1
        else:
            j += 1                     # levels[j] is too low for this front, and for any longer one
    return best
`,
    javascript: `function shortestCut(levels) {
  const n = levels.length;
  let left = 0;
  while (left + 1 < n && levels[left] <= levels[left + 1]) left++;  // levels[0..left] never goes down
  if (left === n - 1) return 0;
  let right = n - 1;
  while (levels[right - 1] <= levels[right]) right--;               // levels[right..] never goes down
  let best = Math.min(n - left - 1, right);                         // keep only the front, or only the back
  let i = 0;
  let j = right;
  while (i <= left && j < n) {
    if (levels[i] <= levels[j]) {
      best = Math.min(best, j - i - 1);  // keep levels[..i] and levels[j..]
      i++;
    } else j++;                          // levels[j] is too low for this front, and for any longer one
  }
  return best;
}
`,
  },
  explanation: `Whatever you delete, what is left is a piece from the front of the log and a piece from the back. Each piece must already never go down, and the last reading kept at the front must be no higher than the first reading kept at the back.

So first find the longest front that never goes down, ending at \`left\`, and the longest back that never goes down, starting at \`right\`. If the front reaches the end, delete nothing. Otherwise two answers are always available: keep only the front, deleting \`n - left - 1\` readings, or keep only the back, deleting \`right\`.

To keep some of both, walk one index \`i\` along the front and one index \`j\` along the back, starting at \`right\`. If \`levels[i] <= levels[j]\`, keeping everything up to \`i\` and everything from \`j\` works and deletes \`j - i - 1\` readings: record it, then move \`i\` on to try keeping more of the front. If not, \`levels[j]\` is too low for \`levels[i]\`, and for every later front reading, which is at least as high, so move \`j\` on. For each \`i\` this finds the first back reading that is high enough, which is the best partner, and because the front only rises, that partner never moves backwards. It is the "one index per list" shape, with the two pieces of one log as the two lists.

Both indices only move forwards, so the whole job is $O(n)$ time and $O(1)$ space. Trying every stretch and checking what remains is $O(n^3)$, and even pairing every front end with every back start is $O(n^2)$: over a billion pairs for a log of 70,000 readings with long rising pieces at both ends.

The usual slip is to forget one of the two one-sided answers. With \`[1, 2, 3, 0]\` the best move deletes only the last reading, a case the two-index walk never records, because no back reading is high enough for any front reading.`,
  best: "O(n)",
  examples: [ex([3, 5, 8, 4, 6, 9, 10]), ex([1, 2, 2, 3]), ex([9, 7, 5, 3])],
  tests: [
    ex([5]),
    ex([2, 1]),
    ex([1, 1, 1]),
    ex([5, 4, 3, 2, 1]),
    ex([1, 2, 3, 0]),
    ex([4, 0, 1, 2]),
    ex([0, 1000000, 0, 1000000]),
    ex([3, 3, 2, 2]),
    ex([1, 2, 3, 10, 0, 7, 8, 9]),
    ex([10, 20, 30, 1, 2, 3]),
    ex([1, 2, 3, 3, 10, 1, 3, 3, 5]),
    ex([6, 6, 6, 1, 6, 6]),
    ...generate(1201, 22, (r) => shaped(r, r.int(0, 5), r.int(0, 4), r.int(0, 5), 9), solve),
    ...generate(1202, 18, (r) => shaped(r, r.int(0, 150), r.int(0, 100), r.int(0, 150), 1000), solve),
    // A long front and back whose good partners lie far apart.
    ...generate(1203, 1, (r) => [[...rising(r, 32000, 50000, 99999), ...r.ints(1000, 0, 99999), ...rising(r, 30000, 0, 49999), ...rising(r, 2000, 50000, 99999)]] as [number[]], solve),
    ...generate(1204, 1, (r) => [[...rising(r, 32000, 0, 49999), ...r.ints(1000, 0, 99999), ...rising(r, 2000, 0, 49999), ...rising(r, 30000, 50000, 99999)]] as [number[]], solve),
    ...generate(1205, 1, (r) => [[...Array.from({ length: 32000 }, (_, k) => 2 * k), ...r.ints(500, 0, 99999), ...Array.from({ length: 32000 }, (_, k) => 2 * k + 1)]] as [number[]], solve),
  ],
  hints: [
    "What is left after the deletion is a piece of the front and a piece of the back. What must be true of each piece, and of where they meet?",
    "Find the longest front that never goes down and the longest back that never goes down. Keeping only one of them is always possible; can you keep part of both?",
    "Walk one index along the front and one along the back. If the front reading is too high for the back reading, which index can safely move?",
  ],
  limitMs: 1000,
  growth: `(n) => {
  const half = Math.floor(n / 2);
  return [Array.from({ length: n }, (_, i) => (i < half ? 2 * i : 2 * (i - half) + 1))];
}`,
  tags: ["two pointers", "arrays"],
};
