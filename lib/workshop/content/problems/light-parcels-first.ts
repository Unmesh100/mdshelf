import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: a stable split into two groups (the linked version relinks nodes; the order is the same). */
function solve(weights: number[], limit: number): number[] {
  return [...weights.filter((w) => w < limit), ...weights.filter((w) => w >= limit)];
}

const c = (weights: number[], limit: number) => ({ args: [weights, limit], expected: solve(weights, limit) });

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
  id: "light-parcels-first",
  title: "Light Parcels to the Front",
  pattern: "09-linked-lists",
  difficulty: "Easy",
  summary: "Relink a chain of parcels so the light ones come first, keeping the scanned order within each group.",
  statement: `A courier depot keeps the day's parcels in a linked list, in the order they were scanned. The light parcels go on the van's top shelves, so they must be loaded first.

Rearrange the list so that every parcel lighter than \`limit\` grams comes before every parcel that is not, and so that each group keeps the order in which its parcels were scanned. Do it by relinking the existing nodes, with $O(1)$ extra space.

You are given \`weights\`, the list's values from head to tail. The starter code has \`chain_from\` (\`chainFrom\`) to build the list and \`chain_values\` (\`chainValues\`) to read one back. Return the weights of the rearranged list from head to tail; an empty list stays empty.

**Constraints:** \`0 <= len(weights) <= 100,000\`, and each weight and \`limit\` are whole numbers from 1 to 30,000.`,
  params: ["weights", "limit"],
  entry: { python: "light_first", javascript: "lightFirst" },
  starter: {
    python: `${PY_HELPERS}

def light_first(weights, limit):
    # head = chain_from(weights) builds the list. Relink it so parcels lighter than limit
    # come first, each group in scanned order, and return chain_values(new_head).
    pass
`,
    javascript: `${JS_HELPERS}
function lightFirst(weights, limit) {
  // const head = chainFrom(weights) builds the list. Relink it so parcels lighter than limit
  // come first, each group in scanned order, and return chainValues(newHead).
}
`,
  },
  solution: {
    python: `${PY_HELPERS}

def light_first(weights, limit):
    light = light_tail = Node(None)      # stand-in heads for the two groups
    heavy = heavy_tail = Node(None)
    node = chain_from(weights)
    while node:
        if node.value < limit:
            light_tail.next = node
            light_tail = node
        else:
            heavy_tail.next = node
            heavy_tail = node
        node = node.next
    heavy_tail.next = None               # the last heavy parcel may still point at a light one
    light_tail.next = heavy.next         # light group, then heavy group
    return chain_values(light.next)
`,
    javascript: `${JS_HELPERS}
function lightFirst(weights, limit) {
  const light = new Node(null);          // stand-in heads for the two groups
  const heavy = new Node(null);
  let lightTail = light;
  let heavyTail = heavy;
  for (let node = chainFrom(weights); node; node = node.next) {
    if (node.value < limit) {
      lightTail.next = node;
      lightTail = node;
    } else {
      heavyTail.next = node;
      heavyTail = node;
    }
  }
  heavyTail.next = null;                 // the last heavy parcel may still point at a light one
  lightTail.next = heavy.next;           // light group, then heavy group
  return chainValues(light.next);
}
`,
  },
  explanation: `Build two chains at once, one for light parcels and one for the rest, then join them. Each chain starts with a stand-in node and keeps a \`tail\` reference, so appending is always the same two lines, \`tail.next = node\` and \`tail = node\`, with no special case for the first parcel of a group.

Walk the original list once. Each node is appended to the end of its group, so each group keeps the scanned order. Reading \`node.next\` to move on is still safe after the append, because appending changes the \`next\` of the *previous* tail, never of the current node.

At the end, the heavy chain's last node must be cut off with \`heavy_tail.next = None\`: it may still point at a light parcel that came after it, and leaving that link would make a loop once the chains are joined. Then point the light tail at the first real heavy node, \`heavy.next\`, and return what follows the light stand-in.

One pass over $n$ nodes with a fixed number of references: $O(n)$ time and $O(1)$ extra space. Moving each light parcel forward by walking from the head to the end of the light group instead takes $O(n^2)$ time.

Copying the weights into two arrays gives the same answer and is fine if memory is no concern; say so in an interview, then show the relinking version.`,
  best: "O(n)",
  examples: [c([700, 250, 900, 120, 480, 300], 400), c([5, 5, 5], 5), c([], 10)],
  tests: [
    c([1], 1),
    c([1], 2),
    c([3, 1, 2], 10),
    c([3, 1, 2], 1),
    c([9, 1], 5),
    c([1, 9], 5),
    c([9, 1, 9, 1, 9, 1], 5),
    c([30000, 1, 29999, 2], 30000),
    c([4, 4, 3, 5, 4], 4),
    ...generate(911, 20, (r) => [r.ints(r.int(0, 12), 1, 20), r.int(1, 21)] as [number[], number], solve),
    ...generate(912, 16, (r) => [r.ints(r.int(10, 800), 1, 30000), r.int(1, 30000)] as [number[], number], solve),
    ...generate(913, 2, (r, i) => [r.ints(50000, 1, 30000), [27000, 25000][i]] as [number[], number], solve),
  ],
  hints: [
    "Could you build two separate chains in one walk, one for light parcels and one for the rest?",
    "Give each chain a stand-in head and a tail reference, so appending a node is always `tail.next = node; tail = node`.",
    "After the walk, end the heavy chain with an empty `next`, then join the light tail to the first real heavy node.",
  ],
  limitMs: 1500,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7919) % 30000) + 1), 15000]`,
  tags: ["linked list", "stand-in node"],
};
