import { generate } from "../../rng";
import type { Rng } from "../../rng";
import type { Problem } from "../../types";

type TrieNode = { count: number; next: Map<string, TrieNode> };

/** Reference: a trie that counts the names passing through each node. */
function solve(names: string[]): string[] {
  const root: TrieNode = { count: 0, next: new Map() };
  for (const name of names) {
    let node = root;
    for (const letter of name) {
      let child = node.next.get(letter);
      if (!child) node.next.set(letter, (child = { count: 0, next: new Map() }));
      node = child;
      node.count++;
    }
  }
  return names.map((name) => {
    let node = root;
    for (let depth = 1; depth <= name.length; depth++) {
      node = node.next.get(name[depth - 1]) as TrieNode;
      if (node.count === 1) return name.slice(0, depth);
    }
    return name;
  });
}

const c = (names: string[]) => ({ args: [names], expected: solve(names) });

/** n different names with lengths from lo to hi over the given letters. */
function surnames(r: Rng, n: number, lo: number, hi: number, letters: string): string[] {
  const seen = new Set<string>();
  let tries = 0;
  while (seen.size < n && tries++ < n * 50) seen.add(r.word(r.int(lo, hi), letters));
  return r.shuffle([...seen]);
}

export const problem: Problem = {
  id: "shelf-label-prefixes",
  title: "The Shortest Shelf Labels",
  pattern: "10-trees-and-tries",
  difficulty: "Medium",
  summary: "Label each author with the shortest beginning of their surname that no other surname shares.",
  statement: `A library labels each shelf section with the beginning of an author's surname. A label should be as short as possible, but it must not also be the beginning of any other author's surname, or a reader could look in the wrong section.

\`names\` is a list of different surnames in lowercase. For each name, return its shortest beginning (prefix) that is not a beginning of any other name in the list. Return the labels in the same order as \`names\`.

If every beginning of a name is shared, which happens when the name is itself the start of a longer name, its label is the whole name.

**Constraints:** \`1 <= len(names) <= 50,000\`, each name has 1 to 20 letters from \`a\` to \`z\`, and no name appears twice.`,
  params: ["names"],
  entry: { python: "shelf_labels", javascript: "shelfLabels" },
  starter: {
    python: `def shelf_labels(names):
    # Return a list: for each name, its shortest prefix that no other name starts with
    # (or the whole name if there is none).
    pass
`,
    javascript: `function shelfLabels(names) {
  // Return an array: for each name, its shortest prefix that no other name starts with
  // (or the whole name if there is none).
}
`,
  },
  solution: {
    python: `def shelf_labels(names):
    root = {}
    for name in names:                   # count the names passing through each node
        node = root
        for letter in name:
            node = node.setdefault(letter, {"#": 0})
            node["#"] += 1
    labels = []
    for name in names:
        node = root
        for depth, letter in enumerate(name, 1):
            node = node[letter]
            if node["#"] == 1:           # only this name starts this way
                labels.append(name[:depth])
                break
        else:
            labels.append(name)          # every beginning is shared: use the whole name
    return labels
`,
    javascript: `function shelfLabels(names) {
  const root = { count: 0, next: new Map() };
  for (const name of names) {            // count the names passing through each node
    let node = root;
    for (const letter of name) {
      if (!node.next.has(letter)) node.next.set(letter, { count: 0, next: new Map() });
      node = node.next.get(letter);
      node.count++;
    }
  }
  return names.map((name) => {
    let node = root;
    for (let depth = 1; depth <= name.length; depth++) {
      node = node.next.get(name[depth - 1]);
      if (node.count === 1) return name.slice(0, depth); // only this name starts this way
    }
    return name;                         // every beginning is shared: use the whole name
  });
}
`,
  },
  explanation: `A prefix is a safe label exactly when one name starts with it. So the question is, for every prefix at once, "how many names start like this?", and a trie answers it.

In a trie, each node stands for one prefix, and the names that start with that prefix are exactly the names whose path passes through the node. So when you add a name, add one to a counter on every node it passes through. After all the names are in, a node's counter is the number of names starting with its prefix.

Then, for each name, walk down its letters from the root. The first node whose counter is 1 ends the shortest prefix that only this name has. Every longer prefix of the name is also unique, and every shorter one is shared, so that is the label. If the walk reaches the end of the name without finding a 1, the name's own node is shared with a longer name, and the label is the whole name.

Both passes touch each letter once, so the time is $O(L)$ for $L$ letters in all, and the trie has at most $L$ nodes. Comparing every name with every other costs $O(N^2)$ comparisons, over a billion for 50,000 names. Sorting the names also works: a name's label is one letter longer than the longer of its common prefixes with its two neighbours in sorted order, capped at the name's length. That costs $O(L \\log N)$.

The pitfall is counting the wrong thing. A counter of names that *end* at a node, like the end marker in a suggestion trie, cannot tell you that \`car\` is shared with \`carver\`; you need the names that *pass through* it.`,
  best: "O(L)",
  examples: [c(["carver", "carter", "cole", "dunn", "car"]), c(["ash"]), c(["bell", "bellamy", "belloc"])],
  tests: [
    c(["a"]),
    c(["a", "b"]),
    c(["a", "ab", "abc", "abcd"]),
    c(["abcd", "abc", "ab", "a"]),
    c(["smith", "smithson", "smyth", "smythe", "small"]),
    c(["zz", "zy", "yz", "yy"]),
    c(["aaaaaaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaaaaab"]),
    c(["oakes", "oak", "o", "oakley", "obi"]),
    ...generate(1021, 20, (r) => [surnames(r, r.int(1, 10), 1, 5, "abc")] as [string[]], solve),
    ...generate(1022, 16, (r, i) => [surnames(r, r.int(10, 500), 1, i % 2 ? 8 : 20, i % 4 < 2 ? "ab" : "abcdefghijklmnopqrstuvwxyz")] as [string[]], solve),
    ...generate(1023, 2, (r, i) => [surnames(r, 30000, 4, 12, i ? "abcdef" : "abcdefghijklmnopqrstuvwxyz")] as [string[]], solve),
  ],
  hints: [
    "A prefix is a safe label when exactly one name starts with it. How could you count, for every prefix at once, how many names start with it?",
    "Build a trie and add one to a counter on every node a name passes through.",
    "For each name, walk down its letters and stop at the first node whose counter is 1. If there is none, the label is the whole name.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => {
  let s = "";
  for (let x = i, k = 0; k < 6; k++, x = Math.floor(x / 26)) s += String.fromCharCode(97 + (x % 26));
  return s;
})]`,
  tags: ["trie", "prefixes"],
};
