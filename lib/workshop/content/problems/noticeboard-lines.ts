import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

/** Reference: best[i] is the cheapest layout of words i onwards; the first line ends at some word j. */
function solve(words: string[], width: number): number {
  const n = words.length;
  const best = new Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let top = Infinity;
    let used = -1;
    for (let j = i; j < n; j++) {
      used += words[j].length + 1;
      if (used > width) break;
      top = Math.min(top, j === n - 1 ? 0 : (width - used) ** 2 + best[j + 1]);
    }
    best[i] = top;
  }
  return best[0];
}

type Args = [string[], number];
const make = (words: string[], width: number) => ({ args: [words, width], expected: solve(words, width) });

/** Words whose lengths follow English roughly: mostly short, a few long. */
function randomWords(r: Rng, n: number, width: number): string[] {
  return Array.from({ length: n }, () => r.word(Math.min(width, r.next() < 0.8 ? r.int(1, 6) : r.int(1, 12))));
}

export const problem: Problem = {
  id: "noticeboard-lines",
  title: "Tidy Lines on the Noticeboard",
  pattern: "13-dynamic-programming",
  difficulty: "Medium",
  summary: "Break a notice into lines so that the squared gaps at the line ends add up to as little as possible.",
  statement: `The village noticeboard prints notices in a fixed-width font, \`width\` characters to a line. The words of a notice are in \`words\`, in order, and they must stay in that order.

Each line holds one or more whole words separated by single spaces, and its length, letters plus spaces, may not exceed \`width\`. A line's **gap** is \`width\` minus its length.

Ragged lines look untidy, so each line costs the **square** of its gap, except the **last** line, which costs nothing. Return the smallest possible total cost. With no words, return \`0\`.

**Constraints:** \`0 <= len(words) <= 40,000\`, \`1 <= width <= 80\`, and every word has from 1 to \`width\` lowercase letters.`,
  params: ["words", "width"],
  entry: { python: "tidiest_layout", javascript: "tidiestLayout" },
  starter: {
    python: `def tidiest_layout(words, width):
    # Return the smallest total of squared gaps over every line except the last.
    pass
`,
    javascript: `function tidiestLayout(words, width) {
  // Return the smallest total of squared gaps over every line except the last.
}
`,
  },
  solution: {
    python: `def tidiest_layout(words, width):
    n = len(words)
    best = [0] * (n + 1)              # best[i]: the cheapest layout of words[i:]
    for i in range(n - 1, -1, -1):
        top = float("inf")
        used = -1
        for j in range(i, n):         # the line starting at word i ends at word j
            used += len(words[j]) + 1
            if used > width:
                break                 # longer lines only get longer
            cost = 0 if j == n - 1 else (width - used) ** 2 + best[j + 1]
            top = min(top, cost)
        best[i] = top
    return best[0]
`,
    javascript: `function tidiestLayout(words, width) {
  const n = words.length;
  const best = new Array(n + 1).fill(0);  // best[i]: the cheapest layout of words i onwards
  for (let i = n - 1; i >= 0; i--) {
    let top = Infinity;
    let used = -1;
    for (let j = i; j < n; j++) {         // the line starting at word i ends at word j
      used += words[j].length + 1;
      if (used > width) break;            // longer lines only get longer
      const cost = j === n - 1 ? 0 : (width - used) ** 2 + best[j + 1];
      top = Math.min(top, cost);
    }
    best[i] = top;
  }
  return best[0];
}
`,
  },
  explanation: `Filling each line as full as it will go is the obvious method, and it is wrong. For "the choir meets in the church hall every tuesday" at width 12 it costs 59, because it leaves "every" alone on a line with a gap of 7; the best layout costs 33. A short gap now can force a huge one later, and squares punish huge gaps.

Look at the first decision instead: where the first line ends. If it ends at word \`j\`, the rest is the same problem for the words after \`j\`, and it must be laid out as cheaply as possible. So with $best_i$ the cheapest layout of the words from \`i\` onwards,

$$best_i = \\min_{j} \\left( gap(i, j)^2 + best_{j+1} \\right)$$

over every \`j\` whose line fits, with the cost counted as 0 when \`j\` is the last word, and $best_n = 0$. Fill the table from the end backwards, so every cell read is final.

The inner loop stops as soon as the line overflows, and a line of \`width\` characters holds at most about \`width / 2\` words. So the work is $O(n \\cdot w)$ for $n$ words and width $w$, instead of the $2^{n-1}$ ways to place line breaks. Without the \`break\`, the inner loop would run to the end of the notice every time, $O(n^2)$, which for 40,000 words is 800 million steps.

Keep the running line length as you extend the line, rather than adding the words up again for every \`j\`, and remember that the spaces count: a line of $k$ words has $k - 1$ of them.`,
  best: "O(n · w)",
  examples: [
    make("the choir meets in the church hall every tuesday".split(" "), 12),
    make("tea and cake".split(" "), 8),
    make([], 10),
  ],
  tests: [
    make(["a"], 1),
    make(["a", "b"], 1),
    make(["a", "b", "c"], 3),
    make(["abc", "de"], 6),
    make(["abc", "de"], 5),
    make(["abc", "de"], 4),
    make("bring old books to the library on monday please".split(" "), 9),
    make("bring old books to the library on monday please".split(" "), 18),
    make("a big jumble sale at the village hall today".split(" "), 7),
    make("plant sale at noon all proceeds to the school roof".split(" "), 13),
    make(Array.from({ length: 30 }, () => "x"), 1),
    make(Array.from({ length: 30 }, () => "abcdefghij"), 80),
    ...generate(1311, 24, (r, i) => {
      const width = r.int(6, i < 12 ? 14 : 40);
      return [randomWords(r, r.int(0, i < 12 ? 10 : 60), width), width] as Args;
    }, solve),
    ...generate(1312, 6, (r) => {
      const width = r.int(20, 80);
      return [randomWords(r, r.int(500, 3000), width), width] as Args;
    }, solve),
    ...generate(1313, 3, (r, i) => [randomWords(r, 40000, 80), [80, 72, 64][i]] as Args, solve),
  ],
  hints: [
    "Filling each line greedily is not optimal. Try \"the choir meets in the church hall every tuesday\" at width 12.",
    "Decide where the first line ends. Whatever you choose, the remaining words form the same problem again, starting further along.",
    "Let best[i] be the cheapest layout of words i onwards, fill it from the end, and stop extending a line as soon as it is too long.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => "abcdefgh".slice(0, (i * 7) % 8 + 1)), 60]`,
  tags: ["line breaking"],
};
