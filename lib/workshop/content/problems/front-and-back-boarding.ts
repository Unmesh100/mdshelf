import { generate } from "../../rng";
import type { Problem } from "../../types";

/** Reference: take from the two ends in turn (the linked version finds the middle, reverses the back half and interleaves). */
function solve(cars: number[]): number[] {
  const out: number[] = [];
  let lo = 0;
  let hi = cars.length - 1;
  while (lo <= hi) {
    out.push(cars[lo++]);
    if (lo <= hi) out.push(cars[hi--]);
  }
  return out;
}

const c = (cars: number[]) => ({ args: [cars], expected: solve(cars) });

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
  id: "front-and-back-boarding",
  title: "Front, Back, Front, Back",
  pattern: "09-linked-lists",
  difficulty: "Medium",
  summary: "Relink a queue of cars into the order a ferry loads them: first, last, second, second to last, and so on.",
  statement: `A car ferry loads from a waiting queue that the port keeps as a linked list, with the first car at the head. To keep the deck balanced, the loader takes cars from the two ends of the queue in turn: the first car, then the last, then the second, then the second to last, and so on until every car is aboard.

You are given \`cars\`, the registration numbers from head to tail. Rearrange the list into loading order by relinking its nodes, with $O(1)$ extra space, and return its values from head to tail. The starter code has \`chain_from\` (\`chainFrom\`) to build the list and \`chain_values\` (\`chainValues\`) to read one back. An empty queue stays empty.

For example, cars \`1 → 2 → 3 → 4 → 5\` load as \`1 → 5 → 2 → 4 → 3\`.

**Constraints:** \`0 <= len(cars) <= 100,000\`, and each registration number is a whole number from 1 to 1,000,000.`,
  params: ["cars"],
  entry: { python: "loading_order", javascript: "loadingOrder" },
  starter: {
    python: `${PY_HELPERS}

def loading_order(cars):
    # head = chain_from(cars) builds the queue. Relink it into first, last, second,
    # second to last, ... and return chain_values(head).
    pass
`,
    javascript: `${JS_HELPERS}
function loadingOrder(cars) {
  // const head = chainFrom(cars) builds the queue. Relink it into first, last, second,
  // second to last, ... and return chainValues(head).
}
`,
  },
  solution: {
    python: `${PY_HELPERS}

def loading_order(cars):
    head = chain_from(cars)
    if head is None:
        return []
    slow = fast = head                   # stop slow on the last car of the front half
    while fast.next and fast.next.next:
        slow = slow.next
        fast = fast.next.next
    back = slow.next
    slow.next = None                     # cut the queue in two
    before = None                        # reverse the back half
    while back:
        after = back.next
        back.next = before
        before, back = back, after
    front, back = head, before
    while back:                          # one car from each half in turn
        front_next, back_next = front.next, back.next
        front.next = back
        back.next = front_next
        front, back = front_next, back_next
    return chain_values(head)
`,
    javascript: `${JS_HELPERS}
function loadingOrder(cars) {
  const head = chainFrom(cars);
  if (!head) return [];
  let slow = head;                       // stop slow on the last car of the front half
  let fast = head;
  while (fast.next && fast.next.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  let back = slow.next;
  slow.next = null;                      // cut the queue in two
  let before = null;                     // reverse the back half
  while (back) {
    const after = back.next;
    back.next = before;
    before = back;
    back = after;
  }
  let front = head;
  back = before;
  while (back) {                         // one car from each half in turn
    const frontNext = front.next;
    const backNext = back.next;
    front.next = back;
    back.next = frontNext;
    front = frontNext;
    back = backNext;
  }
  return chainValues(head);
}
`,
  },
  explanation: `The loading order takes the front half forwards and the back half *backwards*, one car from each in turn. A singly linked list cannot step backwards, so turn the back half round first. That needs three of the chapter's tools, one after another.

1. **Two walkers find the middle.** Move \`slow\` one step and \`fast\` two while \`fast.next\` and \`fast.next.next\` exist. \`slow\` stops on the last car of the front half, which gets the extra car when the count is odd. Cut the list after it.
2. **Reverse the back half,** saving each \`next\` before turning the arrow round, exactly as in reversing a whole list.
3. **Interleave.** Walk both halves together. Save both \`next\` references, point the front car at the back car and the back car at the next front car, then step on. The back half is never longer than the front half, so the loop ends when it runs out, and the cut in step 1 means the last car already points at nothing.

Each step is one pass, so the time is $O(n)$, and only a handful of references are kept: $O(1)$ extra space. Detaching the last car again and again instead means walking to the end of the queue for every car: $O(n^2)$. Copying the nodes into an array and reading it from both ends is $O(n)$ time but $O(n)$ extra space.

Forgetting the cut is the classic bug: the front half's last car still points into the back half, and the interleave builds a loop.`,
  best: "O(n)",
  examples: [c([1, 2, 3, 4, 5]), c([10, 20, 30, 40]), c([7])],
  tests: [
    c([]),
    c([1000000]),
    c([1, 2]),
    c([1, 2, 3]),
    c([5, 5, 5, 5]),
    c([1, 2, 3, 4, 5, 6]),
    c([1, 2, 3, 4, 5, 6, 7]),
    c([9, 8, 7, 6, 5, 4, 3, 2]),
    ...generate(921, 20, (r) => [r.ints(r.int(0, 12), 1, 50)] as [number[]], solve),
    ...generate(922, 16, (r) => [r.ints(r.int(13, 900), 1, 1000000)] as [number[]], solve),
    ...generate(923, 2, (r) => [r.shuffle(Array.from({ length: 50000 }, (_, i) => i + 1))] as [number[]], solve),
  ],
  hints: [
    "The back half is needed in reverse order. How can you read it backwards when a list only goes forwards?",
    "Find the middle with a slow and a fast walker, cut the list there, and reverse the second half.",
    "Then interleave the two halves, one car from each in turn, saving both `next` references before you relink.",
  ],
  limitMs: 1500,
  growth: `(n) => [Array.from({ length: n }, (_, i) => i + 1)]`,
  tags: ["linked list", "two walkers"],
};
