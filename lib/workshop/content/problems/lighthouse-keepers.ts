import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: walk from east to west with a stack of lighthouses that keepers further west might still see. */
function solve(heights: number[]): number[] {
  const seen = new Array<number>(heights.length).fill(0);
  const stack: number[] = [];
  for (let i = heights.length - 1; i >= 0; i--) {
    const h = heights[i];
    let count = 0;
    while (stack.length && stack[stack.length - 1] < h) {
      stack.pop();
      count++;
    }
    if (stack.length) {
      count++;
      if (stack[stack.length - 1] === h) stack.pop();
    }
    stack.push(h);
    seen[i] = count;
  }
  return seen;
}

const c = (heights: number[]) => ({ args: [heights], expected: solve(heights) });

export const problem: Problem = {
  id: "lighthouse-keepers",
  title: "What Each Lighthouse Keeper Sees",
  pattern: "07-stacks",
  difficulty: "Hard",
  summary: "For every lighthouse in a row, count the lighthouses to the east that its keeper can see over the ones in between.",
  statement: `Lighthouses stand in a straight line along a coast, numbered from west to east. \`heights[i]\` is the height of lighthouse \`i\` in metres.

Each evening, every keeper climbs to the top of her lighthouse, looks east and counts the lights she can see. The keeper of lighthouse \`i\` can see lighthouse \`j\`, with \`j > i\`, when every lighthouse strictly between them is shorter than **both** lighthouse \`i\` and lighthouse \`j\`. Neighbours always see each other, since nothing stands between them. Heights can repeat, and a lighthouse exactly as tall as one of the pair blocks the view.

Return a list whose \`i\`-th entry is the number of lighthouses the keeper of lighthouse \`i\` can see to the east. For no lighthouses, return an empty list.

**Constraints:** \`0 <= len(heights) <= 100,000\`, and each height is a whole number from 1 to 100,000.`,
  params: ["heights"],
  entry: { python: "lights_seen", javascript: "lightsSeen" },
  starter: {
    python: `def lights_seen(heights):
    # Return a list: for each lighthouse, how many lighthouses to the east its keeper can see.
    pass
`,
    javascript: `function lightsSeen(heights) {
  // Return an array: for each lighthouse, how many lighthouses to the east its keeper can see.
}
`,
  },
  solution: {
    python: `def lights_seen(heights):
    seen = [0] * len(heights)
    stack = []                       # heights still visible from further west; nearest on top, rising below
    for i in range(len(heights) - 1, -1, -1):
        h = heights[i]
        count = 0
        while stack and stack[-1] < h:
            stack.pop()              # visible from here, and hidden behind i from everyone further west
            count += 1
        if stack:
            count += 1               # the first one at least as tall is visible too
            if stack[-1] == h:
                stack.pop()          # an equal one is hidden behind i from now on
        stack.append(h)
        seen[i] = count
    return seen
`,
    javascript: `function lightsSeen(heights) {
  const seen = new Array(heights.length).fill(0);
  const stack = [];                  // heights still visible from further west; nearest on top, rising below
  for (let i = heights.length - 1; i >= 0; i--) {
    const h = heights[i];
    let count = 0;
    while (stack.length && stack[stack.length - 1] < h) {
      stack.pop();                   // visible from here, and hidden behind i from everyone further west
      count++;
    }
    if (stack.length) {
      count++;                       // the first one at least as tall is visible too
      if (stack[stack.length - 1] === h) stack.pop(); // an equal one is hidden behind i from now on
    }
    stack.push(h);
    seen[i] = count;
  }
  return seen;
}
`,
  },
  explanation: `Walk from east to west, and keep on a stack the lighthouses that some keeper *further west* could still see, nearest on top. Once a lighthouse has a lighthouse at least as tall standing west of it, every keeper beyond that one has it in the way, so it can be forgotten. That keeps the stack's heights strictly rising from top to bottom.

When lighthouse \`i\`, of height \`h\`, arrives:

- Every stacked lighthouse shorter than \`h\` is visible from \`i\`: anything between them was shorter still, or it would not be on the stack. Count it and pop it, because \`i\` now hides it from everyone further west.
- The first stacked lighthouse that is at least as tall as \`h\` is visible too, for the same reason. Count it. It stays, since a taller keeper further west may see over \`i\` to it, unless it is exactly as tall as \`h\`: then \`i\` blocks it for good, so pop it as well.
- Everything below it is hidden from \`i\` by it.

Then push \`i\`. Each lighthouse is pushed once and popped at most once, so the whole walk is $O(n)$. Checking every pair, with a running maximum of what stands between, is $O(n^2)$: five billion steps for 100,000 lighthouses, and a coast where the lighthouses keep getting shorter gives no chance to stop a scan early.

Equal heights are the trap. Leaving an equal lighthouse on the stack lets a taller keeper further west count it, although \`i\` stands in front of it and is not shorter than it.`,
  best: "O(n)",
  examples: [c([5, 2, 3, 2, 6, 4]), c([4, 4, 4]), c([1, 2, 3])],
  tests: [
    c([]),
    c([7]),
    c([2, 2]),
    c([1, 2, 3, 4]),
    c([4, 3, 2, 1]),
    c([3, 1, 3, 5]),
    c([5, 1, 2, 3, 4, 6]),
    c([2, 5, 2, 5, 2]),
    c([100000, 1, 100000, 1, 100000]),
    c([6, 2, 4, 2, 6, 2, 4, 2, 6]),
    ...generate(731, 20, (r) => [r.ints(r.int(0, 12), 1, r.pick([3, 6, 20]))] as [number[]], solve),
    ...generate(732, 16, (r) => [r.ints(r.int(2, 600), 1, r.pick([10, 100000]))] as [number[]], solve),
    c(Array.from({ length: 50000 }, (_, i) => 100000 - 2 * i)),
    ...generate(733, 2, (r, i) => {
      const n = 50000;
      if (i === 1) return [r.ints(n, 1, 100000)] as [number[]];
      // a falling row of tall lighthouses with short ones scattered between them
      return [Array.from({ length: n }, (_, k) => (k % 3 === 0 ? 100000 - k : r.int(1, 40000)))] as [number[]];
    }, solve),
  ],
  hints: [
    "Work from east to west. Which lighthouses east of the current one could still be seen by some keeper further west?",
    "A lighthouse with one at least as tall standing west of it is hidden from every keeper beyond that one. The ones still worth remembering form a stack whose heights rise as you go further east.",
    "For a new lighthouse, pop and count every stacked one shorter than it, then count the next one too if there is one. Pop that one as well if it is exactly as tall, then push the new lighthouse.",
  ],
  limitMs: 2000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => (i % 3 === 0 ? Math.max(1, 100000 - i) : ((i * 7919) % 40000) + 1))]`,
  tags: ["monotonic stack"],
};
