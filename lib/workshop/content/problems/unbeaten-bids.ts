import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: keep a bid when no later bid is higher, found by a walk from the end. */
function solve(bids: number[]): number[] {
  const kept: number[] = [];
  let highest = -Infinity;
  for (let i = bids.length - 1; i >= 0; i--) {
    if (bids[i] >= highest) {
      kept.push(bids[i]);
      highest = bids[i];
    }
  }
  return kept.reverse();
}

const c = (bids: number[]) => ({ args: [bids], expected: solve(bids) });

const PY_HELPERS = `class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def chain_from(values):
    head = None
    for value in reversed(values):
        head = Node(value, head)
    return head


def chain_values(head):
    values = []
    while head:
        values.append(head.value)
        head = head.next
    return values
`;

const JS_HELPERS = `class Node {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
}

function chainFrom(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = new Node(values[i], head);
  return head;
}

function chainValues(head) {
  const values = [];
  for (let node = head; node; node = node.next) values.push(node.value);
  return values;
}
`;

export const problem: Problem = {
  id: "unbeaten-bids",
  title: "Bids Nobody Beat",
  pattern: "09-linked-lists",
  difficulty: "Medium",
  summary: "Remove from a chain of auction bids every bid that a later bid beats, in one linear pass and constant extra space.",
  statement: `At a charity dinner's silent auction, guests write bids for a prize on slips and drop them in a box. A clerk links the slips into a linked list in the order they were received, so the bids do not have to rise.

A bid is **beaten** if some later slip in the list offers strictly more. Remove every beaten bid, relinking the existing nodes, and return the bids that remain from head to tail. Aim for $O(n)$ time and $O(1)$ extra space: no copying into an array and no stack.

You are given \`bids\`, the list's values from head to tail. The starter code has \`chain_from\` (\`chainFrom\`) to build the list and \`chain_values\` (\`chainValues\`) to read one back. The last bid is never beaten, and an empty list stays empty.

**Constraints:** \`0 <= len(bids) <= 100,000\`, and each bid is a whole number of pounds from 1 to 1,000,000.`,
  params: ["bids"],
  entry: { python: "unbeaten", javascript: "unbeaten" },
  starter: {
    python: `${PY_HELPERS}

def unbeaten(bids):
    # head = chain_from(bids) builds the list. Unlink every bid that a later bid beats,
    # and return chain_values(...) of the list that is left.
    pass
`,
    javascript: `${JS_HELPERS}
function unbeaten(bids) {
  // const head = chainFrom(bids) builds the list. Unlink every bid that a later bid beats,
  // and return chainValues(...) of the list that is left.
}
`,
  },
  solution: {
    python: `${PY_HELPERS}

def reverse(head):
    before = None
    while head:
        after = head.next
        head.next = before
        before, head = head, after
    return before


def unbeaten(bids):
    head = reverse(chain_from(bids))     # newest bid first
    prev = head                          # the newest bid is never beaten
    while prev and prev.next:
        if prev.next.value < prev.value: # prev holds the highest newer bid, and it is higher
            prev.next = prev.next.next   # unlink, and stay put: the new prev.next is unchecked
        else:
            prev = prev.next
    return chain_values(reverse(head))   # back into the order received
`,
    javascript: `${JS_HELPERS}
function reverse(head) {
  let before = null;
  while (head) {
    const after = head.next;
    head.next = before;
    before = head;
    head = after;
  }
  return before;
}

function unbeaten(bids) {
  const head = reverse(chainFrom(bids)); // newest bid first
  let prev = head;                       // the newest bid is never beaten
  while (prev && prev.next) {
    if (prev.next.value < prev.value) {
      prev.next = prev.next.next;        // beaten: unlink, and stay put
    } else {
      prev = prev.next;
    }
  }
  return chainValues(reverse(head));     // back into the order received
}
`,
  },
  explanation: `Whether a bid is beaten depends on the bids *after* it, and a singly linked list only lets you walk forwards. So turn it round: reverse the list, and now each bid only has to be compared with the bids already walked past.

Walk the reversed list with \`prev\` on the last bid kept, as when taking withdrawn entries off a waiting list. The invariant is: *every node from the head up to \`prev\` is kept, and \`prev\` holds the highest bid seen so far*. It holds because kept bids never go down along the reversed list. Look at \`prev.next\`. If it is lower than \`prev\`, a newer bid beats it: unlink it and do not move, since the node that slides into its place has not been checked. Otherwise it is at least as high as every newer bid, so it stays, and \`prev\` moves on to it, which keeps the invariant. Finally, reverse the list again to restore the order received.

Three passes over $n$ nodes is $O(n)$ time, with a fixed number of references: $O(1)$ extra space. Checking each bid against every later one is $O(n^2)$, and when the bids keep falling no check can stop early. A stack of kept bids also runs in $O(n)$, but it uses $O(n)$ extra space.

Ties are kept: "strictly more" means an equal later bid does not beat an earlier one, so the comparison is \`<\`, not \`<=\`. And remember the second reversal; the kept bids come out newest first without it.`,
  best: "O(n)",
  examples: [c([40, 55, 30, 50, 20, 25, 10]), c([10, 20, 30]), c([30, 30, 20])],
  tests: [
    c([]),
    c([1000000]),
    c([1, 1]),
    c([2, 1]),
    c([1, 2]),
    c([5, 4, 3, 2, 1]),
    c([1, 2, 3, 4, 5]),
    c([3, 1, 3, 1, 3]),
    c([7, 9, 7, 9, 7]),
    c([1000000, 1, 999999, 2, 999998, 3]),
    ...generate(931, 20, (r) => [r.ints(r.int(0, 12), 1, r.pick([4, 20, 1000000]))] as [number[]], solve),
    ...generate(932, 16, (r, i) => {
      const n = r.int(13, 800);
      if (i % 2) return [r.ints(n, 1, 1000000)] as [number[]];
      return [Array.from({ length: n }, (_, k) => Math.max(1, 900000 - k * 1000 + r.int(0, 2500)))] as [number[]];
    }, solve),
    c(Array.from({ length: 40000 }, (_, i) => 99999 - 2 * i)),
    c(Array.from({ length: 40000 }, (_, i) => 99999 - Math.floor(i / 3))),
    ...generate(933, 1, (r) => [r.ints(40000, 1, 99999)] as [number[]], solve),
  ],
  hints: [
    "Whether a bid is beaten depends on the bids after it, but the list only goes forwards. What if you turned it round?",
    "After reversing, walk with a reference to the last bid kept. Because kept bids never go down, that node holds the highest bid seen so far.",
    "Unlink the next node when it is lower than the kept one and stay put; otherwise move on. Reverse again at the end.",
  ],
  limitMs: 1500,
  growth: `(n) => [Array.from({ length: n }, (_, i) => Math.max(1, 1000000 - i))]`,
  tags: ["linked list", "reversal"],
};
