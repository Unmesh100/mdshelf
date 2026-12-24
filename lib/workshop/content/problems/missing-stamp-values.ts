import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: grow the run of payable amounts 1..covered; when a gap appears, add a stamp worth covered + 1. */
function solve(stamps: number[], target: number): number {
  const sorted = [...stamps].sort((a, b) => a - b);
  let covered = 0;
  let added = 0;
  let i = 0;
  while (covered < target) {
    if (i < sorted.length && sorted[i] <= covered + 1) {
      covered += sorted[i];
      i++;
    } else {
      covered += covered + 1;
      added++;
    }
  }
  return added;
}

type Args = [number[], number];
const make = (stamps: number[], target: number) => ({ args: [stamps, target], expected: solve(stamps, target) });

export const problem: Problem = {
  id: "missing-stamp-values",
  title: "Stamps for Every Postage",
  pattern: "14-greedy-choices",
  difficulty: "Hard",
  summary: "Add the fewest stamps so that every postage from 1 up to a target can be paid exactly.",
  statement: `A post office counter keeps a sheet of stamps whose values, in pence, are in \`stamps\`. Each stamp can be used at most once, and a postage is paid exactly with any group of them: with stamps worth 1, 2 and 5, a postage of 8 is 1 + 2 + 5, but 4 cannot be paid.

The postmaster wants every postage from 1p up to \`target\`p to be payable from the sheet. She can order extra stamps from the printer, of any whole-penny values she likes. Return the fewest extra stamps she needs.

**Constraints:** \`0 <= len(stamps) <= 100,000\`, \`1 <= stamps[i] <= 1,000,000,000\`, and \`1 <= target <= 1,000,000,000\`.`,
  params: ["stamps", "target"],
  entry: { python: "fewest_extra_stamps", javascript: "fewestExtraStamps" },
  starter: {
    python: `def fewest_extra_stamps(stamps, target):
    # Return the fewest extra stamps so every postage from 1 to target can be paid exactly.
    pass
`,
    javascript: `function fewestExtraStamps(stamps, target) {
  // Return the fewest extra stamps so every postage from 1 to target can be paid exactly.
}
`,
  },
  solution: {
    python: `def fewest_extra_stamps(stamps, target):
    stamps = sorted(stamps)
    covered = 0          # every postage from 1 to covered can be paid
    added = i = 0
    while covered < target:
        if i < len(stamps) and stamps[i] <= covered + 1:
            covered += stamps[i]          # the run stays unbroken and grows
            i += 1
        else:
            covered += covered + 1        # order a stamp worth covered + 1, the most useful one
            added += 1
    return added
`,
    javascript: `function fewestExtraStamps(stamps, target) {
  const sorted = [...stamps].sort((a, b) => a - b);
  let covered = 0;     // every postage from 1 to covered can be paid
  let added = 0;
  let i = 0;
  while (covered < target) {
    if (i < sorted.length && sorted[i] <= covered + 1) {
      covered += sorted[i];               // the run stays unbroken and grows
      i++;
    } else {
      covered += covered + 1;             // order a stamp worth covered + 1, the most useful one
      added++;
    }
  }
  return added;
}
`,
  },
  explanation: `Keep one number, \`covered\`: every postage from 1 to \`covered\` can be paid with the stamps considered so far. Take the stamps from cheapest to dearest.

- If the next stamp is worth at most \`covered + 1\`, adding it keeps the run unbroken: every postage up to \`covered\` could already be paid, and each one from the stamp's value to \`covered + stamp\` is the stamp plus one of those. So \`covered\` grows by the stamp's value.
- If the next stamp is worth more, then \`covered + 1\` can never be paid: every remaining stamp is too dear on its own, and the stamps already taken add up to exactly \`covered\`. Some new stamp worth at most \`covered + 1\` must be ordered. Order exactly \`covered + 1\`, which stretches the run furthest, to \`2 × covered + 1\`.

Ordering the largest stamp that does not leave a gap is a *staying ahead* argument. After each order, the greedy run reaches at least as far as the run of any other plan with the same number of orders, because a smaller stamp could only stretch it less, and a larger one would leave \`covered + 1\` unpayable. So no plan reaches \`target\` with fewer orders.

Sorting costs $O(n \\log n)$; the loop then takes each stamp once and orders at most about 30 stamps, because each order at least doubles \`covered\`. Listing every payable postage instead, as a table of subset sums, needs a cell for every amount up to the target, a billion of them here.

Watch the sizes: \`covered\` can grow past the target to about the total of all the stamps, which reaches $10^{14}$, beyond 32 bits but well inside JavaScript's exact range.`,
  best: "O(n log n)",
  examples: [make([1, 2, 6, 25], 40), make([], 7), make([1, 1, 3, 5], 10)],
  tests: [
    make([], 1),
    make([1], 1),
    make([2], 1),
    make([1000000000], 1000000000),
    make([], 1000000000),
    make([1, 1, 1, 1, 1, 1, 1], 7),
    make([1, 1, 1, 1, 1, 1, 1], 8),
    make([5, 5, 5, 5, 5], 25),
    make([1, 2, 4, 8, 16, 32, 64], 127),
    make([1, 2, 4, 8, 16, 32, 64], 128),
    make([3, 7, 9], 3),
    make([100, 200, 300], 5),
    ...generate(1421, 24, (r, i) => {
      const target = r.int(1, i < 12 ? 20 : 2000);
      return [r.ints(r.int(0, i < 12 ? 5 : 40), 1, Math.max(1, Math.floor(target / (i % 2 === 0 ? 2 : 6)))), target] as Args;
    }, solve),
    ...generate(1422, 6, (r) => {
      const n = r.int(1000, 8000);
      return [r.ints(n, 1, r.int(10, 100000)), r.int(1, 1000000000)] as Args;
    }, solve),
    ...generate(1423, 3, (r, i) => {
      // Stamps that grow steadily, so the run is extended by almost every one of them, in a shuffled order.
      const stamps = Array.from({ length: 50000 }, (_, k) => r.int(1, 2 + k * (i + 1)));
      return [r.shuffle(stamps), r.int(500000000, 1000000000)] as Args;
    }, solve),
  ],
  hints: [
    "Suppose every postage from 1 to some amount c can already be paid. Which stamps keep that run of payable amounts unbroken?",
    "Look at the stamps from cheapest to dearest. A stamp worth at most c + 1 extends the run to c + stamp. What if the next stamp is worth more than c + 1?",
    "When there is a gap at c + 1, a new stamp is unavoidable, and the most useful one is worth exactly c + 1: it doubles the run.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7919) % (i + 3)) + 1), 1000000000]`,
  tags: ["staying ahead"],
};
