import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: Dijkstra's algorithm on arrival times, waiting at each port for the next departure. */
function solve(ports: number, routes: number[][], start: number, finish: number): number {
  const leaving: number[][][] = Array.from({ length: ports }, () => []);
  for (const [a, b, every, takes] of routes) leaving[a].push([b, every, takes]);
  const best = new Array<number>(ports).fill(Infinity);
  best[start] = 0;
  const heap: number[][] = [[0, start]];
  const push = (item: number[]) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= heap[i][0]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        let small = i;
        if (l < heap.length && heap[l][0] < heap[small][0]) small = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[small][0]) small = l + 1;
        if (small === i) break;
        [heap[small], heap[i]] = [heap[i], heap[small]];
        i = small;
      }
    }
    return top;
  };
  while (heap.length > 0) {
    const [time, port] = pop();
    if (time > best[port]) continue;
    if (port === finish) return time;
    for (const [there, every, takes] of leaving[port]) {
      const arrive = Math.ceil(time / every) * every + takes;
      if (arrive < best[there]) {
        best[there] = arrive;
        push([arrive, there]);
      }
    }
  }
  return -1;
}

type Args = [number, number[][], number, number];
const make = (ports: number, routes: number[][], start: number, finish: number) => ({
  args: [ports, routes, start, finish],
  expected: solve(ports, routes, start, finish),
});

function randomRoutes(r: Rng, ports: number, count: number, maxEvery: number, maxTakes: number): number[][] {
  return Array.from({ length: count }, () => [r.int(0, ports - 1), r.int(0, ports - 1), r.int(1, maxEvery), r.int(1, maxTakes)]);
}

/** A finish port: usually one that can be reached from the start, sometimes any port at all. */
function pickFinish(r: Rng, ports: number, routes: number[][], start: number): number {
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length > 0) {
    const port = stack.pop()!;
    for (const [a, b] of routes) if (a === port && !seen.has(b)) { seen.add(b); stack.push(b); }
  }
  return r.next() < 0.75 ? r.pick([...seen]) : r.int(0, ports - 1);
}

/** Ports along a long chain, in shuffled order, plus random routes between them; the chain is the only sure way through. */
function longVoyage(r: Rng, ports: number, used: number, extra: number): Args {
  const order = r.shuffle(Array.from({ length: ports }, (_, i) => i)).slice(0, used);
  const routes: number[][] = [];
  for (let i = 0; i + 1 < used; i++) routes.push([order[i], order[i + 1], r.int(1, 30), r.int(1, 30)]);
  for (let k = 0; k < extra; k++) {
    const i = r.int(0, used - 1);
    const j = r.int(Math.max(0, i - 50), Math.min(used - 1, i + 50));
    routes.push([order[i], order[j], r.int(1, 99), r.int(1, 99)]);
  }
  return [ports, r.shuffle(routes), order[0], order[used - 1]];
}

