import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a running odd/even pattern of the kinds, and the first boundary where each pattern appeared. */
function solve(sweets: string): number {
  const firstSeen = new Map<number, number>([[0, 0]]);
  let mask = 0;
  let best = 0;
  for (let boundary = 1; boundary <= sweets.length; boundary++) {
    mask ^= 1 << (sweets.charCodeAt(boundary - 1) - 97);
    const start = firstSeen.get(mask);
    if (start === undefined) firstSeen.set(mask, boundary);
    else best = Math.max(best, boundary - start);
  }
  return best;
}

const ex = (sweets: string) => ({ args: [sweets], expected: solve(sweets) });

export const problem: Problem = {
  id: "twins-share-sweets",
  title: "Sweets the Twins Can Share",
  pattern: "04-running-totals",
  difficulty: "Hard",
  summary: "Find the longest run of sweets in which every kind appears an even number of times.",
  statement: `At a pick-and-mix counter, sweets drop onto a conveyor in a row. \`sweets\` lists them in order, one lowercase letter for each kind: \`"a"\` might be a cola bottle and \`"b"\` a jelly bean.

Twins may take one unbroken run of the conveyor, but only if they can share it exactly, each getting the same number of every kind. That works when every kind in the run appears an **even** number of times. Return the length of the longest run the twins could take, or \`0\` if there is none.

**Constraints:** \`0 <= len(sweets) <= 200,000\`, and \`sweets\` contains only the letters \`a\` to \`z\`.`,
  params: ["sweets"],
  entry: { python: "longest_shareable", javascript: "longestShareable" },
  starter: {
    python: `def longest_shareable(sweets):
    # Return the length of the longest run in which every letter appears an even number of times.
    pass
`,
    javascript: `function longestShareable(sweets) {
  // Return the length of the longest run in which every letter appears an even number of times.
}
`,
  },
  solution: {
    python: `def longest_shareable(sweets):
    first_seen = {0: 0}    # odd/even pattern -> the first boundary where it appeared
    mask = best = 0
    for boundary, sweet in enumerate(sweets, start=1):
        mask ^= 1 << (ord(sweet) - ord("a"))   # flip this kind between odd and even
        if mask in first_seen:
            best = max(best, boundary - first_seen[mask])
        else:
            first_seen[mask] = boundary
    return best
`,
    javascript: `function longestShareable(sweets) {
  const firstSeen = new Map([[0, 0]]);  // odd/even pattern -> the first boundary where it appeared
  let mask = 0;
  let best = 0;
  for (let boundary = 1; boundary <= sweets.length; boundary++) {
    mask ^= 1 << (sweets.charCodeAt(boundary - 1) - 97);  // flip this kind between odd and even
    const start = firstSeen.get(mask);
    if (start === undefined) firstSeen.set(mask, boundary);
    else best = Math.max(best, boundary - start);
  }
  return best;
}
`,
  },
  explanation: `Think of 26 running totals, one per kind: how many of that kind have passed up to each boundary. A run has an even number of some kind exactly when that kind's running totals at the run's two ends are both even or both odd. So only the odd or even part of each total matters, and all 26 fit in one number, a *mask*, with bit \`k\` set when kind \`k\` has appeared an odd number of times so far. Each sweep flips one bit, which is what \`^=\` (exclusive or) does.

A run is shareable exactly when the masks at its two ends are equal. That is the longest-run question of the chapter with an equal mask in place of an equal total: store the *first* boundary where each mask appeared, starting with mask 0 at boundary 0 for the empty start, and at each boundary measure back to the first time its mask was seen.

One pass with one map lookup per sweet: $O(n)$ time. The map holds at most $\\min(n + 1, 2^{26})$ masks. Checking every run with a fresh count is $O(n^2)$ even when the counts are carried along as the run grows: twenty billion runs for 200,000 sweets.

Keep the first boundary for each mask, never the latest, or you will find the shortest run instead of the longest. And remember the entry for the empty start, or a run that begins with the very first sweet is missed: in \`"abba"\` the whole row is shareable.`,
  best: "O(n)",
  examples: [ex("abbacb"), ex("abc"), ex("zz")],
  tests: [
    ex(""),
    ex("a"),
    ex("aa"),
    ex("ab"),
    ex("abba"),
    ex("abab"),
    ex("aabbcc"),
    ex("abcabc"),
    ex("xyzzyxq"),
    ex("qwertyuiopasdfghjklzxcvbnm"),
    ex("qwertyuiopasdfghjklzxcvbnmmnbvcxzlkjhgfdsapoiuytrewq"),
    ex("a".repeat(999)),
    ...generate(2001, 22, (r) => [r.word(r.int(0, 12), "abcd".slice(0, r.int(1, 4)))] as [string], solve),
    ...generate(2002, 18, (r) => [r.word(r.int(1, 3000), "abcdefghijklmnopqrstuvwxyz".slice(0, r.int(1, 26)))] as [string], solve),
    ...generate(2003, 3, (r, i) => [r.word(200000, ["ab", "abcdef", "abcdefghijklmnopqrstuvwxyz"][i])] as [string], solve),
  ],
  hints: [
    "For one kind, a run has an even number of it when the running counts at the run's two ends are both even or both odd. Only odd or even matters.",
    "Keep the odd/even state of all 26 kinds as the bits of one number. A run is shareable exactly when that number is the same at both ends of the run.",
    "Store the first boundary where each bit pattern appeared, starting with 0 at boundary 0, and measure back to it at every boundary.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => "abcde"[(i * 7) % 5 === 0 ? (i * 3) % 5 : (i * 7) % 5]).join("")]`,
  tags: ["running total", "bitmask", "hash map"],
};
