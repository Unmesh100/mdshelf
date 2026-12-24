import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: branch and bound, heaviest items first, skipping crates with the same load. */
function solve(items: number[], limit: number): number {
  const order = [...items].sort((a, b) => b - a);
  const n = order.length;
  if (n === 0) return 0;
  const after = new Array<number>(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) after[i] = after[i + 1] + order[i];
  let best = n;
  const lowest = Math.ceil(after[0] / limit);
  const loads: number[] = [];
  const pack = (i: number, room: number) => {
    if (best === lowest) return;
    if (i === n) {
      best = Math.min(best, loads.length);
      return;
    }
    if (loads.length + Math.ceil(Math.max(0, after[i] - room) / limit) >= best) return;
    const item = order[i];
    const tried = new Set<number>();
    for (let c = 0; c < loads.length; c++) {
      if (loads[c] + item > limit || tried.has(loads[c])) continue;
      tried.add(loads[c]);
      loads[c] += item;
      pack(i + 1, room - item);
      loads[c] -= item;
    }
    if (loads.length + 1 < best) {
      loads.push(item);
      pack(i + 1, room + limit - item);
      loads.pop();
    }
  };
  pack(0, 0);
  return best;
}

type Args = [number[], number];
const make = (items: number[], limit: number) => ({ args: [items, limit], expected: solve(items, limit) });

