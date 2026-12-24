import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: sweep over start and end events, adding up the time spent at a count of exactly one. */
function solve(watches: number[][]): number {
  const events: number[][] = [];
  for (const [s, e] of watches) events.push([s, 1], [e, -1]);
  events.sort((a, b) => a[0] - b[0]);
  let onWatch = 0;
  let alone = 0;
  for (let i = 0; i < events.length; i++) {
    if (onWatch === 1) alone += events[i][0] - events[i - 1][0];
    onWatch += events[i][1];
  }
  return alone;
}

const ex = (watches: number[][]) => ({ args: [watches], expected: solve(watches) });

function watches(r: Rng, n: number, horizon: number, longest: number): number[][] {
  return Array.from({ length: n }, () => {
    const s = r.int(0, horizon);
    return [s, s + r.int(1, longest)];
  });
}

export const problem: Problem = {
  id: "lighthouse-alone-time",
  title: "Alone in the Lighthouse",
  pattern: "05-intervals",
  difficulty: "Medium",
  summary: "Add up the minutes during which exactly one keeper was on watch.",
  statement: `Volunteers keep watch at a lighthouse. \`watches\` lists every watch as \`[start, end]\`, in minutes from midnight on the first day: the keeper is in the tower from \`start\` up to but not including \`end\`. Watches can overlap, and they come in no particular order.

The rules say that no keeper should be alone in the tower. Return the total number of minutes during which **exactly one** keeper was on watch. If there are no watches, return \`0\`.

**Constraints:** \`0 <= len(watches) <= 100,000\`, and \`0 <= start < end <= 1,000,000,000\`.`,
  params: ["watches"],
  entry: { python: "minutes_alone", javascript: "minutesAlone" },
  starter: {
    python: `def minutes_alone(watches):
    # Return the total time during which exactly one watch is running.
    pass
`,
    javascript: `function minutesAlone(watches) {
  // Return the total time during which exactly one watch is running.
}
`,
  },
  solution: {
    python: `def minutes_alone(watches):
    events = []
    for start, end in watches:
        events.append((start, 1))      # a keeper arrives
        events.append((end, -1))       # a keeper leaves
    events.sort()
    on_watch = alone = 0
    previous = None
    for time, change in events:
        if on_watch == 1:
            alone += time - previous   # exactly one keeper since the last event
        on_watch += change
        previous = time
    return alone
`,
    javascript: `function minutesAlone(watches) {
  const events = [];
  for (const [start, end] of watches) events.push([start, 1], [end, -1]);  // arrive, leave
  events.sort((a, b) => a[0] - b[0]);
  let onWatch = 0;
  let alone = 0;
  for (let i = 0; i < events.length; i++) {
    if (onWatch === 1) alone += events[i][0] - events[i - 1][0];  // exactly one keeper since the last event
    onWatch += events[i][1];
  }
  return alone;
}
`,
  },
  explanation: `Merging watches will not do here: merging tells you when *someone* is on watch, but not how many. What you need is the count of keepers at every moment, and that is a sweep.

Turn each watch into two events, an arrival (+1) at its start and a departure (−1) at its end, and sort all the events by time. Between two neighbouring events nobody arrives or leaves, so the count is constant. Walk the events, keeping the count, and whenever the count is exactly 1, add the time until the next event.

Events at the same time need no special order this time. Processing them one by one can make the count pass through 1 for an instant, say when one keeper leaves at 10:00 as another arrives, but the time added for that instant is zero. That is a real difference from sweeps that *report periods*, where events at the same time must be applied together.

Sorting $2n$ events costs $O(n \\log n)$, and the walk is $O(n)$. Counting the keepers afresh for every piece of time between events costs $O(n^2)$: over three billion checks for 40,000 watches. Walking minute by minute is worse, because the times run up to a billion.

A tempting shortcut is to take each watch's length and subtract the parts it shares with each other watch, pair by pair. Besides being quadratic, it goes wrong wherever three watches overlap, because the same minutes are taken away more than once. If you want a second way to check your answer, the time with *at least one* keeper minus the time with *at least two* is exactly the time with one.`,
  best: "O(n log n)",
  examples: [ex([[0, 60], [30, 90], [120, 150], [130, 140]]), ex([[0, 10], [0, 10]]), ex([[5, 15]])],
  tests: [
    ex([]),
    ex([[0, 1]]),
    ex([[0, 1000000000]]),
    ex([[0, 10], [10, 20]]),
    ex([[0, 10], [5, 15]]),
    ex([[0, 100], [10, 20], [30, 40]]),
    ex([[0, 100], [0, 100], [0, 100]]),
    ex([[0, 100], [0, 50], [50, 100]]),
    ex([[0, 30], [10, 20], [10, 20], [25, 40]]),
    ex([[50, 60], [0, 10], [20, 30], [5, 25]]),
    ...generate(2201, 22, (r) => [watches(r, r.int(0, 8), 40, 15)] as [number[][]], solve),
    ...generate(2202, 18, (r) => [watches(r, r.int(1, 1200), r.int(100, 100000), r.int(1, 400))] as [number[][]], solve),
    ...generate(2203, 2, (r, i) => [watches(r, 40000, 99990, [6, 3][i])] as [number[][]], solve),
  ],
  hints: [
    "Merging the watches tells you when someone is on duty, but not how many. What changes the number of keepers in the tower?",
    "The count only changes at a start or an end. Between two neighbouring events it stays the same.",
    "Sort all starts (+1) and ends (−1) together and walk them, adding the time to the next event whenever the count is exactly 1.",
  ],
  limitMs: 2000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => {
  const s = (i * 7919) % (n * 10);
  return [s, s + 1 + (i % 20)];
})]`,
  tags: ["intervals", "sweep"],
};
