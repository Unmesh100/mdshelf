import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: breadth-first search, one ring of ports per day, stopping after `days` rings. */
function solve(ports: number, routes: number[][], home: number, days: number): number {
  const sailings: number[][] = Array.from({ length: ports }, () => []);
  for (const [a, b] of routes) sailings[a].push(b);
  const seen = new Uint8Array(ports);
  seen[home] = 1;
  let ring = [home];
  let reached = 0;
  for (let day = 0; day < days && ring.length > 0; day++) {
    const next: number[] = [];
    for (const port of ring) {
      for (const there of sailings[port]) {
        if (!seen[there]) {
          seen[there] = 1;
          next.push(there);
        }
      }
    }
    reached += next.length;
    ring = next;
  }
  return reached;
}

type Args = [number, number[][], number, number];
const make = (ports: number, routes: number[][], home: number, days: number) => ({
  args: [ports, routes, home, days],
  expected: solve(ports, routes, home, days),
});

/** A small random map of one-way routes. */
function randomMap(r: Rng, ports: number, count: number): number[][] {
  return Array.from({ length: count }, () => [r.int(0, ports - 1), r.int(0, ports - 1)]);
}

/** A long chain of ports in shuffled order, plus routes that only lead backwards along it. */
function longChain(r: Rng, ports: number, extra: number, days: number): Args {
  const order = r.shuffle(Array.from({ length: ports }, (_, i) => i));
  const routes: number[][] = [];
  for (let i = 0; i + 1 < ports; i++) routes.push([order[i], order[i + 1]]);
  for (let k = 0; k < extra; k++) {
    const j = r.int(1, ports - 1);
    routes.push([order[j], order[r.int(0, j - 1)]]);
  }
  return [ports, r.shuffle(routes), order[0], days];
}

