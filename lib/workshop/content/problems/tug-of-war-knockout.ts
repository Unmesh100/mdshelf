import { generate } from "../../rng";
import type { Problem } from "../../types";

/** A plain binary max-heap of numbers. */
class MaxHeap {
  items: number[] = [];
  get size() {
    return this.items.length;
  }
  push(x: number) {
    const a = this.items;
    let i = a.push(x) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p] >= a[i]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): number {
    const a = this.items;
    const top = a[0];
    const last = a.pop() as number;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        let big = i;
        const l = 2 * i + 1;
        const r = l + 1;
        if (l < a.length && a[l] > a[big]) big = l;
        if (r < a.length && a[r] > a[big]) big = r;
        if (big === i) break;
        [a[big], a[i]] = [a[i], a[big]];
        i = big;
      }
    }
    return top;
  }
}

/** Reference: a max-heap of the teams still in. */
function solve(strengths: number[]): number {
  const heap = new MaxHeap();
  for (const s of strengths) heap.push(s);
  while (heap.size > 1) {
    const first = heap.pop();
    const second = heap.pop();
    if (first > second) heap.push(first - second);
  }
  return heap.size ? heap.pop() : 0;
}

const c = (strengths: number[]) => ({ args: [strengths], expected: solve(strengths) });

export const problem: Problem = {
  id: "tug-of-war-knockout",
  title: "The Last Team on the Rope",
  pattern: "08-heaps",
  difficulty: "Easy",
  summary: "Repeatedly pit the two strongest tug-of-war teams against each other and report the strength of the last team left.",
  statement: `At a village show, teams enter a tug-of-war knockout. \`strengths[i]\` is the strength of team \`i\`.

While at least two teams are left, the two strongest teams pull against each other:

- If they are equally strong, both are exhausted and leave the contest.
- Otherwise the weaker team leaves, and the winner stays in with its strength reduced by the loser's strength.

Return the strength of the last team left, or \`0\` if no team is left. (With a single team, nobody pulls, and that team is the last one left.)

**Constraints:** \`0 <= len(strengths) <= 100,000\`, and each strength is a whole number from 1 to 1,000,000.`,
  params: ["strengths"],
  entry: { python: "last_team", javascript: "lastTeam" },
  starter: {
    python: `def last_team(strengths):
    # Return the strength of the last team left, or 0 if none is left.
    pass
`,
    javascript: `function lastTeam(strengths) {
  // Return the strength of the last team left, or 0 if none is left.
}
`,
  },
  solution: {
    python: `import heapq

def last_team(strengths):
    heap = [-s for s in strengths]       # heapq is a min-heap, so store negated strengths
    heapq.heapify(heap)
    while len(heap) > 1:
        first = -heapq.heappop(heap)     # the strongest team
        second = -heapq.heappop(heap)    # the next strongest
        if first > second:
            heapq.heappush(heap, -(first - second))
    return -heap[0] if heap else 0
`,
    javascript: `function lastTeam(strengths) {
  const heap = [];                       // a max-heap: every parent at least its children
  const push = (x) => {
    let i = heap.push(x) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p] >= heap[i]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      while (true) {
        let big = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < heap.length && heap[child] > heap[big]) big = child;
        }
        if (big === i) break;
        [heap[big], heap[i]] = [heap[i], heap[big]];
        i = big;
      }
    }
    return top;
  };
  for (const s of strengths) push(s);
  while (heap.length > 1) {
    const first = pop();                 // the strongest team
    const second = pop();                // the next strongest
    if (first > second) push(first - second);
  }
  return heap.length ? heap[0] : 0;
}
`,
  },
  explanation: `Every round needs the two strongest teams, and a winner comes back weaker, so its place in any order changes. That is the "greedy next" shape: the most urgent item, again and again, while items keep arriving. A max-heap does it.

Put every strength in the heap. Each round, pop the top two. If they differ, push the difference back; if they are equal, push nothing. Stop when fewer than two teams remain, and report the one left, or 0.

Each round removes at least one team, so there are fewer than $n$ rounds, and each costs $O(\\log n)$: $O(n \\log n)$ in all. Finding the two strongest by scanning the list every round costs $O(n)$ per round and $O(n^2)$ in total, and sorting the list every round is worse still.

Python's \`heapq\` only keeps the *smallest* item on top, so store negated strengths and negate again when you pop. JavaScript has no heap at all, so write the small one above: sift up after a push, sift down after a pop. A sorted array with \`splice\` looks easier but costs $O(n)$ per insertion, which brings back the quadratic time.`,
  best: "O(n log n)",
  examples: [c([6, 6, 2, 9]), c([7, 3, 9, 4, 1]), c([5])],
  tests: [
    c([]),
    c([1000000]),
    c([4, 4]),
    c([3, 10]),
    c([2, 2, 2]),
    c([1, 1, 1, 1, 1, 1]),
    c([1000000, 1, 1, 1]),
    c([8, 5, 3]),
    c([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]),
    ...generate(811, 20, (r) => [r.ints(r.int(0, 12), 1, r.pick([5, 30, 1000000]))] as [number[]], solve),
    ...generate(812, 16, (r) => [r.ints(r.int(10, 800), 1, r.pick([100, 1000000]))] as [number[]], solve),
    ...generate(813, 3, (r, i) => [r.ints(60000, 1, [100000, 1000, 100000][i])] as [number[]], solve),
  ],
  hints: [
    "Each round needs the two strongest teams, and one team may come back weaker. Which structure hands you the largest item again and again while items keep arriving?",
    "A max-heap. In Python, `heapq` keeps the smallest item on top, so store negated strengths.",
    "Pop two; if they differ, push back the difference. Stop when fewer than two teams are left.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7919) % 100000) + 1)]`,
  tags: ["heap", "simulation"],
};
