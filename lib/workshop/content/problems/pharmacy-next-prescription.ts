import { generate } from "../../rng";
import type { Problem } from "../../types";

/** A binary min-heap of [minutes, index] pairs, ordered by minutes and then index. */
class PairHeap {
  items: [number, number][] = [];
  get size() {
    return this.items.length;
  }
  private less(a: [number, number], b: [number, number]) {
    return a[0] !== b[0] ? a[0] < b[0] : a[1] < b[1];
  }
  push(x: [number, number]) {
    const a = this.items;
    let i = a.push(x) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i], a[p])) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.items;
    const top = a[0];
    const last = a.pop() as [number, number];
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

/** Reference: arrivals sorted by minute, waiting prescriptions in a heap keyed by (minutes, index). */
function solve(orders: number[][]): number[] {
  const n = orders.length;
  const byArrival = Array.from({ length: n }, (_, i) => i).sort((a, b) => orders[a][0] - orders[b][0] || a - b);
  const waiting = new PairHeap();
  const done: number[] = [];
  let clock = 0;
  let next = 0;
  while (done.length < n) {
    if (waiting.size === 0 && clock < orders[byArrival[next]][0]) clock = orders[byArrival[next]][0];
    while (next < n && orders[byArrival[next]][0] <= clock) {
      const i = byArrival[next++];
      waiting.push([orders[i][1], i]);
    }
    const [minutes, i] = waiting.pop();
    done.push(i);
    clock += minutes;
  }
  return done;
}

const c = (orders: number[][]) => ({ args: [orders], expected: solve(orders) });

