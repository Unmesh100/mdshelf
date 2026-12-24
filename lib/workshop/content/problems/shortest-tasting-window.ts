import { generate } from "../../rng";
import type { Rng } from "../../rng";
import type { Problem } from "../../types";

type Entry = [number, number, number]; // [minute, stall, position]

/** A binary min-heap of entries, ordered by minute and then stall. */
class EntryHeap {
  items: Entry[] = [];
  private less(a: Entry, b: Entry) {
    return a[0] !== b[0] ? a[0] < b[0] : a[1] < b[1];
  }
  push(x: Entry) {
    const a = this.items;
    let i = a.push(x) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i], a[p])) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): Entry {
    const a = this.items;
    const top = a[0];
    const last = a.pop() as Entry;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        let least = i;
        const l = 2 * i + 1;
        const r = l + 1;
        if (l < a.length && this.less(a[l], a[least])) least = l;
        if (r < a.length && this.less(a[r], a[least])) least = r;
        if (least === i) break;
        [a[least], a[i]] = [a[i], a[least]];
        i = least;
      }
    }
    return top;
  }
}

/** Reference: hold one batch per stall in a min-heap, keep the latest held minute, and always move the earliest. */
function solve(batches: number[][]): number[] {
  const heap = new EntryHeap();
  let high = -Infinity;
  batches.forEach((list, s) => {
    heap.push([list[0], s, 0]);
    high = Math.max(high, list[0]);
  });
  let best = [heap.items[0][0], high];
  for (;;) {
    const [low, s, pos] = heap.pop();
    if (high - low < best[1] - best[0]) best = [low, high];
    if (pos + 1 === batches[s].length) break;
    const next = batches[s][pos + 1];
    heap.push([next, s, pos + 1]);
    high = Math.max(high, next);
  }
  return best;
}

const c = (batches: number[][]) => ({ args: [batches], expected: solve(batches) });

/** `k` stalls with `per` batches each on average, minutes from 0 to `top`. */
function festival(r: Rng, k: number, per: number, top: number): number[][] {
  return Array.from({ length: k }, () => {
    const count = r.int(1, Math.max(1, 2 * per - 1));
    const set = new Set<number>();
    while (set.size < Math.min(count, top + 1)) set.add(r.int(0, top));
    return [...set].sort((a, b) => a - b);
  });
}

