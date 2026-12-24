import { generate, type Rng } from "../../rng";
import type { Problem } from "../../types";

const pairsIn = (c: number) => (c * (c - 1)) / 2;

/** Reference: group by each code with one position blanked out, then take away identical codes. */
function solve(codes: string[]): number {
  if (codes.length === 0) return 0;
  const length = codes[0].length;
  const masked = new Map<string, number>();
  const exact = new Map<string, number>();
  for (const code of codes) {
    exact.set(code, (exact.get(code) ?? 0) + 1);
    for (let p = 0; p < length; p++) {
      const key = code.slice(0, p) + "*" + code.slice(p + 1);
      masked.set(key, (masked.get(key) ?? 0) + 1);
    }
  }
  let pairs = 0;
  for (const c of masked.values()) pairs += pairsIn(c);
  for (const c of exact.values()) pairs -= length * pairsIn(c);
  return pairs;
}

const ex = (codes: string[]) => ({ args: [codes], expected: solve(codes) });

const cards = (r: Rng, n: number, length: number, letters: string) => Array.from({ length: n }, () => r.word(length, letters));

export const problem: Problem = {
  id: "key-cards-one-apart",
  title: "Key Cards One Character Apart",
  pattern: "03-hash-lookups",
  difficulty: "Hard",
  summary: "Count the pairs of key-card codes that differ in exactly one position.",
  statement: `Every key card in a hotel carries a code, and all the codes have the same length. The card readers are old, and now and then one misreads a single character. So two cards whose codes differ in **exactly one** position might open each other's doors.

Count the pairs of cards whose codes differ in exactly one position, counting each pair once. Two cards with identical codes differ in no position at all, so they do not count.

**Constraints:** \`0 <= len(codes) <= 50,000\`, every code has the same length, from 1 to 10 characters, and codes use only capital letters and digits.`,
  params: ["codes"],
  entry: { python: "one_apart_pairs", javascript: "oneApartPairs" },
  starter: {
    python: `def one_apart_pairs(codes):
    # Return how many pairs of codes differ in exactly one position.
    pass
`,
    javascript: `function oneApartPairs(codes) {
  // Return how many pairs of codes differ in exactly one position.
}
`,
  },
  solution: {
    python: `def one_apart_pairs(codes):
    if not codes:
        return 0
    length = len(codes[0])
    masked = {}    # a code with one position blanked -> how many codes match it
    exact = {}     # a whole code -> how many cards carry it
    for code in codes:
        exact[code] = exact.get(code, 0) + 1
        for p in range(length):
            key = code[:p] + "*" + code[p + 1:]
            masked[key] = masked.get(key, 0) + 1
    pairs = sum(c * (c - 1) // 2 for c in masked.values())
    # Identical codes share every one of the \`length\` blanked keys; take those pairs back out.
    pairs -= length * sum(c * (c - 1) // 2 for c in exact.values())
    return pairs
`,
    javascript: `function oneApartPairs(codes) {
  if (codes.length === 0) return 0;
  const length = codes[0].length;
  const masked = new Map();   // a code with one position blanked -> how many codes match it
  const exact = new Map();    // a whole code -> how many cards carry it
  for (const code of codes) {
    exact.set(code, (exact.get(code) ?? 0) + 1);
    for (let p = 0; p < length; p++) {
      const key = code.slice(0, p) + "*" + code.slice(p + 1);
      masked.set(key, (masked.get(key) ?? 0) + 1);
    }
  }
  let pairs = 0;
  for (const c of masked.values()) pairs += (c * (c - 1)) / 2;
  // Identical codes share every one of the \`length\` blanked keys; take those pairs back out.
  for (const c of exact.values()) pairs -= (length * c * (c - 1)) / 2;
  return pairs;
}
`,
  },
  explanation: `"Differ in exactly one position" is not equality, so a map cannot look it up directly. The trick from grouping problems is to design a key that is equal exactly when two things belong together, and here one key per code is not enough, but one key *per position* is.

For each position \`p\`, blank it out: \`"AB12"\` gives \`"*B12"\`, \`"A*12"\`, \`"AB*2"\` and \`"AB1*"\`. Two codes share the key for position \`p\` exactly when they agree everywhere except perhaps at \`p\`. Now look at what each kind of pair contributes:

- Codes that differ only at position \`p\` share the key for \`p\` and no other, because they differ at \`p\`. They are counted once.
- Codes that differ in two or more positions share no key at all.
- Identical codes share all \`L\` keys, so they are counted \`L\` times, and they should not be counted at all.

So count the codes behind each blanked key, add up $c(c-1)/2$ pairs for each, and subtract $L$ times the pairs of identical codes, which a second map of whole codes counts.

Building the keys costs $O(n \\cdot L)$ string work for each of the $L$ positions, so $O(n \\cdot L^2)$ in all: a few million character copies for 50,000 codes of length 6. Comparing every pair of codes is $O(n^2 \\cdot L)$, well over a billion pairs for 50,000 cards.

The pitfall is the identical cards. Forget them and a hotel that printed two copies of \`"AB12"\` reports them as \`L\` near-misses. The blank character must also be one that never appears in a code, or a blanked key could collide with a real one.`,
  best: "O(n L²)",
  examples: [ex(["AB12", "AB13", "AC12", "AB12", "ZZ99"]), ex(["Q7", "Q7", "Q7"]), ex(["A", "B", "C", "A"])],
  tests: [
    ex([]),
    ex(["X"]),
    ex(["X", "Y"]),
    ex(["X", "X"]),
    ex(["AB", "BA"]),
    ex(["AAAA", "AAAB", "AABA", "ABAA", "BAAA"]),
    ex(["AAAA", "AAAA", "AAAB", "AAAB"]),
    ex(["1234567890", "1234567891", "0234567890", "1234567890"]),
    ex(["K1", "K2", "K3", "J1", "J2", "J3"]),
    ...generate(1701, 20, (r) => [cards(r, r.int(0, 12), r.int(1, 4), "AB01".slice(0, r.int(2, 4)))] as [string[]], solve),
    ...generate(1702, 20, (r) => [cards(r, r.int(1, 1500), r.int(1, 8), "ABCDEFGH0123456789".slice(0, r.int(2, 18)))] as [string[]], solve),
    ...generate(1703, 1, (r) => [cards(r, 50000, 6, "AB12")] as [string[]], solve),
    ...generate(1704, 1, (r) => [cards(r, 40000, 8, "XY")] as [string[]], solve),
  ],
  hints: [
    "Comparing every pair is too slow. Equal codes are easy to find with a map; can you turn 'differ in exactly one place' into some kind of equality?",
    "Blank out position p of every code. Which pairs of codes now look the same? Try it for every position.",
    "Count pairs that share each blanked key. Identical codes share every blanked key, so they are counted once per position; subtract them using a count of whole codes.",
  ],
  limitMs: 4000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => {
  const k = (i * 7919) % 4096;
  return Array.from({ length: 6 }, (_, p) => "AB12"[Math.floor(k / 4 ** p) % 4]).join("");
})]`,
  tags: ["hash map", "key design"],
};
