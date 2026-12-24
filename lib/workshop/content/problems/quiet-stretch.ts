import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a window that grows on the right and shrinks on the left. */
function solve(levels: number[], limit: number, allowed: number): number {
  let left = 0;
  let loud = 0;
  let best = 0;
  for (let right = 0; right < levels.length; right++) {
    if (levels[right] > limit) loud++;
    while (loud > allowed) {
      if (levels[left] > limit) loud--;
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}

export const problem: Problem = {
  id: "quiet-stretch",
  title: "The Longest Quiet Stretch",
  pattern: "02-sliding-windows",
  difficulty: "Medium",
  summary: "Find the longest run of noise readings with at most a few loud minutes in it.",
  statement: `A library measures the noise level in its reading room once a minute. The readings are in \`levels\`.

A minute is **loud** when its reading is greater than \`limit\`. Librarians will forgive up to \`allowed\` loud minutes in a study session.

Return the length of the longest run of **consecutive** minutes that contains at most \`allowed\` loud minutes. If the list is empty, return \`0\`.

**Constraints:** \`0 <= len(levels) <= 200,000\`, \`0 <= allowed <= len(levels)\`, and readings and \`limit\` are whole numbers from 0 to 150.`,
  params: ["levels", "limit", "allowed"],
  entry: { python: "longest_quiet", javascript: "longestQuiet" },
  starter: {
    python: `def longest_quiet(levels, limit, allowed):
    # Return the length of the longest run with at most \`allowed\` readings above \`limit\`.
    pass
`,
    javascript: `function longestQuiet(levels, limit, allowed) {
  // Return the length of the longest run with at most \`allowed\` readings above \`limit\`.
}
`,
  },
  solution: {
    python: `def longest_quiet(levels, limit, allowed):
    left = loud = best = 0
    for right, level in enumerate(levels):
        if level > limit:
            loud += 1
        while loud > allowed:          # too many: shrink from the left until it fits again
            if levels[left] > limit:
                loud -= 1
            left += 1
        best = max(best, right - left + 1)
    return best
`,
    javascript: `function longestQuiet(levels, limit, allowed) {
  let left = 0;
  let loud = 0;
  let best = 0;
  for (let right = 0; right < levels.length; right++) {
    if (levels[right] > limit) loud++;
    while (loud > allowed) {          // too many: shrink from the left until it fits again
      if (levels[left] > limit) loud--;
      left++;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}
`,
  },
  explanation: `Keep a window of minutes from \`left\` to \`right\`, and count the loud minutes inside it.

Move \`right\` forward one minute at a time. When the window holds too many loud minutes, move \`left\` forward until it holds \`allowed\` again. After each step the window is the longest valid run that *ends* at \`right\`, so the best of those is the answer.

Each minute enters the window once and leaves it at most once, so the work is $O(n)$ even though there is a loop inside a loop. Checking every run separately would take $O(n^2)$: twenty billion steps for 200,000 readings.

The condition is "at most", which is what makes shrinking safe: a run that is valid stays valid when you cut minutes off its left end.`,
  best: "O(n)",
  examples: [
    { args: [[40, 72, 38, 41, 80, 35, 39], 60, 1], expected: 5 },
    { args: [[70, 70, 70], 60, 0], expected: 0 },
    { args: [[10, 20, 30], 60, 0], expected: 3 },
  ],
  tests: [
    { args: [[], 50, 0], expected: 0 },
    { args: [[90], 50, 1], expected: 1 },
    { args: [[90, 90, 90, 10], 50, 3], expected: 4 },
    ...generate(201, 40, (r, i) => {
      const n = r.int(0, i < 20 ? 15 : 500);
      return [r.ints(n, 20, 100), r.int(30, 90), r.int(0, Math.max(0, Math.floor(n / 4)))] as [number[], number, number];
    }, solve),
    ...generate(202, 3, (r) => [r.ints(150000, 0, 150), r.int(40, 110), r.int(0, 300)] as [number[], number, number], solve),
  ],
  hints: [
    "For each minute, what is the longest valid run that ends exactly there?",
    "If a run has too many loud minutes, does cutting minutes off its left end ever make it worse?",
    "Keep a count of loud minutes inside a window. Grow on the right; shrink on the left while the count is too high.",
  ],
  limitMs: 4000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => (i * 37) % 120), 60, Math.floor(n / 10)]`,
  tags: ["sliding window"],
};