export const problem: Problem = {
  id: "shortest-tasting-window",
  title: "The Shortest Tasting Window",
  pattern: "08-heaps",
  difficulty: "Hard",
  summary: "Find the shortest span of minutes that catches a fresh batch from every stall at a food festival.",
  statement: `At a food festival, every stall brings out fresh batches at set minutes after the gates open. \`batches[s]\` lists the minutes for stall \`s\`, in increasing order, and every stall has at least one batch.

A visitor wants to taste a fresh batch from **every** stall. She needs a window of minutes from \`a\` to \`b\`, both included, that contains at least one batch minute of every stall.

Return the shortest such window as \`[a, b]\`, where shortest means the smallest \`b - a\`. If several windows are equally short, return the one that starts earliest.

**Constraints:** \`1 <= len(batches) <= 5,000\`, every stall's list is non-empty and strictly increasing, there are at most 100,000 batch minutes in all, and each minute is from 0 to 1,000,000,000.`,
  params: ["batches"],
  entry: { python: "tasting_window", javascript: "tastingWindow" },
  starter: {
    python: `def tasting_window(batches):
    # Return [a, b]: the shortest window holding a batch minute of every stall, earliest start on ties.
    pass
`,
    javascript: `function tastingWindow(batches) {
  // Return [a, b]: the shortest window holding a batch minute of every stall, earliest start on ties.
}
`,
  },
  solution: {
    python: `import heapq

def tasting_window(batches):
    held = [(stall[0], s, 0) for s, stall in enumerate(batches)]   # one batch per stall
    heapq.heapify(held)
    high = max(stall[0] for stall in batches)    # the latest held batch; it only grows
    best = [held[0][0], high]
    while True:
        low, s, pos = heapq.heappop(held)        # the earliest held batch
        if high - low < best[1] - best[0]:       # strictly shorter, so ties keep the earlier start
            best = [low, high]
        if pos + 1 == len(batches[s]):
            return best                          # this stall has nothing later: no window can start later
        nxt = batches[s][pos + 1]
        heapq.heappush(held, (nxt, s, pos + 1))
        high = max(high, nxt)
`,
    javascript: `function tastingWindow(batches) {
  const heap = [];                               // [minute, stall, position], earliest first
  const less = (a, b) => (a[0] !== b[0] ? a[0] < b[0] : a[1] < b[1]);
  const push = (x) => {
    let i = heap.push(x) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(heap[i], heap[p])) break;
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
        let least = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < heap.length && less(heap[child], heap[least])) least = child;
        }
        if (least === i) break;
        [heap[least], heap[i]] = [heap[i], heap[least]];
        i = least;
      }
    }
    return top;
  };
  let high = -Infinity;                          // the latest held batch; it only grows
  batches.forEach((stall, s) => {
    push([stall[0], s, 0]);
    high = Math.max(high, stall[0]);
  });
  let best = [heap[0][0], high];
  while (true) {
    const [low, s, pos] = pop();                 // the earliest held batch
    if (high - low < best[1] - best[0]) best = [low, high]; // strictly shorter keeps the earlier start
    if (pos + 1 === batches[s].length) return best;          // no window can start later
    const next = batches[s][pos + 1];
    push([next, s, pos + 1]);
    high = Math.max(high, next);
  }
}
`,
  },
  explanation: `Hold exactly one batch from each stall. The window those batches need runs from the earliest held minute to the latest. To make it shorter, which batch should change? Swapping any batch except the earliest for its stall's next one can only push the end later, never the start. So the only useful move is to replace the earliest held batch with the next batch from the same stall.

This is the merge front from Chapter 8: a min-heap holds one entry per stall, so its top is the earliest held batch. Pop it, record the window \`[top, latest]\` if it is shorter than the best so far, push that stall's next batch and update the latest held minute, which only ever grows, so a plain variable keeps it. When the popped stall has no next batch, stop: every later window would have to start after that stall's last batch, and so would miss it.

Why is nothing missed? Take the best window \`[a, b]\`. Until the earliest held batch reaches \`a\`, it is always before \`a\`, so it is the one that moves, and no stall's pointer can pass its first batch at or after \`a\`. So at some moment every stall holds its first batch at or after \`a\`, all of which lie inside \`[a, b]\`, and the window recorded then is no longer than \`b - a\`. Windows are examined in order of their start, so recording only *strictly* shorter ones returns the earliest of equally short windows.

With $N$ batch minutes and $k$ stalls, each minute is pushed and popped at most once in a heap of $k$ entries: $O(N \\log k)$. Trying every start and stretching until every stall is covered is $O(N^2)$ when there are many stalls; with thousands of stalls, the stretch alone is thousands of steps for each start.

The usual slip is to keep the latest held minute by scanning the heap. The heap only knows its smallest item; track the largest in its own variable.`,
  best: "O(N log k)",
  examples: [c([[3, 11, 19], [7, 14, 25], [1, 12, 30]]), c([[5], [5], [5]]), c([[1, 20], [10]])],
  tests: [
    c([[0]]),
    c([[1, 2, 3]]),
    c([[5], [1]]),
    c([[0, 1000000000], [1000000000]]),
    c([[1, 2], [1, 2]]),
    c([[1, 5, 9], [5], [2, 9]]),
    c([[0, 10, 20, 30], [5, 15, 25, 35], [9, 19, 29, 39]]),
    c([[1, 4, 7, 10], [2, 5, 8], [3, 6, 9], [10]]),
    ...generate(831, 20, (r) => [festival(r, r.int(1, 4), 3, 30)] as [number[][]], solve),
    ...generate(832, 16, (r, i) => [festival(r, r.int(2, 60), r.int(1, 25), i % 2 ? 1000 : 1000000000)] as [number[][]], solve),
    ...generate(833, 3, (r, i) => [festival(r, [2000, 300, 20][i], [30, 200, 3000][i], 99999)] as [number[][]], solve),
  ],
  hints: [
    "Hold one batch from each stall. The window has to stretch from the earliest held batch to the latest. Which held batch is worth swapping for its stall's next one?",
    "Only moving the earliest one can ever shrink the window. Keep the held batches in a min-heap, and the latest in a plain variable, since it only grows.",
    "Pop the earliest, record the window if it is strictly shorter, push that stall's next batch, and stop as soon as the popped stall has no batch left.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: Math.max(1, Math.floor(n / 20)) }, (_, s) => Array.from({ length: 20 }, (_, j) => j * 1000 + ((s * 7919) % 997)))]`,
  tags: ["heap", "k-way merge"],
};