export const problem: Problem = {
  id: "ferry-timetable",
  title: "The Island Ferry Timetable",
  pattern: "11-graphs",
  difficulty: "Hard",
  summary: "Find the earliest arrival time across ferries that only leave at fixed intervals.",
  statement: `Ferries link \`ports\` islands, numbered from 0. Each route \`[a, b, every, takes]\` is a ferry from port \`a\` to port \`b\` that leaves at minutes \`0, every, 2 × every, 3 × every\` and so on, all day long, and takes \`takes\` minutes to cross. Routes are one way.

You are at port \`start\` at minute 0. Changing ferries is instant: if you reach a port at minute \`t\`, you can catch any departure at minute \`t\` or later.

Return the earliest minute at which you can be at port \`finish\`, or \`-1\` if you can never get there. If \`start\` equals \`finish\`, return \`0\`.

**Constraints:** \`1 <= ports <= 40,000\`, \`0 <= len(routes) <= 40,000\`, \`1 <= every <= 1,000\`, \`1 <= takes <= 1,000\`, and every port number is from 0 to \`ports - 1\`.`,
  params: ["ports", "routes", "start", "finish"],
  entry: { python: "earliest_arrival", javascript: "earliestArrival" },
  starter: {
    python: `def earliest_arrival(ports, routes, start, finish):
    # Return the earliest minute you can be at \`finish\`, or -1.
    pass
`,
    javascript: `function earliestArrival(ports, routes, start, finish) {
  // Return the earliest minute you can be at \`finish\`, or -1.
}
`,
  },
  solution: {
    python: `import heapq


def earliest_arrival(ports, routes, start, finish):
    leaving = [[] for _ in range(ports)]
    for a, b, every, takes in routes:
        leaving[a].append((b, every, takes))
    best = [float("inf")] * ports
    best[start] = 0
    waiting = [(0, start)]
    while waiting:
        time, port = heapq.heappop(waiting)
        if time > best[port]:
            continue                                  # stale: a quicker way here was found later
        if port == finish:
            return time
        for there, every, takes in leaving[port]:
            depart = (time + every - 1) // every * every  # the next ferry at or after \`time\`
            arrive = depart + takes
            if arrive < best[there]:
                best[there] = arrive
                heapq.heappush(waiting, (arrive, there))
    return -1
`,
    javascript: `function earliestArrival(ports, routes, start, finish) {
  const leaving = Array.from({ length: ports }, () => []);
  for (const [a, b, every, takes] of routes) leaving[a].push([b, every, takes]);
  const best = new Array(ports).fill(Infinity);
  best[start] = 0;
  const heap = [[0, start]];
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= heap[i][0]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        let small = i;
        if (l < heap.length && heap[l][0] < heap[small][0]) small = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[small][0]) small = l + 1;
        if (small === i) break;
        [heap[small], heap[i]] = [heap[i], heap[small]];
        i = small;
      }
    }
    return top;
  };
  while (heap.length > 0) {
    const [time, port] = pop();
    if (time > best[port]) continue;                   // stale: a quicker way here was found later
    if (port === finish) return time;
    for (const [there, every, takes] of leaving[port]) {
      const arrive = Math.ceil(time / every) * every + takes;  // wait for the next ferry, then cross
      if (arrive < best[there]) {
        best[there] = arrive;
        push([arrive, there]);
      }
    }
  }
  return -1;
}
`,
  },
  explanation: `Crossings take different times, so counting crossings with breadth-first search answers the wrong question. This is Dijkstra's algorithm, with one change: the cost of a route depends on *when* you reach its port.

Arriving at port \`a\` at minute \`t\`, the next ferry on a route leaves at the first multiple of \`every\` that is at least \`t\`, which is $\\lceil t / every \\rceil \\cdot every$, and reaches the far port \`takes\` minutes later. Keep a heap of (minute, port) pairs and always take out the earliest. The first time a port comes out of the heap, its minute is final.

Why is that still safe when routes have waits? Two facts. Arriving earlier never makes you arrive later anywhere else, because you can always wait for the same ferry you would have caught. And no route takes you back in time. So, as in plain Dijkstra, every other way to reach the port leaves from a port still in the heap, at a minute no earlier, and can only arrive later. Only the time of arrival matters, not how you got there.

With a heap each route is relaxed once, for $O(E \\log E)$ time and $O(V + E)$ space. Repeatedly scanning every port for the earliest unsettled one instead costs $O(V^2)$, and relaxing every route over and over until nothing improves costs $O(V \\cdot E)$; both are far too slow for tens of thousands of ports.

Two slips are common here: adding the crossing time without the wait, and waiting for the *next* ferry when one leaves exactly at the arrival minute. Round up with integer arithmetic; \`(t + every - 1) // every * every\` in Python avoids floating point altogether.`,
  best: "O(E log E)",
  examples: [
    make(4, [[0, 1, 10, 5], [1, 3, 10, 5], [0, 2, 4, 3], [2, 3, 6, 8], [0, 3, 30, 30]], 0, 3),
    make(3, [[0, 1, 5, 5], [1, 2, 5, 5]], 0, 2),
    make(3, [[1, 0, 1, 1], [2, 1, 1, 1]], 0, 2),
  ],
  tests: [
    make(1, [], 0, 0),
    make(2, [], 0, 1),
    make(2, [[0, 1, 1000, 1000]], 0, 1),
    make(2, [[1, 0, 3, 4]], 0, 1),
    make(2, [[0, 1, 7, 2], [0, 1, 1, 9]], 0, 1),
    make(3, [[0, 1, 1, 4], [1, 2, 5, 1], [0, 2, 1, 10]], 0, 2),
    make(3, [[0, 1, 1, 4], [1, 2, 5, 1], [0, 2, 1, 6]], 0, 2),
    make(3, [[0, 0, 2, 3], [0, 1, 4, 1]], 0, 1),
    make(4, [[0, 1, 1, 1], [1, 2, 1, 1], [2, 0, 1, 1], [2, 3, 50, 1]], 0, 3),
    make(4, [[0, 1, 1, 1], [1, 2, 1, 1], [2, 3, 1, 1]], 3, 0),
    ...generate(1121, 24, (r, i) => {
      const ports = r.int(1, i < 12 ? 6 : 30);
      const routes = randomRoutes(r, ports, r.int(ports, ports * 3), 12, 12);
      const start = r.int(0, ports - 1);
      return [ports, routes, start, pickFinish(r, ports, routes, start)] as Args;
    }, solve),
    ...generate(1122, 8, (r) => {
      const ports = r.int(200, 1000);
      const routes = randomRoutes(r, ports, r.int(ports * 2, ports * 3), 1000, 1000);
      const start = r.int(0, ports - 1);
      return [ports, routes, start, pickFinish(r, ports, routes, start)] as Args;
    }, solve),
    ...generate(1123, 3, (r) => longVoyage(r, r.int(300, 1000), r.int(100, 300), r.int(50, 300)), solve),
    ...generate(1124, 3, (r, i) => longVoyage(r, [40000, 25000, 16000][i], 16000, 1000), solve),
  ],
  hints: [
    "Breadth-first search counts crossings, not minutes. Which algorithm finds the earliest time when links have different costs?",
    "Reaching a port at minute t, the next ferry on a route leaves at the smallest multiple of `every` that is at least t.",
    "Run Dijkstra's algorithm on arrival minutes: arriving earlier can never make you arrive later anywhere else, so the first time a port leaves the heap its minute is final.",
  ],
  limitMs: 2000,
  growth: `(n) => [n, Array.from({ length: Math.max(0, n - 1) }, (_, i) => [i, i + 1, (i % 7) + 1, (i % 5) + 1]), 0, n - 1]`,
  tags: ["Dijkstra", "shortest path"],
};
