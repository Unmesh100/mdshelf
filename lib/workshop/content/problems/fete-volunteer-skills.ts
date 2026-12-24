import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: fewest[mask] is the fewest volunteers who together cover at least the skills in mask. */
function solve(skills: number, volunteers: number[][]): number {
  const full = (1 << skills) - 1;
  const masks = [...new Set(volunteers.map((list) => list.reduce((m, s) => m | (1 << s), 0)))];
  const fewest = new Array<number>(full + 1).fill(Infinity);
  fewest[0] = 0;
  for (let mask = 0; mask <= full; mask++) {
    if (fewest[mask] === Infinity) continue;
    for (const m of masks) {
      const after = mask | m;
      if (fewest[mask] + 1 < fewest[after]) fewest[after] = fewest[mask] + 1;
    }
  }
  return fewest[full] === Infinity ? -1 : fewest[full];
}

type Args = [number, number[][]];
const make = (skills: number, volunteers: number[][]) => ({ args: [skills, volunteers], expected: solve(skills, volunteers) });

/** Each volunteer knows a few distinct skills, sorted. Usually every skill is known by someone. */
function randomVolunteers(r: Rng, skills: number, count: number, most: number): number[][] {
  const lists = Array.from({ length: count }, () =>
    r.shuffle(Array.from({ length: skills }, (_, s) => s)).slice(0, r.int(0, Math.min(most, skills))),
  );
  if (count > 0 && r.next() < 0.8) {
    for (let s = 0; s < skills; s++) {
      if (!lists.some((list) => list.includes(s))) r.pick(lists).push(s);
    }
  }
  return lists.map((list) => list.sort((a, b) => a - b));
}

