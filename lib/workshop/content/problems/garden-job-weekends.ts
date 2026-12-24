import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: topological sort in rounds, counting what each job still waits for. */
function solve(jobs: number, before: number[][]): number {
  const waits = new Array<number>(jobs).fill(0);
  const unlocks: number[][] = Array.from({ length: jobs }, () => []);
  for (const [a, b] of before) {
    waits[b]++;
    unlocks[a].push(b);
  }
  let ready: number[] = [];
  for (let j = 0; j < jobs; j++) if (waits[j] === 0) ready.push(j);
  let done = 0;
  let weekends = 0;
  while (ready.length > 0) {
    weekends++;
    done += ready.length;
    const next: number[] = [];
    for (const job of ready) {
      for (const later of unlocks[job]) {
        waits[later]--;
        if (waits[later] === 0) next.push(later);
      }
    }
    ready = next;
  }
  return done === jobs ? weekends : -1;
}

type Args = [number, number[][]];
const make = (jobs: number, before: number[][]) => ({ args: [jobs, before], expected: solve(jobs, before) });

/** Random rules that always point forwards in a hidden order, so there is no circle. */
function randomPlan(r: Rng, jobs: number, rules: number): number[][] {
  const order = r.shuffle(Array.from({ length: jobs }, (_, i) => i));
  const before: number[][] = [];
  if (jobs < 2) return before;
  for (let k = 0; k < rules; k++) {
    const i = r.int(0, jobs - 2);
    before.push([order[i], order[r.int(i + 1, jobs - 1)]]);
  }
  return before;
}

/** A chain through every job in shuffled order, plus forward shortcuts; optionally one rule pointing back. */
function longChain(r: Rng, jobs: number, extra: number, loop: boolean): Args {
  const order = r.shuffle(Array.from({ length: jobs }, (_, i) => i));
  const before: number[][] = [];
  for (let i = 0; i + 1 < jobs; i++) before.push([order[i], order[i + 1]]);
  for (let k = 0; k < extra; k++) {
    const i = r.int(0, jobs - 2);
    before.push([order[i], order[r.int(i + 1, jobs - 1)]]);
  }
  if (loop) {
    const j = r.int(Math.floor(jobs / 2), jobs - 1);
    before.push([order[j], order[r.int(Math.floor(jobs / 4), Math.floor(jobs / 2) - 1)]]);
  }
  return [jobs, r.shuffle(before)];
}

