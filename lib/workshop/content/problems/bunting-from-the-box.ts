import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: place flags one position at a time, choosing by colour, never repeating the last colour. */
function solve(flags: string): string[] {
  const left = new Map<string, number>();
  for (const flag of flags) left.set(flag, (left.get(flag) ?? 0) + 1);
  const colours = [...left.keys()].sort();
  const buntings: string[] = [];
  const row: string[] = [];
  const place = () => {
    if (row.length === flags.length) {
      buntings.push(row.join(""));
      return;
    }
    const last = row.length > 0 ? row[row.length - 1] : "";
    for (const colour of colours) {
      if (colour === last || left.get(colour) === 0) continue;
      left.set(colour, left.get(colour)! - 1);
      row.push(colour);
      place();
      row.pop();
      left.set(colour, left.get(colour)! + 1);
    }
  };
  place();
  return buntings;
}

const make = (flags: string) => ({ args: [flags], expected: solve(flags) });

export const problem: Problem = {
  id: "bunting-from-the-box",
  title: "Bunting From the Box",
  pattern: "12-backtracking",
  difficulty: "Easy",
  summary: "List every way to sew a box of coloured flags into bunting with no two neighbours alike.",
  statement: `The village fete has a box of triangular flags, written as the string \`flags\`, one capital letter per flag for its colour: \`"RRGB"\` is two red flags, a green one and a blue one.

Every flag in the box must be sewn, in a row, onto one length of bunting, and no two **neighbouring** flags may be the same colour.

Flags of the same colour look identical, so two buntings differ only if some position has a different colour. Return every different bunting, each as a string of letters, in any order. If it cannot be done, return an empty list. An empty box makes exactly one bunting, the empty one: \`[""]\`.

**Constraints:** \`0 <= len(flags) <= 10\`, and \`flags\` uses at most 4 different capital letters.`,
  params: ["flags"],
  entry: { python: "all_buntings", javascript: "allBuntings" },
  starter: {
    python: `def all_buntings(flags):
    # Return every different row of all the flags with no two neighbours the same colour.
    pass
`,
    javascript: `function allBuntings(flags) {
  // Return every different row of all the flags with no two neighbours the same colour.
}
`,
  },
  solution: {
    python: `def all_buntings(flags):
    left = {}
    for flag in flags:
        left[flag] = left.get(flag, 0) + 1
    colours = sorted(left)
    buntings, row = [], []

    def place():
        if len(row) == len(flags):
            buntings.append("".join(row))
            return
        last = row[-1] if row else None
        for colour in colours:
            if colour == last or left[colour] == 0:
                continue                 # same as its neighbour, or none of this colour left
            left[colour] -= 1            # choose
            row.append(colour)
            place()                      # explore
            row.pop()                    # unchoose, in reverse order
            left[colour] += 1

    place()
    return buntings
`,
    javascript: `function allBuntings(flags) {
  const left = new Map();
  for (const flag of flags) left.set(flag, (left.get(flag) ?? 0) + 1);
  const colours = [...left.keys()].sort();
  const buntings = [];
  const row = [];
  const place = () => {
    if (row.length === flags.length) {
      buntings.push(row.join(""));
      return;
    }
    const last = row.length > 0 ? row[row.length - 1] : null;
    for (const colour of colours) {
      if (colour === last || left.get(colour) === 0) continue; // same as its neighbour, or none left
      left.set(colour, left.get(colour) - 1);                 // choose
      row.push(colour);
      place();                                                // explore
      row.pop();                                              // unchoose, in reverse order
      left.set(colour, left.get(colour) + 1);
    }
  };
  place();
  return buntings;
}
`,
  },
  explanation: `Build the bunting one position at a time. A choice is the colour of the next flag; you are done when every flag is used; you give up on a colour that matches the flag just sewn, or that has run out.

Choose by **colour**, not by individual flag. Count how many flags of each colour are left and, at each position, try each colour that still has flags. Two red flags are then never told apart, so no bunting can be built twice and there is nothing to remove afterwards. Choosing by flag instead, with a set to throw away repeats, does the work of every arrangement of the individual flags: $10! = 3{,}628{,}800$ for a box of ten.

The neighbour rule is checked the moment a flag is placed, so a branch that starts with two reds is cut off at once instead of being built to the end and rejected. Every branch the search keeps is still a valid start, which is the whole point of backtracking: work in proportion to the partial answers that can still succeed.

Each choice changes two things, the count and the row, and the undo must restore both.

Every call works on the start of some distinct row of the flags, so the search makes at most $n \\cdot M$ calls, where $M = n! / (c_1! \\, c_2! \\cdots)$ is the number of distinct rows for colour counts $c_1, c_2, \\ldots$; when most rows are valid, that is about the size of the answer itself. One more quick test is worth knowing: if one colour has more than half the flags, rounded up, no bunting exists at all.`,
  best: "O(n · M)",
  examples: [make("RRGB"), make("AAAB"), make("ABA")],
  tests: [
    make(""),
    make("R"),
    make("RR"),
    make("RG"),
    make("RRG"),
    make("RRRGG"),
    make("RRRRGGG"),
    make("ABCD"),
    make("AABBCCDD"),
    make("AAAAABBBBB"),
    make("AAAAAABBBB"),
    make("AAAAABCD"),
    make("RGBRGBRGBY"),
    make("ZZZZZZZZZZ"),
    make("ZYZYZYZYZ"),
    ...generate(1201, 26, (r, i) => {
      const colours = r.shuffle(["R", "G", "B", "Y", "W", "P"]).slice(0, r.int(i % 2 === 0 ? 1 : 2, 4));
      const n = r.int(1, i < 13 ? 6 : 10);
      // Odd cases share the flags out evenly between the colours, which gives many buntings.
      const box = Array.from({ length: n }, (_, k) => (i % 2 === 0 ? r.pick(colours) : colours[k % colours.length]));
      return [r.shuffle(box).join("")] as [string];
    }, solve),
  ],
  compare: "unordered",
  hints: [
    "Two flags of the same colour are interchangeable. Instead of choosing which flag goes next, choose which colour.",
    "Keep a count of the flags of each colour still in the box, and only try a colour that has some left and differs from the last flag sewn.",
    "After exploring a choice, put the flag back: lower the count before recursing, raise it again afterwards, and pop the colour off the row.",
  ],
  limitMs: 4000,
  tags: ["permutations", "pruning"],
};