export const problem: Problem = {
  id: "fewest-moving-crates",
  title: "The Fewest Crates for the Move",
  pattern: "12-backtracking",
  difficulty: "Hard",
  summary: "Pack every item into as few weight-limited crates as possible.",
  statement: `A family is moving house and packs everything into crates. Item \`i\` weighs \`items[i]\` kilograms, and a crate can hold at most \`limit\` kilograms in total. Items cannot be split, and any items may share a crate.

Return the fewest crates that hold every item. With nothing to pack, return \`0\`.

Filling each crate as full as possible before opening the next does not always give the fewest crates, so the answer needs a search.

**Constraints:** \`0 <= len(items) <= 15\`, \`1 <= limit <= 1,000\`, and \`1 <= items[i] <= limit\`.`,
  params: ["items", "limit"],
  entry: { python: "fewest_crates", javascript: "fewestCrates" },
  starter: {
    python: `def fewest_crates(items, limit):
    # Return the fewest crates of capacity \`limit\` that can hold every item.
    pass
`,
    javascript: `function fewestCrates(items, limit) {
  // Return the fewest crates of capacity \`limit\` that can hold every item.
}
`,
  },
  solution: {
    python: `def fewest_crates(items, limit):
    order = sorted(items, reverse=True)       # heaviest first: they fit in the fewest places
    n = len(order)
    if n == 0:
        return 0
    after = [0] * (n + 1)                     # after[i]: total weight of order[i:]
    for i in range(n - 1, -1, -1):
        after[i] = after[i + 1] + order[i]
    lowest = -(-after[0] // limit)            # no packing can beat the total weight / limit
    best = n                                  # one crate per item always works
    loads = []

    def pack(i, room):
        nonlocal best
        if best == lowest:
            return                            # already as good as possible
        if i == n:
            best = min(best, len(loads))
            return
        # Even filling every gap perfectly, how many crates must this branch end with?
        if len(loads) + max(0, -(-(after[i] - room) // limit)) >= best:
            return
        item = order[i]
        tried = set()
        for c in range(len(loads)):
            if loads[c] + item > limit or loads[c] in tried:
                continue                      # too full, or the same as a crate already tried
            tried.add(loads[c])
            loads[c] += item
            pack(i + 1, room - item)
            loads[c] -= item
        if len(loads) + 1 < best:             # a new crate, only if it could still beat the best
            loads.append(item)
            pack(i + 1, room + limit - item)
            loads.pop()

    pack(0, 0)
    return best
`,
    javascript: `function fewestCrates(items, limit) {
  const order = [...items].sort((a, b) => b - a);   // heaviest first: they fit in the fewest places
  const n = order.length;
  if (n === 0) return 0;
  const after = new Array(n + 1).fill(0);           // after[i]: total weight of order[i..]
  for (let i = n - 1; i >= 0; i--) after[i] = after[i + 1] + order[i];
  const lowest = Math.ceil(after[0] / limit);       // no packing can beat the total weight / limit
  let best = n;                                     // one crate per item always works
  const loads = [];
  const pack = (i, room) => {
    if (best === lowest) return;                    // already as good as possible
    if (i === n) {
      best = Math.min(best, loads.length);
      return;
    }
    // Even filling every gap perfectly, how many crates must this branch end with?
    if (loads.length + Math.ceil(Math.max(0, after[i] - room) / limit) >= best) return;
    const item = order[i];
    const tried = new Set();
    for (let c = 0; c < loads.length; c++) {
      if (loads[c] + item > limit || tried.has(loads[c])) continue; // too full, or a repeat
      tried.add(loads[c]);
      loads[c] += item;
      pack(i + 1, room - item);
      loads[c] -= item;
    }
    if (loads.length + 1 < best) {                  // a new crate, only if it could still beat the best
      loads.push(item);
      pack(i + 1, room + limit - item);
      loads.pop();
    }
  };
  pack(0, 0);
  return best;
}
`,
  },
  explanation: `This is a search for the single **best** answer, so it uses *branch and bound*: keep the best packing found so far and abandon any branch whose most hopeful outcome cannot beat it.

Place the items one at a time, heaviest first. A choice is which crate the item goes in: one already open with room for it, or a new one. Four rules keep the tree small.

1. **Heaviest first.** A heavy item fits in few crates, so a bad start fails near the top of the tree, where failing cuts off the most.
2. **A bound.** The items still to place weigh \`after[i]\`, and the open crates have \`room\` kilograms free. Even if that room were filled perfectly, the rest needs at least $\\lceil (after_i - room) / limit \\rceil$ more crates. If the crates open now plus that is no better than the best so far, give up.
3. **Crates with equal loads are interchangeable.** Putting the item in either leaves the same problem, so try only one of them.
4. **Stop at the floor.** No packing can use fewer than $\\lceil total / limit \\rceil$ crates. Once the best reaches it, nothing can improve, so stop.

Filling crates greedily is a tempting shortcut that fails: items \`[5, 4, 4, 3, 2, 2]\` with a limit of 10 need only 2 crates (5 + 3 + 2 and 4 + 4 + 2), but heaviest-first greedy packing opens a third.

The problem is NP-hard, so the worst case stays exponential: without the rules, the search would try every way to split the items into groups, over a billion ways for 15 items. The bound and the symmetry rule are what make 15 items quick in practice. A table over subsets, from Chapter 15, Bits and Numbers, is a sound alternative: for each set of packed items keep the fewest crates and the lightest last crate, $O(n \\cdot 2^n)$.`,
  best: "exponential (NP-hard)",
  examples: [make([5, 4, 4, 3, 2, 2], 10), make([7, 7, 7], 10), make([1, 1, 1, 1], 4)],
  tests: [
    make([], 5),
    make([9], 9),
    make([1], 1000),
    make([1000, 1000], 1000),
    make([3, 3, 3, 3, 3, 3], 9),
    make([6, 6, 4, 4, 4, 3, 3], 10),
    make([8, 7, 6, 5, 4, 3, 2, 1], 12),
    make([49, 41, 34, 33, 29, 26, 26, 22, 20, 19], 100),
    make([42, 69, 67, 57, 93, 90, 38, 36, 45, 42, 33, 79, 27, 57, 44], 150),
    make([2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2], 7),
    make([51, 51, 51, 51, 51, 51, 51, 51, 51, 51, 51, 51, 51, 51, 51], 100),
    make([34, 33, 33, 34, 33, 33, 34, 33, 33, 34, 33, 33, 34, 33, 33], 100),
    ...generate(1221, 20, (r, i) => {
      const limit = r.int(5, i < 10 ? 20 : 100);
      return [r.ints(r.int(1, i < 10 ? 6 : 12), 1, limit), limit] as Args;
    }, solve),
    ...generate(1222, 12, (r) => {
      const limit = r.int(60, 1000);
      return [r.ints(r.int(10, 15), Math.ceil(limit / 6), Math.floor(limit / 2)), limit] as Args;
    }, solve),
    ...generate(1223, 6, (r) => {
      const limit = r.int(200, 1000);
      return [r.ints(15, Math.ceil(limit / 5), Math.floor((limit * 3) / 5)), limit] as Args;
    }, solve),
  ],
  hints: [
    "Place the items one at a time, trying each crate that has room, or a new crate. Keep the best count found.",
    "Sort the items heaviest first, and abandon a branch that cannot beat the best so far: count the crates already open plus the fewest the remaining weight could possibly need.",
    "Two crates holding the same weight are interchangeable, so only try one of them. And stop as soon as the best equals ceil(total / limit), since nothing can do better.",
  ],
  limitMs: 5000,
  tags: ["branch and bound", "pruning"],
};
