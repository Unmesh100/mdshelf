import { generate } from "../../rng";
import type { Rng } from "../../rng";
import type { Problem } from "../../types";

type Levels = (number | null)[];
type TNode = { value: number; left: TNode | null; right: TNode | null };

function treeFromLevels(values: Levels): TNode | null {
  if (values.length === 0 || values[0] === null) return null;
  const root: TNode = { value: values[0], left: null, right: null };
  const waiting = [root];
  let head = 0;
  let i = 1;
  while (head < waiting.length && i < values.length) {
    const node = waiting[head++];
    const l = values[i++];
    if (l !== null && l !== undefined) waiting.push((node.left = { value: l, left: null, right: null }));
    const r = i < values.length ? values[i++] : null;
    if (r !== null && r !== undefined) waiting.push((node.right = { value: r, left: null, right: null }));
  }
  return root;
}

type Costs = [number, number, number]; // [guard here, watched by a child, unwatched]

/** Reference: three costs per gallery, combined upwards in reverse level order. */
function solve(levels: Levels): number {
  const root = treeFromLevels(levels);
  if (!root) return 0;
  const order = [root];
  for (let k = 0; k < order.length; k++) {
    const node = order[k];
    if (node.left) order.push(node.left);
    if (node.right) order.push(node.right);
  }
  const EMPTY: Costs = [Infinity, 0, 0];
  const costs = new Map<TNode, Costs>();
  for (let k = order.length - 1; k >= 0; k--) {
    const node = order[k];
    const a = node.left ? (costs.get(node.left) as Costs) : EMPTY;
    const b = node.right ? (costs.get(node.right) as Costs) : EMPTY;
    const guard = node.value + Math.min(...a) + Math.min(...b);
    const unwatched = Math.min(a[0], a[1]) + Math.min(b[0], b[1]);
    const swap = Math.min(a[0] - Math.min(a[0], a[1]), b[0] - Math.min(b[0], b[1]));
    costs.set(node, [guard, unwatched + swap, unwatched]);
  }
  const [guard, watched] = costs.get(root) as Costs;
  return Math.min(guard, watched);
}

const c = (levels: Levels) => ({ args: [levels], expected: solve(levels) });

