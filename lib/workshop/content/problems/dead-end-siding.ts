import { generate } from "../../rng";
import type { Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: push each arrival, then pull wagons out while the open end holds the next to leave. */
function solve(arrivals: number[], departures: number[]): boolean {
  const siding: number[] = [];
  let leaving = 0;
  for (const wagon of arrivals) {
    siding.push(wagon);
    while (siding.length && siding[siding.length - 1] === departures[leaving]) {
      siding.pop();
      leaving++;
    }
  }
  return siding.length === 0;
}

const c = (arrivals: number[], departures: number[]) => ({ args: [arrivals, departures], expected: solve(arrivals, departures) });

/** A departure order that the siding can produce: random pushes and pulls; `keep` is the chance of pushing when both are possible. */
function feasible(r: Rng, arrivals: number[], keep: number): number[] {
  const siding: number[] = [];
  const out: number[] = [];
  let i = 0;
  while (out.length < arrivals.length) {
    if (i < arrivals.length && (siding.length === 0 || r.next() < keep)) siding.push(arrivals[i++]);
    else out.push(siding.pop() as number);
  }
  return out;
}

/** n different wagon numbers in a random order. */
function wagons(r: Rng, n: number, top: number): number[] {
  const seen = new Set<number>();
  while (seen.size < n) seen.add(r.int(1, top));
  return r.shuffle([...seen]);
}

/** Blocks of `block` wagons go in, then come out in reverse; with `spoil`, the last two leave the wrong way round. */
function sawtooth(n: number, block: number, spoil: boolean): [number[], number[]] {
  const arrivals = Array.from({ length: n }, (_, i) => i + 1);
  const departures: number[] = [];
  for (let start = 0; start < n; start += block) departures.push(...arrivals.slice(start, start + block).reverse());
  if (spoil) [departures[n - 1], departures[n - 2]] = [departures[n - 2], departures[n - 1]];
  return [arrivals, departures];
}

export const problem: Problem = {
  id: "dead-end-siding",
  title: "The Dead-End Siding",
  pattern: "07-stacks",
  difficulty: "Easy",
  summary: "Decide whether a dead-end siding can turn the order wagons arrive in into the order they must leave in.",
  statement: `Wagons reach a small goods yard one at a time from the east, in the order given by \`arrivals\`. Every wagon has a different number.

The only way through the yard is a dead-end siding. Each wagon that arrives is pushed into the siding, and at any moment the wagon nearest the siding's open end may be pulled out and sent west. The siding holds as many wagons as needed, but a wagon can only leave once every wagon pushed in after it has left. (A wagon pushed in and pulled straight out again has, in effect, gone straight through.)

Return \`true\` if the wagons can leave westwards in exactly the order \`departures\`, and \`false\` otherwise. \`departures\` holds the same wagons as \`arrivals\`, in some order. With no wagons at all, return \`true\`.

**Constraints:** \`0 <= len(arrivals) == len(departures) <= 100,000\`, wagon numbers are different whole numbers from 1 to 1,000,000, and \`departures\` is a rearrangement of \`arrivals\`.`,
  params: ["arrivals", "departures"],
  entry: { python: "can_leave_in_order", javascript: "canLeaveInOrder" },
  starter: {
    python: `def can_leave_in_order(arrivals, departures):
    # Return True if the siding can send the wagons west in the order departures.
    pass
`,
    javascript: `function canLeaveInOrder(arrivals, departures) {
  // Return true if the siding can send the wagons west in the order departures.
}
`,
  },
  solution: {
    python: `def can_leave_in_order(arrivals, departures):
    siding = []
    leaving = 0                          # position in departures of the next wagon to leave
    for wagon in arrivals:
        siding.append(wagon)
        while siding and siding[-1] == departures[leaving]:
            siding.pop()                 # it is due now, and nothing else can leave first
            leaving += 1
    return not siding                    # a wagon still in the siding is stuck behind another
`,
    javascript: `function canLeaveInOrder(arrivals, departures) {
  const siding = [];
  let leaving = 0;                       // position in departures of the next wagon to leave
  for (const wagon of arrivals) {
    siding.push(wagon);
    while (siding.length && siding[siding.length - 1] === departures[leaving]) {
      siding.pop();                      // it is due now, and nothing else can leave first
      leaving++;
    }
  }
  return siding.length === 0;            // a wagon still in the siding is stuck behind another
}
`,
  },
  explanation: `The siding is a stack: the last wagon pushed in is the first that can come out. So simulate it with one.

At every moment there are only two possible moves: push the next arrival, or pull the wagon at the open end. If the wagon at the open end is the next one due to leave, pull it at once. Nothing else can leave before it, and pushing another wagon would only bury it. If it is not due, pulling it would send the wrong wagon west, so the only move is to push the next arrival. Every choice is forced, so the simulation tries the only plan there is. When the arrivals run out, any wagon still in the siding is stuck behind one that is not due, and the answer is \`false\`.

Each wagon is pushed once and pulled at most once, so the work is $O(n)$, although there is a loop inside a loop. Trying every sequence of pushes and pulls instead would grow exponentially with the number of wagons.

A common slip is to pull at most one wagon after each push. When a wagon leaves, the one now at the open end may be due as well, so keep pulling while it is.`,
  best: "O(n)",
  examples: [c([1, 2, 3, 4, 5], [3, 2, 4, 5, 1]), c([1, 2, 3, 4, 5], [3, 1, 2, 4, 5]), c([8, 4, 6], [8, 4, 6])],
  tests: [
    c([], []),
    c([7], [7]),
    c([1, 2], [2, 1]),
    c([1, 2], [1, 2]),
    c([1, 2, 3], [1, 3, 2]),
    c([1, 2, 3], [2, 1, 3]),
    c([1, 2, 3], [2, 3, 1]),
    c([1, 2, 3], [3, 1, 2]),
    c([1, 2, 3], [3, 2, 1]),
    c([9, 5, 7, 2], [7, 2, 5, 9]),
    c([9, 5, 7, 2], [7, 9, 5, 2]),
    ...generate(711, 20, (r, i) => {
      const arrivals = wagons(r, r.int(1, 9), 30);
      return [arrivals, i % 2 ? r.shuffle(arrivals) : feasible(r, arrivals, 0.5)] as [number[], number[]];
    }, solve),
    ...generate(712, 16, (r, i) => {
      const arrivals = wagons(r, r.int(10, 400), 1000000);
      const out = feasible(r, arrivals, r.pick([0.3, 0.5, 0.8]));
      if (i % 2) {
        const a = r.int(0, out.length - 1);
        const b = r.int(0, out.length - 1);
        [out[a], out[b]] = [out[b], out[a]];
      }
      return [arrivals, out] as [number[], number[]];
    }, solve),
    c(...sawtooth(8000, 500, true)),
    c(...sawtooth(50000, 50000, false)),
    c(...sawtooth(50000, 50000, true)),
  ],
  hints: [
    "The siding is a stack. Simulate it.",
    "If the wagon at the open end is the next one due to leave, is there ever a reason not to pull it out at once?",
    "Push each arrival, then pull wagons while the open end holds the next one due. At the end, the siding must be empty.",
  ],
  limitMs: 1000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => i + 1), Array.from({ length: n }, (_, i) => n - i)]`,
  tags: ["stack", "simulation"],
};
