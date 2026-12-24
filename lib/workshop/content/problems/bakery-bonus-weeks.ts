import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a fixed window that adds the day entering and drops the day leaving. */
function solve(sales: number[], k: number, goal: number): number {
  if (k > sales.length) return 0;
  let total = 0;
  for (let i = 0; i < k; i++) total += sales[i];
  let count = total >= goal ? 1 : 0;
  for (let i = k; i < sales.length; i++) {
    total += sales[i] - sales[i - k];
    if (total >= goal) count++;
  }
  return count;
}

const ex = (sales: number[], k: number, goal: number) => ({ args: [sales, k, goal], expected: solve(sales, k, goal) });

export const problem: Problem = {
  id: "bakery-bonus-weeks",
  title: "Runs Worth a Bonus",
  pattern: "02-sliding-windows",
  difficulty: "Easy",
  summary: "Count the runs of k consecutive days whose total sales reach the goal.",
  statement: `A bakery writes down how many loaves it sold each day in \`sales\`. The owner pays the team a bonus for every run of \`k\` consecutive days in which they sold at least \`goal\` loaves in total.

Runs may overlap: days 0 to 6 and days 1 to 7 are two different runs, and each can earn its own bonus. Return the number of runs that earn a bonus. If there are fewer than \`k\` days, there are no runs, so return \`0\`.

**Constraints:** \`0 <= len(sales) <= 200,000\`, \`1 <= k <= 200,000\`, each day's sales are a whole number from 0 to 10,000, and \`0 <= goal <= 2,000,000,000\`.`,
  params: ["sales", "k", "goal"],
  entry: { python: "bonus_runs", javascript: "bonusRuns" },
  starter: {
    python: `def bonus_runs(sales, k, goal):
    # Return how many runs of k consecutive days sold at least \`goal\` loaves in total.
    pass
`,
    javascript: `function bonusRuns(sales, k, goal) {
  // Return how many runs of k consecutive days sold at least \`goal\` loaves in total.
}
`,
  },
  solution: {
    python: `def bonus_runs(sales, k, goal):
    if k > len(sales):
        return 0
    total = sum(sales[:k])                  # the first run: days 0 to k - 1
    count = 1 if total >= goal else 0
    for i in range(k, len(sales)):
        total += sales[i] - sales[i - k]    # day i enters, day i - k leaves
        if total >= goal:
            count += 1
    return count
`,
    javascript: `function bonusRuns(sales, k, goal) {
  if (k > sales.length) return 0;
  let total = 0;
  for (let i = 0; i < k; i++) total += sales[i];  // the first run: days 0 to k - 1
  let count = total >= goal ? 1 : 0;
  for (let i = k; i < sales.length; i++) {
    total += sales[i] - sales[i - k];             // day i enters, day i - k leaves
    if (total >= goal) count++;
  }
  return count;
}
`,
  },
  explanation: `This is a fixed window. Add up the first \`k\` days once. To move the window one day on, add the day that enters on the right and subtract the day that leaves on the left; everything in between is unchanged, so there is no need to add it up again. Check the total against \`goal\` after every move.

The invariant is that \`total\` is always the sum of the \`k\` days ending at the current day, so each check looks at exactly one run, and every run is checked once.

There are $n - k + 1$ runs. Adding each one up from scratch costs $k$ steps, so $O(n \\cdot k)$: with 90,000 days and runs of 45,000, that is about two billion additions. The sliding total costs two steps per day whatever \`k\` is: $O(n)$ time and $O(1)$ extra space.

Watch the case \`k > len(sales)\`. In Python, \`sum(sales[:k])\` quietly adds up the whole list, which is fewer than \`k\` days, and the code would then report a run that does not exist.`,
  best: "O(n)",
  examples: [ex([120, 80, 150, 90, 200, 60], 3, 350), ex([5, 5], 3, 0), ex([0, 0, 0], 1, 0)],
  tests: [
    ex([], 1, 0),
    ex([], 3, 5),
    ex([7], 1, 7),
    ex([7], 1, 8),
    ex([10000, 10000, 10000], 3, 30000),
    ex([10000, 10000, 10000], 3, 30001),
    ex([3, 3, 3, 3, 3], 2, 6),
    ex([1, 2, 3, 4, 5], 5, 15),
    ex([1, 2, 3, 4, 5], 6, 0),
    ex([0, 0, 9, 0, 0], 2, 9),
    ...generate(1301, 20, (r) => {
      const sales = r.ints(r.int(0, 12), 0, 20);
      const k = r.int(1, 8);
      return [sales, k, r.int(0, 20 * k)] as [number[], number, number];
    }, solve),
    ...generate(1302, 20, (r) => {
      const sales = r.ints(r.int(1, 600), 0, 10000);
      const k = r.int(1, sales.length + 2);
      return [sales, k, k * 5000 + r.int(-3000, 3000) * Math.ceil(Math.sqrt(k))] as [number[], number, number];
    }, solve),
    ...generate(1303, 3, (r, i) => {
      const k = [30000, 45000, 60000][i];
      const sales = r.ints(90000, 0, 999);
      return [sales, k, k * 500 + r.int(-20000, 20000)] as [number[], number, number];
    }, solve),
  ],
  hints: [
    "Adding up every run from scratch repeats almost all of the work. How do two neighbouring runs differ?",
    "When the run moves one day on, exactly one day enters and one day leaves.",
    "Keep a running total of the current run: add the new day, subtract the day k places back, and count each total that reaches the goal.",
  ],
  limitMs: 3000,
  growth: `(n) => {
  const k = Math.max(1, Math.floor(n / 2));
  return [Array.from({ length: n }, (_, i) => (i * 37) % 1000), k, k * 500];
}`,
  tags: ["sliding window"],
};