/** A random tree of about n nodes, at most maxDepth levels, written level by level with nulls for gaps. */
function randomLevels(r: Rng, n: number, maxDepth: number, p: number, value: () => number): Levels {
  if (n === 0) return [];
  const out: Levels = [value()];
  const depth = [0];
  let made = 1;
  for (let head = 0; head < depth.length; head++) {
    const d = depth[head];
    for (let side = 0; side < 2; side++) {
      const last = head === depth.length - 1 && side === 1;
      const want = made < n && d + 1 < maxDepth && (r.next() < p || last);
      if (want) {
        out.push(value());
        depth.push(d + 1);
        made++;
      } else out.push(null);
    }
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

const TREE_PY = `from collections import deque


class TreeNode:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def tree_from_levels(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    waiting = deque([root])
    i = 1
    while waiting and i < len(values):
        node = waiting.popleft()
        if values[i] is not None:
            node.left = TreeNode(values[i])
            waiting.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = TreeNode(values[i])
            waiting.append(node.right)
        i += 1
    return root
`;

const TREE_JS = `class TreeNode {
  constructor(value, left = null, right = null) {
    this.value = value;
    this.left = left;
    this.right = right;
  }
}

function treeFromLevels(values) {
  if (values.length === 0 || values[0] === null) return null;
  const root = new TreeNode(values[0]);
  const waiting = [root];
  let head = 0;
  let i = 1;
  while (head < waiting.length && i < values.length) {
    const node = waiting[head++];
    if (values[i] !== null) {
      node.left = new TreeNode(values[i]);
      waiting.push(node.left);
    }
    i++;
    if (i < values.length && values[i] !== null) {
      node.right = new TreeNode(values[i]);
      waiting.push(node.right);
    }
    i++;
  }
  return root;
}
`;

export const problem: Problem = {
  id: "cheapest-museum-guards",
  title: "Guarding the Galleries for Less",
  pattern: "10-trees-and-tries",
  difficulty: "Hard",
  summary: "Post guards in a tree of museum galleries so every gallery is watched, at the lowest total cost.",
  statement: `A museum's galleries are joined by doorways. From the entrance hall the plan branches: each gallery opens into at most two further galleries, and there are no loops, so the plan is a binary tree with the entrance hall at its root.

\`levels\` lists the daily cost, in pounds, of posting a guard in each gallery, level by level and left to right, with \`null\` (\`None\` in Python) where a gallery is missing. Only galleries that exist have their two children listed: \`[5, 2, 8, null, 7]\` means 5 is the root, its children are 2 and 8, and 2 has no left child and 7 as its right child. The starter code's \`tree_from_levels\` (\`treeFromLevels\`) builds the tree for you.

A guard watches her own gallery and every gallery one doorway away: its parent and its children. Choose galleries for guards so that **every** gallery is watched, at the lowest total daily cost, and return that cost. For an empty plan, return \`0\`.

**Constraints:** the plan has from 0 to 100,000 galleries, it is at most 150 levels deep, and each cost is a whole number from 1 to 1,000.`,
  params: ["levels"],
  entry: { python: "cheapest_guards", javascript: "cheapestGuards" },
  starter: {
    python: `${TREE_PY}

def cheapest_guards(levels):
    # root = tree_from_levels(levels) builds the tree; each node's value is its guard's cost.
    # Return the lowest total cost of guards that watch every gallery.
    pass
`,
    javascript: `${TREE_JS}
function cheapestGuards(levels) {
  // const root = treeFromLevels(levels) builds the tree; each node's value is its guard's cost.
  // Return the lowest total cost of guards that watch every gallery.
}
`,
  },
  solution: {
    python: `${TREE_PY}

def cheapest_guards(levels):
    INF = float("inf")

    def costs(node):
        # (guard here, no guard but watched by a child, no guard and still unwatched),
        # each with every gallery below already watched
        if node is None:
            return INF, 0, 0             # no room for a guard, and nothing to watch
        left, right = costs(node.left), costs(node.right)
        guard = node.value + min(left) + min(right)
        unwatched = min(left[0], left[1]) + min(right[0], right[1])
        swap = min(left[0] - min(left[0], left[1]), right[0] - min(right[0], right[1]))
        return guard, unwatched + swap, unwatched

    guard, watched, _ = costs(tree_from_levels(levels))
    return min(guard, watched)           # the entrance hall has no parent to watch it
`,
    javascript: `${TREE_JS}
function cheapestGuards(levels) {
  // [guard here, no guard but watched by a child, no guard and still unwatched],
  // each with every gallery below already watched
  const costs = (node) => {
    if (!node) return [Infinity, 0, 0]; // no room for a guard, and nothing to watch
    const a = costs(node.left);
    const b = costs(node.right);
    const guard = node.value + Math.min(...a) + Math.min(...b);
    const unwatched = Math.min(a[0], a[1]) + Math.min(b[0], b[1]);
    const swap = Math.min(a[0] - Math.min(a[0], a[1]), b[0] - Math.min(b[0], b[1]));
    return [guard, unwatched + swap, unwatched];
  };
  const [guard, watched] = costs(treeFromLevels(levels));
  return Math.min(guard, watched);       // the entrance hall has no parent to watch it
}
`,
  },
  explanation: `Information flows **upwards**, but one number per gallery is not enough. Whether a gallery's parent needs a guard depends on how the branch below was finished off, so each gallery reports three costs. The contract: "given a gallery, return the cheapest way to watch every gallery *below* it when (1) it has a guard; (2) it has no guard but a child's guard watches it; (3) it has no guard and is still unwatched, so its parent must post one."

With the two children's triples \`L\` and \`R\`:

- **Guard here** costs the gallery's own price plus, for each child, the cheapest of all three of its costs, since this guard watches the children anyway.
- **Still unwatched** costs, for each child, the cheaper of its costs (1) and (2): nobody here will watch the child.
- **Watched by a child** is the same as unwatched, plus the cheapest extra cost of switching one child to its cost (1). A gallery with no children cannot be watched this way, and the infinite cost of the "guard here" case for an empty branch takes care of that.

An empty branch reports \`(infinity, 0, 0)\`: it cannot hold a guard and needs no watching. At the entrance hall, which has no parent, the answer is the cheaper of (1) and (2).

Each gallery is visited once with constant work: $O(n)$ time, and $O(h)$ space for the recursion, at most 150 levels here. Trying every set of guard posts is $O(2^n)$.

The tempting shortcut fails. "Post a guard on the parent of every unwatched leaf" is right when every post costs the same, but here a parent costing 1,000 above two leaves costing 1 each should leave the guards to the leaves.`,
  best: "O(n)",
  examples: [c([5, 1, null, 5]), c([1, 1, 1, 1, 1, 1, 1]), c([1000, 1, 1])],
  tests: [
    c([]),
    c([7]),
    c([3, 4]),
    c([4, 3]),
    c([1, 2, 3, 4, 5, 6, 7]),
    c([5, 1, 9, null, 1, 9, null, 1, null, 9]),
    c([2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]),
    c([1000, 1000, 1000, 1, null, null, 1, 1000, null, null, 1000]),
    ...generate(1031, 24, (r) => [randomLevels(r, r.int(0, 14), 8, 0.6, () => r.int(1, r.pick([3, 20, 1000])))] as [Levels], solve),
    ...generate(1032, 14, (r, i) => [randomLevels(r, r.int(15, 800), i % 3 === 0 ? 150 : 40, [0.55, 0.7, 0.95][i % 3], () => r.int(1, 1000))] as [Levels], solve),
    ...generate(1033, 3, (r, i) => [randomLevels(r, 40000, 150, [0.6, 0.75, 0.95][i], () => r.int(1, [1000, 1, 50][i]))] as [Levels], solve),
  ],
  hints: [
    "One number per gallery is not enough for its parent. In how many different situations can a gallery's branch be finished off?",
    "Return three costs from every gallery, each with everything below it watched: a guard here; no guard but a child's guard watches it; no guard and still unwatched, so the parent must post one.",
    "Guard here: own cost plus the cheapest of each child's three. Unwatched: for each child, the cheaper of its first two. Watched by a child: the same plus the cheapest switch of one child to its guarded cost. At the root, take the cheaper of the first two.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => ((i * 7919) % 1000) + 1)]`,
  tags: ["tree", "post-order"],
};