export const problem: Problem = {
  id: "ports-within-reach",
  title: "Ports Within Reach",
  pattern: "11-graphs",
  difficulty: "Easy",
  summary: "Count the ports a traveller can reach with a limited number of one-way ferry crossings.",
  statement: `An island ferry company runs one-way crossings between \`ports\` ports, numbered from 0. Each pair \`[a, b]\` in \`routes\` means a ferry sails from port \`a\` to port \`b\`. A crossing takes one day, and a ferry back, if there is one, is listed as a separate route.

A traveller starts at port \`home\` and has \`days\` days. Return how many ports **other than \`home\`** she can reach using at most \`days\` crossings.

A route may be listed more than once, and a route may start and end at the same port.

**Constraints:** \`1 <= ports <= 100,000\`, \`0 <= len(routes) <= 150,000\`, \`0 <= home < ports\`, \`0 <= days <= 100,000\`, and every port number in \`routes\` is from 0 to \`ports - 1\`.`,
  params: ["ports", "routes", "home", "days"],
  entry: { python: "ports_within_reach", javascript: "portsWithinReach" },
  starter: {
    python: `def ports_within_reach(ports, routes, home, days):
    # Return how many ports other than home can be reached in at most \`days\` crossings.
    pass
`,
    javascript: `function portsWithinReach(ports, routes, home, days) {
  // Return how many ports other than home can be reached in at most \`days\` crossings.
}
`,
  },
  solution: {
    python: `def ports_within_reach(ports, routes, home, days):
    sailings = [[] for _ in range(ports)]
    for a, b in routes:
        sailings[a].append(b)
    seen = [False] * ports
    seen[home] = True
    ring = [home]
    reached = 0
    for _ in range(days):
        if not ring:
            break                       # nothing new was reached yesterday
        next_ring = []
        for port in ring:
            for there in sailings[port]:
                if not seen[there]:
                    seen[there] = True  # mark it when it joins the frontier
                    next_ring.append(there)
        reached += len(next_ring)
        ring = next_ring
    return reached
`,
    javascript: `function portsWithinReach(ports, routes, home, days) {
  const sailings = Array.from({ length: ports }, () => []);
  for (const [a, b] of routes) sailings[a].push(b);
  const seen = new Uint8Array(ports);
  seen[home] = 1;
  let ring = [home];
  let reached = 0;
  for (let day = 0; day < days && ring.length > 0; day++) {
    const next = [];
    for (const port of ring) {
      for (const there of sailings[port]) {
        if (!seen[there]) {
          seen[there] = 1;              // mark it when it joins the frontier
          next.push(there);
        }
      }
    }
    reached += next.length;
    ring = next;
  }
  return reached;
}
`,
  },
  explanation: `Name the parts first. A node is a port, a link is a route, links go one way only, and every link costs the same: one day. "Within so many links" is a question for breadth-first search.

Turn the list of routes into an adjacency list, then search outwards from \`home\` one **ring** at a time. Ring 1 is every port one crossing away, ring 2 every new port one crossing beyond those, and so on. Breadth-first search reaches each port for the first time by the fewest crossings, so a port belongs to the answer exactly when it appears in one of the first \`days\` rings. Count the ports in those rings and stop.

Each port joins a ring at most once and each route is looked at at most once, so the search is $O(V + E)$ for $V$ ports and $E$ routes. Scanning the whole list of routes once per day instead, to see which ports become reachable, costs $O(\\text{days} \\cdot E)$, which on a long chain of 25,000 ports is hundreds of millions of steps.

Mark a port as seen when it joins a ring, not when you expand it; otherwise a port reached from several places is added several times. And stop early when a ring comes out empty: with a generous \`days\` and an isolated home port, there is nothing left to do.`,
  best: "O(V + E)",
  examples: [
    make(6, [[0, 1], [1, 2], [2, 3], [0, 4], [4, 2], [3, 5]], 0, 2),
    make(6, [[0, 1], [1, 2], [2, 3], [0, 4], [4, 2], [3, 5]], 0, 10),
    make(4, [[1, 0], [2, 0], [3, 2]], 0, 3),
  ],
  tests: [
    make(1, [], 0, 0),
    make(1, [], 0, 5),
    make(1, [[0, 0]], 0, 5),
    make(2, [[0, 1]], 0, 0),
    make(2, [[0, 1]], 1, 9),
    make(3, [[0, 1], [0, 1], [1, 2]], 0, 1),
    make(3, [[0, 1], [1, 2], [2, 0]], 2, 1),
    make(3, [[0, 1], [1, 2], [2, 0]], 2, 2),
    make(5, [[0, 1], [1, 2], [2, 3], [3, 4]], 0, 4),
    make(5, [[0, 1], [1, 2], [2, 3], [3, 4]], 0, 3),
    make(5, [[4, 3], [3, 2], [2, 1], [1, 0]], 0, 4),
    make(6, [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]], 0, 1),
    ...generate(1101, 24, (r, i) => {
      const ports = r.int(1, i < 12 ? 8 : 40);
      const routes = randomMap(r, ports, r.int(ports, ports * 3));
      const home = r.next() < 0.8 ? r.pick(routes)[0] : r.int(0, ports - 1);
      return [ports, routes, home, r.int(1, i < 12 ? ports : 6)] as Args;
    }, solve),
    ...generate(1102, 10, (r) => {
      const ports = r.int(200, 2000);
      return [ports, randomMap(r, ports, r.int(ports * 2, ports * 3)), r.int(0, ports - 1), r.int(0, 12)] as Args;
    }, solve),
    ...generate(1103, 4, (r) => longChain(r, r.int(300, 900), r.int(0, 300), r.int(100, 1000)), solve),
    ...generate(1104, 3, (r, i) => longChain(r, 25000, 3000, [25000, 24000, 12500][i]), solve),
  ],
  hints: [
    "What is a node and what is a link here? Do the links all cost the same?",
    "Breadth-first search reaches ports in rings: first everything one crossing away, then two, and so on.",
    "Expand exactly `days` rings (or fewer, if a ring comes out empty) and add up how many new ports each ring found.",
  ],
  limitMs: 3000,
  growth: `(n) => [n, Array.from({ length: Math.max(0, n - 1) }, (_, i) => [i, i + 1]), 0, n]`,
  tags: ["breadth-first search"],
};