export const problem: Problem = {
  id: "fete-volunteer-skills",
  title: "Skills for the Village Fete",
  pattern: "15-bits-and-numbers",
  difficulty: "Hard",
  summary: "Choose the fewest volunteers who between them have every skill the fete needs.",
  statement: `The village fete needs \`skills\` different skills, numbered from 0: first aid, running the sound desk, judging the cakes, and so on. Volunteer \`i\` has the skills listed in \`volunteers[i]\`, a list of skill numbers, possibly empty.

Return the **fewest** volunteers who, between them, have every skill from \`0\` to \`skills - 1\`. If even all the volunteers together lack some skill, return \`-1\`.

**Constraints:** \`1 <= skills <= 14\`, \`0 <= len(volunteers) <= 40\`, and each list holds distinct skill numbers from 0 to \`skills - 1\`.`,
  params: ["skills", "volunteers"],
  entry: { python: "fewest_volunteers", javascript: "fewestVolunteers" },
  starter: {
    python: `def fewest_volunteers(skills, volunteers):
    # Return the fewest volunteers who together have every skill, or -1.
    pass
`,
    javascript: `function fewestVolunteers(skills, volunteers) {
  // Return the fewest volunteers who together have every skill, or -1.
}
`,
  },
  solution: {
    python: `def fewest_volunteers(skills, volunteers):
    full = (1 << skills) - 1
    masks = set()
    for known in volunteers:
        mask = 0
        for s in known:
            mask |= 1 << s                # bit s on: this volunteer has skill s
        masks.add(mask)
    INF = float("inf")
    fewest = [INF] * (full + 1)           # fewest[m]: fewest volunteers covering the skills in m
    fewest[0] = 0
    for mask in range(full + 1):          # adding a volunteer never makes the mask smaller
        if fewest[mask] == INF:
            continue
        for m in masks:
            after = mask | m
            if fewest[mask] + 1 < fewest[after]:
                fewest[after] = fewest[mask] + 1
    return -1 if fewest[full] == INF else fewest[full]
`,
    javascript: `function fewestVolunteers(skills, volunteers) {
  const full = (1 << skills) - 1;
  // Bit s on: this volunteer has skill s. Volunteers with the same skills are interchangeable.
  const masks = [...new Set(volunteers.map((known) => known.reduce((m, s) => m | (1 << s), 0)))];
  const fewest = new Array(full + 1).fill(Infinity);   // fewest[m]: fewest volunteers covering the skills in m
  fewest[0] = 0;
  for (let mask = 0; mask <= full; mask++) {           // adding a volunteer never makes the mask smaller
    if (fewest[mask] === Infinity) continue;
    for (const m of masks) {
      const after = mask | m;
      if (fewest[mask] + 1 < fewest[after]) fewest[after] = fewest[mask] + 1;
    }
  }
  return fewest[full] === Infinity ? -1 : fewest[full];
}
`,
  },
  explanation: `With at most 14 skills, a set of skills fits in one number: bit \`s\` is on when skill \`s\` is covered. A volunteer becomes a number too, and the skills a team covers between them is the **or** of their numbers. "Every skill" is the number with all 14 bits on, $2^{14} - 1$.

Now the question is a table over those numbers. Let \`fewest[m]\` be the fewest volunteers whose skills, together, are exactly the set \`m\`. Start with \`fewest[0] = 0\`, the empty team. From each set \`m\` that some team reaches, adding volunteer \`v\` reaches \`m | v\` with one more person. Because \`m | v\` is never smaller than \`m\` as a number, going through the sets in increasing order finishes every cell before it is read, the same invariant as the stall allocation table in this chapter. The answer is the cell for the full set, or \`-1\` if no team reaches it.

There are $2^s$ sets and each tries every volunteer: $O(2^s \\cdot n)$, about 650,000 steps for 14 skills and 40 volunteers. Trying teams of every size instead means up to $2^{40}$, a trillion, teams; even stopping at the first size that works, teams of 8 from 40 people are 77 million.

Greedily picking the volunteer who adds the most new skills is a well-known trap: it can finish with more people than needed. And volunteers with identical skills can be merged before the table is filled, which changes nothing but the speed.`,
  best: "O(2^s · n)",
  examples: [make(4, [[0, 1], [1, 2], [2, 3], [0], [3]]), make(3, [[0], [1]]), make(5, [[0, 1, 2], [0, 3], [1, 4], [2, 3, 4]])],
  tests: [
    make(1, []),
    make(1, [[]]),
    make(1, [[0]]),
    make(2, [[0], [1], [0, 1]]),
    make(3, [[0, 1], [1, 2], [0, 2]]),
    make(6, [[0, 1, 2, 3], [0, 4], [1, 5], [4, 5]]),
    make(6, [[0, 1, 2], [3, 4, 5], [0, 3], [1, 4], [2, 5]]),
    make(14, Array.from({ length: 14 }, (_, s) => [s])),
    make(14, Array.from({ length: 14 }, (_, s) => [s, (s + 1) % 14])),
    make(14, Array.from({ length: 40 }, (_, k) => [k % 14, (k * 3) % 14, (k * 5 + 1) % 14].filter((s, i, a) => a.indexOf(s) === i))),
    make(10, [[0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 7], [3, 4, 5, 8], [6, 9], [7, 8, 9]]),
    ...generate(1521, 20, (r, i) => {
      const skills = r.int(1, i < 10 ? 5 : 10);
      return [skills, randomVolunteers(r, skills, r.int(0, i < 10 ? 6 : 20), 4)] as Args;
    }, solve),
    ...generate(1522, 8, (r) => {
      const skills = r.int(10, 14);
      return [skills, randomVolunteers(r, skills, r.int(25, 40), 2)] as Args;
    }, solve),
    ...generate(1523, 6, (r) => [14, randomVolunteers(r, 14, 40, r.int(3, 5))] as Args, solve),
  ],
  hints: [
    "With at most 14 skills, a set of skills fits in one whole number, one bit per skill. What does combining two volunteers' skills look like then?",
    "Let fewest[m] be the fewest volunteers whose skills together make exactly the set m. How do you get from one set to bigger ones?",
    "Start from fewest[0] = 0 and go through the sets in increasing order; from each reachable set m, every volunteer v leads to m | v with one more person.",
  ],
  limitMs: 4000,
  tags: ["bitmask", "subsets"],
};