export const problem: Problem = {
  id: "garden-job-weekends",
  title: "Weekends in the Community Garden",
  pattern: "11-graphs",
  difficulty: "Medium",
  summary: "Count the weekends needed to finish every garden job when some jobs must wait for others.",
  statement: `The volunteers at a community garden have \`jobs\` jobs to do, numbered from 0. Each pair \`[a, b]\` in \`before\` means job \`a\` must be finished on an **earlier** weekend than job \`b\` is done: the bed is dug before it is planted.

There are plenty of volunteers, so every weekend they do **every** job whose earlier jobs are all finished. Each job takes one weekend.

Return how many weekends it takes to finish all the jobs. If some jobs can never be done, because the rules go round in a circle, return \`-1\`. With no jobs at all, return \`0\`.

A pair may be listed more than once. A pair \`[a, a]\` means a job waits for itself, which is a circle.

**Constraints:** \`0 <= jobs <= 100,000\`, \`0 <= len(before) <= 150,000\`, and every job number in \`before\` is from 0 to \`jobs - 1\`.`,
  params: ["jobs", "before"],
  entry: { python: "garden_weekends", javascript: "gardenWeekends" },
  starter: {
    python: `def garden_weekends(jobs, before):
    # Return the number of weekends to finish every job, or -1 if some job can never start.
    pass
`,
    javascript: `function gardenWeekends(jobs, before) {
  // Return the number of weekends to finish every job, or -1 if some job can never start.
}
`,
  },
  solution: {
    python: `def garden_weekends(jobs, before):
    waits = [0] * jobs                      # unfinished jobs each job still waits for
    unlocks = [[] for _ in range(jobs)]
    for a, b in before:
        waits[b] += 1
        unlocks[a].append(b)
    ready = [j for j in range(jobs) if waits[j] == 0]
    done = weekends = 0
    while ready:
        weekends += 1                       # this weekend does every ready job
        done += len(ready)
        next_ready = []
        for job in ready:
            for later in unlocks[job]:
                waits[later] -= 1
                if waits[later] == 0:
                    next_ready.append(later)
        ready = next_ready
    return weekends if done == jobs else -1
`,
    javascript: `function gardenWeekends(jobs, before) {
  const waits = new Array(jobs).fill(0);   // unfinished jobs each job still waits for
  const unlocks = Array.from({ length: jobs }, () => []);
  for (const [a, b] of before) {
    waits[b]++;
    unlocks[a].push(b);
  }
  let ready = [];
  for (let j = 0; j < jobs; j++) if (waits[j] === 0) ready.push(j);
  let done = 0;
  let weekends = 0;
  while (ready.length > 0) {
    weekends++;                             // this weekend does every ready job
    done += ready.length;
    const next = [];
    for (const job of ready) {
      for (const later of unlocks[job]) {
        waits[later]--;
        if (waits[later] === 0) next.push(later);
      }
    }
    ready = next;
  }
  return done === jobs ? weekends : -1;
}
`,
  },
  explanation: `This is a topological sort done in **rounds**. A node is a job, and each rule is a one-way link from the job that must come first.

For every job, count how many rules it still waits on, and keep a list of the jobs each job unlocks. The jobs with a count of 0 are this weekend's work. Doing them lowers the count of every job they unlock, and the jobs whose count reaches 0 become next weekend's work. Each round of the loop is one weekend.

This is the fewest weekends possible, because a job is done on the first weekend after its last prerequisite is finished, never later; the number of rounds is the length of the longest chain of rules. If the rounds stop while some jobs are still waiting, those jobs wait on each other in a circle, and no order can ever free them, so the answer is \`-1\`.

Every job enters a round once and every rule lowers one count once: $O(V + E)$ for $V$ jobs and $E$ rules. The obvious alternative, rescanning every rule each weekend to see which jobs are now free, costs $O(\\text{weekends} \\cdot E)$, which is about 750 million steps for a chain of 25,000 jobs.

Duplicated rules need no special care, as long as each copy both raises the count and appears in the unlock list. A self-rule \`[a, a]\` gives job \`a\` a count that only \`a\` itself could lower, so it is correctly reported as a circle.`,
  best: "O(V + E)",
  examples: [
    make(6, [[0, 2], [1, 2], [2, 3], [1, 4], [4, 5], [3, 5]]),
    make(3, [[0, 1], [1, 2], [2, 1]]),
    make(4, []),
  ],
  tests: [
    make(0, []),
    make(1, []),
    make(1, [[0, 0]]),
    make(2, [[0, 1]]),
    make(2, [[0, 1], [0, 1]]),
    make(2, [[0, 1], [1, 0]]),
    make(5, [[4, 3], [3, 2], [2, 1], [1, 0]]),
    make(5, [[0, 1], [0, 2], [0, 3], [0, 4]]),
    make(5, [[1, 0], [2, 0], [3, 0], [4, 0]]),
    make(4, [[0, 1], [1, 2], [0, 2], [2, 3], [0, 3]]),
    make(6, [[0, 1], [1, 2], [2, 0], [3, 4]]),
    make(3, [[0, 1], [2, 2]]),
    ...generate(1111, 22, (r, i) => {
      const jobs = r.int(0, i < 11 ? 8 : 40);
      const before = randomPlan(r, jobs, r.int(0, jobs * 2));
      if (jobs > 0 && r.next() < 0.3) before.push([r.int(0, jobs - 1), r.int(0, jobs - 1)]);
      return [jobs, r.shuffle(before)] as Args;
    }, solve),
    ...generate(1112, 8, (r) => {
      const jobs = r.int(300, 3000);
      return [jobs, randomPlan(r, jobs, r.int(jobs, jobs * 2))] as Args;
    }, solve),
    ...generate(1113, 4, (r, i) => longChain(r, r.int(200, 800), r.int(0, 400), i % 2 === 1), solve),
    ...generate(1114, 3, (r, i) => longChain(r, 25000, 4000, i === 2), solve),
  ],
  hints: [
    "A job can be done this weekend exactly when every job it waits on was finished on an earlier weekend.",
    "Keep, for every job, a count of the unfinished jobs it waits on, and a list of the jobs it unlocks.",
    "Process the ready jobs one weekend at a time. If the rounds stop before every job is done, the rest are stuck in a circle.",
  ],
  limitMs: 3000,
  growth: `(n) => [n, Array.from({ length: Math.max(0, n - 1) }, (_, i) => [i, i + 1])]`,
  tags: ["topological sort"],
};
