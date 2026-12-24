import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Is the number written `a` bigger than the number written `b`? Neither has a leading zero. */
function bigger(a: string, b: string): boolean {
  return a.length !== b.length ? a.length > b.length : a > b;
}

/** Reference: choose the next piece, never shorter than the last, and only if the rest is long enough to beat it. */
function solve(digits: string): string[][] {
  const n = digits.length;
  const splits: string[][] = [];
  const pieces: string[] = [];
  const split = (start: number) => {
    if (start === n) {
      if (pieces.length >= 2) splits.push([...pieces]);
      return;
    }
    const last = pieces.length > 0 ? pieces[pieces.length - 1] : "";
    for (let end = start + Math.max(1, last.length); end <= n; end++) {
      const piece = digits.slice(start, end);
      if (piece.length > 1 && piece[0] === "0") break;
      if (last !== "" && !bigger(piece, last)) continue;
      if (end < n && n - end < piece.length) continue;
      pieces.push(piece);
      split(end);
      pieces.pop();
    }
  };
  split(0);
  return splits;
}

const make = (digits: string) => ({ args: [digits], expected: solve(digits) });

export const problem: Problem = {
  id: "rising-catalogue-numbers",
  title: "Catalogue Numbers Without Commas",
  pattern: "12-backtracking",
  difficulty: "Medium",
  summary: "List every way to split a run of digits into strictly increasing numbers.",
  statement: `A stamp dealer's price list printed the catalogue numbers of one lot without any commas, as the string \`digits\`. She remembers three things: the lot held **two or more** stamps, their numbers were listed in **strictly increasing** order, and no number starts with a \`0\` unless it is the number \`0\` itself.

Return every way to split \`digits\` into such a list. Give each split as a list of its pieces, as strings, in order; the splits themselves may come in any order. If there is no way, return an empty list.

For example, \`"1234"\` can be read as \`1, 2, 3, 4\` or \`1, 2, 34\` or \`1, 234\` or \`12, 34\`, but not as \`12, 3, 4\`, which does not increase, nor as \`1234\` alone, which is a single stamp.

**Constraints:** \`1 <= len(digits) <= 15\`, and \`digits\` contains only the characters \`0\` to \`9\`.`,
  params: ["digits"],
  entry: { python: "rising_splits", javascript: "risingSplits" },
  starter: {
    python: `def rising_splits(digits):
    # Return every split of digits into two or more strictly increasing numbers, as lists of strings.
    pass
`,
    javascript: `function risingSplits(digits) {
  // Return every split of digits into two or more strictly increasing numbers, as arrays of strings.
}
`,
  },
  solution: {
    python: `def rising_splits(digits):
    n = len(digits)
    splits, pieces = [], []

    def bigger(a, b):                # neither has a leading zero, so length decides first
        return len(a) > len(b) if len(a) != len(b) else a > b

    def split(start):
        if start == n:
            if len(pieces) >= 2:
                splits.append(pieces[:])
            return
        last = pieces[-1] if pieces else ""
        for end in range(start + max(1, len(last)), n + 1):
            piece = digits[start:end]
            if len(piece) > 1 and piece[0] == "0":
                break                    # every longer piece has the same leading zero
            if last and not bigger(piece, last):
                continue
            if end < n and n - end < len(piece):
                continue                 # what is left is too short to beat this piece
            pieces.append(piece)
            split(end)
            pieces.pop()

    split(0)
    return splits
`,
    javascript: `function risingSplits(digits) {
  const n = digits.length;
  const splits = [];
  const pieces = [];
  // Neither has a leading zero, so the longer one is bigger; equal lengths compare as text.
  const bigger = (a, b) => (a.length !== b.length ? a.length > b.length : a > b);
  const split = (start) => {
    if (start === n) {
      if (pieces.length >= 2) splits.push([...pieces]);
      return;
    }
    const last = pieces.length > 0 ? pieces[pieces.length - 1] : "";
    for (let end = start + Math.max(1, last.length); end <= n; end++) {
      const piece = digits.slice(start, end);
      if (piece.length > 1 && piece[0] === "0") break;      // every longer piece has the same leading zero
      if (last !== "" && !bigger(piece, last)) continue;
      if (end < n && n - end < piece.length) continue;      // what is left is too short to beat this piece
      pieces.push(piece);
      split(end);
      pieces.pop();
    }
  };
  split(0);
  return splits;
}
`,
  },
  explanation: `Backtrack over the pieces from left to right. A choice is where the next piece ends; you are done when the digits run out with at least two pieces; and there are three good reasons to give up early.

1. **A piece may not start with 0** unless it is exactly \`0\`. Every longer piece from the same place starts with that same 0, so once one is rejected the loop can \`break\`.
2. **A piece is never shorter than the one before.** Numbers without leading zeros compare by length first, so a shorter piece is a smaller number. Start the loop at the previous piece's length instead of 1.
3. **The rest must be able to beat this piece.** If fewer digits remain than this piece has, whatever follows is smaller; skip it, unless the piece reaches the end.

The same length rule gives a neat comparison: two pieces without leading zeros compare by length, then as text. Converting to numbers also works for 15 digits, but comparing strings never loses precision.

Trying every way to cut $n$ digits is $2^{n-1}$ cuttings, each checked in $O(n)$. The rules above make the search visit far fewer, because each piece is at least as long as the last and pieces quickly become too long to fit. Each split found is copied in $O(n)$.

The two classic slips are recording \`pieces\` itself instead of a copy, so every recorded split ends up empty, and forgetting that the whole string on its own is not an answer.`,
  best: "O(n · 2^n)",
  examples: [make("1234"), make("10203"), make("100")],
  tests: [
    make("7"),
    make("0"),
    make("00"),
    make("01"),
    make("10"),
    make("12"),
    make("21"),
    make("11"),
    make("000000"),
    make("0123"),
    make("99100"),
    make("123456789"),
    make("1234567891011"),
    make("123456789012345"),
    make("111111111111111"),
    make("987654321"),
    make("100100100100100"),
    make("909192939495"),
    ...generate(1211, 30, (r, i) => {
      const n = r.int(2, i < 12 ? 7 : 15);
      const letters = i % 3 === 0 ? "0123" : i % 3 === 1 ? "123456789" : "0123456789";
      return [r.word(n, letters)] as [string];
    }, solve),
    ...generate(1212, 6, (r) => {
      let s = "";
      let x = r.int(1, 30);
      while (s.length < 15) {
        s += String(x);
        x += r.int(1, 15);
      }
      return [s.slice(0, r.int(8, 15))] as [string];
    }, solve),
  ],
  compare: "unordered",
  hints: [
    "Build the list one piece at a time: try every place the next piece could end, recurse on the rest, then take the piece back off.",
    "Two numbers without leading zeros compare by length first. What does that say about how long the next piece must be?",
    "Give up on a piece that starts with 0 (unless it is \"0\"), that is not bigger than the last one, or that leaves too few digits for anything bigger to follow.",
  ],
  limitMs: 4000,
  tags: ["backtracking", "strings"],
};