export const problem: Problem = {
  id: "pharmacy-next-prescription",
  title: "The Pharmacist's Next Prescription",
  pattern: "08-heaps",
  difficulty: "Medium",
  summary: "Simulate a pharmacist who always makes up the quickest waiting prescription next, and list the order she works in.",
  statement: `A village pharmacy has one pharmacist. Prescription \`i\` is handed in at minute \`orders[i][0]\` and takes \`orders[i][1]\` minutes to make up. The list is in no particular order.

She works on one prescription at a time and always finishes it before starting another. Whenever she is free:

- if any prescriptions that have been handed in are waiting, she starts the one that takes the **fewest minutes**; if several tie, the one that comes first in \`orders\`;
- otherwise she waits until the next prescription is handed in.

A prescription handed in at exactly the minute she becomes free counts as waiting. Return the indices of all the prescriptions in the order she makes them up. For no prescriptions, return an empty list.

**Constraints:** \`0 <= len(orders) <= 100,000\`, each hand-in minute is from 0 to 1,000,000,000, and each prescription takes from 1 to 1,000,000,000 minutes.`,
  params: ["orders"],
  entry: { python: "work_order", javascript: "workOrder" },
  starter: {
    python: `def work_order(orders):
    # Return the indices of the prescriptions in the order the pharmacist makes them up.
    pass
`,
    javascript: `function workOrder(orders) {
  // Return the indices of the prescriptions in the order the pharmacist makes them up.
}
`,
  },
  solution: {
    python: `import heapq

def work_order(orders):
    by_arrival = sorted(range(len(orders)), key=lambda i: orders[i][0])
    waiting = []                         # (minutes, index): quickest first, then lowest index
    done = []
    clock = nxt = 0
    while len(done) < len(orders):
        if not waiting and clock < orders[by_arrival[nxt]][0]:
            clock = orders[by_arrival[nxt]][0]       # idle: jump to the next hand-in
        while nxt < len(orders) and orders[by_arrival[nxt]][0] <= clock:
            i = by_arrival[nxt]
            heapq.heappush(waiting, (orders[i][1], i))
            nxt += 1
        minutes, i = heapq.heappop(waiting)
        done.append(i)
        clock += minutes
    return done
`,
    javascript: `function workOrder(orders) {
  const n = orders.length;
  const byArrival = Array.from({ length: n }, (_, i) => i).sort((a, b) => orders[a][0] - orders[b][0]);
  const heap = [];                       // [minutes, index]: quickest first, then lowest index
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
  const done = [];
  let clock = 0;
  let next = 0;
  while (done.length < n) {
    if (heap.length === 0 && clock < orders[byArrival[next]][0]) clock = orders[byArrival[next]][0]; // idle: jump ahead
    while (next < n && orders[byArrival[next]][0] <= clock) {
      const i = byArrival[next++];
      push([orders[i][1], i]);
    }
    const [minutes, i] = pop();
    done.push(i);
    clock += minutes;
  }
  return done;
}
`,
  },
  explanation: `The statement asks two questions in two different orders. "Who has been handed in by now?" orders prescriptions by hand-in minute, and that order never changes, so sort the indices by it once and walk a pointer along. "Which waiting prescription is quickest?" is asked again and again while new ones keep arriving, so keep the waiting ones in a min-heap keyed by \`(minutes, index)\`: the pair breaks ties by index with no extra code.

Then run the clock. Each time she is free, move every prescription handed in by now from the sorted list into the heap, pop the top, add its minutes to the clock and record its index. If the heap is empty, nothing is waiting: jump the clock to the next hand-in minute instead of ticking forward one minute at a time.

Sorting is $O(n \\log n)$, and every prescription is pushed and popped once, at $O(\\log n)$ each, so the total is $O(n \\log n)$. Scanning every waiting prescription to find the quickest costs $O(n)$ per choice and $O(n^2)$ in all, which is too slow when thousands are handed in at once.

Two slips are common. In JavaScript, a heap of arrays needs a comparator, since \`<\` compares arrays as text. And an idle pharmacist must jump the clock; without that, the loop either stalls or starts a prescription before it has been handed in.`,
  best: "O(n log n)",
  examples: [c([[0, 5], [1, 3], [2, 1], [3, 2], [20, 4]]), c([[5, 2], [5, 2], [5, 1]]), c([[10, 3], [0, 4]])],
  tests: [
    c([]),
    c([[7, 7]]),
    c([[0, 3], [0, 3], [0, 3], [0, 3]]),
    c([[4, 1], [3, 1], [2, 1], [1, 1]]),
    c([[0, 2], [2, 1], [2, 5]]),
    c([[0, 1000000000], [1000000000, 1], [0, 1000000000]]),
    c([[1000000000, 1000000000], [1000000000, 999999999]]),
    c([[0, 10], [1, 1], [2, 1], [3, 1], [30, 1], [11, 9], [11, 2]]),
    ...generate(821, 20, (r) => {
      const n = r.int(0, 10);
      return [Array.from({ length: n }, () => [r.int(0, 20), r.int(1, 6)])] as [number[][]];
    }, solve),
    ...generate(822, 16, (r, i) => {
      const n = r.int(10, 500);
      const span = [100, 100000, 1000000000][i % 3];
      return [Array.from({ length: n }, () => [r.int(0, span), r.int(1, i % 2 ? 50 : 1000000)])] as [number[][]];
    }, solve),
    c(Array.from({ length: 15000 }, (_, i) => [(i * 7919) % 30000, ((i * 104729) % 9) + 1])),
    ...generate(823, 2, (r) => [Array.from({ length: 40000 }, () => [r.int(0, 99), r.int(1, 99)])] as [number[][]], solve),
  ],
  hints: [
    "Two questions are asked in two orders: who has been handed in by now, and who is quickest among those waiting. Which one never changes?",
    "Sort the indices by hand-in minute once. Keep the waiting prescriptions in a min-heap keyed by (minutes, index).",
    "Each time she is free, move everything handed in by the current minute into the heap, then pop. If the heap is empty, jump the clock to the next hand-in.",
  ],
  limitMs: 1500,
  growth: `(n) => [Array.from({ length: n }, (_, i) => [(i * 7919) % 100, ((i * 104729) % 97) + 1])]`,
  tags: ["heap", "simulation"],
};
