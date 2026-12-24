import { generate } from "../../rng";
import type { Problem } from "../../types";

/** How many bunches of `size` neighbouring open tulips can be cut on `day`, taking each as early as possible. */
function bunchesBy(bloom: number[], day: number, size: number): number {
  let made = 0;
  let run = 0;
  for (const b of bloom) {
    if (b <= day) {
      run++;
      if (run === size) {
        made++;
        run = 0;
      }
    } else run = 0;
  }
  return made;
}

/** Reference: binary search on the day. */
function solve(bloom: number[], bunches: number, size: number): number {
  if (bunches * size > bloom.length) return -1;
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bloom) {
    lo = Math.min(lo, b);
    hi = Math.max(hi, b);
  }
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (bunchesBy(bloom, mid, size) >= bunches) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

const c = (bloom: number[], bunches: number, size: number) => ({ args: [bloom, bunches, size], expected: solve(bloom, bunches, size) });

export const problem: Problem = {
  id: "earliest-tulip-bunches",
  title: "The First Day for Tulip Bunches",
  pattern: "06-binary-search",
  difficulty: "Medium",
  summary: "Find the earliest day on which enough neighbouring tulips are open to cut every bunch the florist needs.",
  statement: `A flower farm grows tulips in a single row. Tulip \`i\` opens on day \`bloom[i]\` and stays open from then on.

A florist needs \`bunches\` bunches, each made of exactly \`size\` tulips that stand **next to each other** in the row. A tulip can go into only one bunch, and only open tulips can be cut.

Return the earliest day on which she can cut all the bunches she needs. If the row has too few tulips, however long she waits, return \`-1\`.

**Constraints:** \`1 <= len(bloom) <= 100,000\`, each \`bloom[i]\` is from 1 to 1,000,000,000, and \`bunches\` and \`size\` are from 1 to 100,000.`,
  params: ["bloom", "bunches", "size"],
  entry: { python: "earliest_day", javascript: "earliestDay" },
  starter: {
    python: `def earliest_day(bloom, bunches, size):
    # Return the earliest day with enough neighbouring open tulips for every bunch, or -1.
    pass
`,
    javascript: `function earliestDay(bloom, bunches, size) {
  // Return the earliest day with enough neighbouring open tulips for every bunch, or -1.
}
`,
  },
  solution: {
    python: `def earliest_day(bloom, bunches, size):
    if bunches * size > len(bloom):
        return -1

    def enough_by(day):
        made = run = 0
        for b in bloom:
            if b <= day:
                run += 1
                if run == size:          # cut a bunch here and start a new run
                    made += 1
                    run = 0
            else:
                run = 0                  # a closed tulip breaks the run
        return made >= bunches

    lo, hi = min(bloom), max(bloom)      # by the last bloom day every tulip is open
    while lo < hi:
        mid = (lo + hi) // 2
        if enough_by(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo
`,
    javascript: `function earliestDay(bloom, bunches, size) {
  if (bunches * size > bloom.length) return -1;
  const enoughBy = (day) => {
    let made = 0;
    let run = 0;
    for (const b of bloom) {
      if (b <= day) {
        run++;
        if (run === size) {              // cut a bunch here and start a new run
          made++;
          run = 0;
        }
      } else run = 0;                    // a closed tulip breaks the run
    }
    return made >= bunches;
  };
  let lo = Infinity;
  let hi = -Infinity;
  for (const b of bloom) {
    lo = Math.min(lo, b);
    hi = Math.max(hi, b);                // by the last bloom day every tulip is open
  }
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (enoughBy(mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}
`,
  },
  explanation: `This is a search over *answers*, the days, not over the row.

For one given day, you can count the bunches in a single pass. Walk along the row, counting open tulips in a row; when the count reaches \`size\`, cut a bunch and start counting again from zero, and a closed tulip resets the count. Cutting a bunch as early as you can never hurts, because it leaves the most row for the bunches still to come.

A later day never opens fewer tulips, so it never allows fewer bunches. The question "can she cut them all on day \`d\`?" therefore reads *no, no, …, yes, yes*, and binary search finds the first *yes*. The range runs from the first bloom day to the last; on the last day every tulip is open, which works exactly when \`bunches * size\` tulips exist at all. Check that first and return \`-1\` if not.

The range is at most a billion days, so about 30 checks of $n$ tulips each: $O(n \\log D)$ for a range of $D$ days. Trying every bloom day in order and checking each costs $O(n^2)$, ten billion steps for 100,000 tulips.

The pitfall is the check. Counting all open tulips, or adding up runs without resetting at a closed tulip, says *yes* to bunches whose tulips are not next to each other.`,
  best: "O(n log D)",
  examples: [c([3, 9, 2, 6, 1, 7, 4, 8], 2, 2), c([5, 5, 5], 1, 3), c([1, 2, 3], 2, 2)],
  tests: [
    c([1], 1, 1),
    c([1], 1, 2),
    c([4, 4, 4, 4], 2, 2),
    c([1000000000, 1], 1, 1),
    c([1000000000, 1], 1, 2),
    c([5, 1, 5], 1, 2),
    c([10, 1, 10, 1, 10], 3, 1),
    c([2, 1, 2, 1], 1, 4),
    c([7, 7, 7, 7, 7, 7], 3, 2),
    c([1, 9, 1, 9, 1, 9, 1], 2, 2),
    ...generate(621, 20, (r) => {
      const n = r.int(1, 12);
      return [r.ints(n, 1, 15), r.int(1, 4), r.int(1, 4)] as [number[], number, number];
    }, solve),
    ...generate(622, 20, (r) => {
      const n = r.int(1, 600);
      const size = r.int(1, 8);
      const bunches = r.int(1, Math.max(1, Math.floor((n * 1.1) / size)));
      return [r.ints(n, 1, r.pick([50, 100000, 1000000000])), bunches, size] as [number[], number, number];
    }, solve),
    ...generate(623, 3, (r, i) => {
      const n = 60000;
      const size = [1, 3, 7][i];
      const bunches = Math.floor((n * [1, 0.9, 0.7][i]) / size);
      return [r.ints(n, 1, 100000), bunches, size] as [number[], number, number];
    }, solve),
  ],
  hints: [
    "If you fix the day, can you count in one pass how many bunches can be cut?",
    "Does waiting longer ever make the count smaller? Then the days form a row of no, no, ..., yes, yes.",
    "Binary search the days between the first and the last bloom, after returning -1 when `bunches * size` is more than the row holds.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7919) % 100000) + 1), Math.max(1, Math.floor(n / 4)), 3]`,
  tags: ["binary search on the answer"],
};
