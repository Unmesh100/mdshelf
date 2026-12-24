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

/** Reference: pass the highest altitude so far down the tree, with an explicit stack. */
function solve(levels: Levels): number {
  const root = treeFromLevels(levels);
  if (!root) return 0;
  let count = 0;
  const stack: [TNode, number][] = [[root, root.value]];
  while (stack.length) {
    const [node, highest] = stack.pop() as [TNode, number];
    if (node.value >= highest) count++;
    const top = Math.max(highest, node.value);
    if (node.left) stack.push([node.left, top]);
    if (node.right) stack.push([node.right, top]);
  }
  return count;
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
  id: "trail-viewpoints",
  title: "Junctions With a Clear View Back",
  pattern: "10-trees-and-tries",
  difficulty: "Easy",
  summary: "Count the points of a branching trail network that are at least as high as everything on the way to them.",
  statement: `A hill-walking club maps the paths that leave its car park. At the car park, and at every junction after it, the path splits into at most two new paths, and paths never meet again, so the map is a binary tree with the car park at its root.

\`levels\` lists the altitude of every point on the map, in metres, level by level and left to right, with \`null\` (\`None\` in Python) where a junction is missing. Only points that exist have their two children listed: \`[5, 2, 8, null, 7]\` means 5 is the root, its children are 2 and 8, and 2 has no left child and 7 as its right child. The starter code's \`tree_from_levels\` (\`treeFromLevels\`) builds the tree for you.

A point has a **clear view back** if it is at least as high as every point on the way from the car park to it. The car park itself always has one. Return how many points have a clear view back. For an empty map, return \`0\`.

**Constraints:** the map has from 0 to 100,000 points, it is at most 150 levels deep, and each altitude is a whole number from 0 to 4,000.`,
  params: ["levels"],
  entry: { python: "clear_views", javascript: "clearViews" },
  starter: {
    python: `${TREE_PY}

def clear_views(levels):
    # root = tree_from_levels(levels) builds the tree.
    # Return how many points are at least as high as every point above them.
    pass
`,
    javascript: `${TREE_JS}
function clearViews(levels) {
  // const root = treeFromLevels(levels) builds the tree.
  // Return how many points are at least as high as every point above them.
}
`,
  },
  solution: {
    python: `${TREE_PY}

def clear_views(levels):
    root = tree_from_levels(levels)
    if root is None:
        return 0
    count = 0
    stack = [(root, root.value)]         # each point with the highest altitude on the way to it
    while stack:
        node, highest = stack.pop()
        if node.value >= highest:
            count += 1
        highest = max(highest, node.value)   # what the children inherit
        for child in (node.left, node.right):
            if child is not None:
                stack.append((child, highest))
    return count
`,
    javascript: `${TREE_JS}
function clearViews(levels) {
  const root = treeFromLevels(levels);
  if (!root) return 0;
  let count = 0;
  const stack = [[root, root.value]];   // each point with the highest altitude on the way to it
  while (stack.length) {
    const [node, highest] = stack.pop();
    if (node.value >= highest) count++;
    const passDown = Math.max(highest, node.value); // what the children inherit
    if (node.left) stack.push([node.left, passDown]);
    if (node.right) stack.push([node.right, passDown]);
  }
  return count;
}
`,
  },
  explanation: `This is information flowing **downwards**. To decide about one point, you need one fact from above it: the highest altitude on the way from the car park. A parent knows that fact for itself, so it can hand each child the larger of that and its own altitude.

The contract is: "given a point and the highest altitude above it, count the clear views in its branch". A point counts itself if its altitude is at least the highest above it, then passes the new highest down to both children. Start the car park with its own altitude, so it always counts.

Every point is visited once with constant work, so the time is $O(n)$ and the extra space is the depth of the walk, at most 150 here. The listing keeps its own stack of \`(point, highest so far)\` pairs instead of recursing; a recursive version with the highest altitude as a parameter is just as correct and, at this depth, just as safe. Walking back up to the car park from every point instead costs $O(n \\cdot h)$ for a tree of height $h$, which becomes $O(n^2)$ on a long, thin map.

"At least as high" means \`>=\`: a point exactly as high as the highest point above it still has a clear view. And in JavaScript, test whether a child exists with \`if (node.left)\`, never \`if (node.left.value)\`, because an altitude of 0 is a real point.`,
  best: "O(n)",
  examples: [c([40, 35, 52, 38, 41, null, 50, null, null, 45, null, 52]), c([10, 10, 9]), c([])],
  tests: [
    c([0]),
    c([3, 2, 1]),
    c([1, 2, 3, 4, 5, 6, 7]),
    c([5, 5, 5, 5, null, null, 5]),
    c([4000, 0, 0, null, 4000]),
    c([7, null, 6, null, 8, null, 7, null, 9]),
    c([2, 1, 3, null, 2, 1, null, null, 3]),
    ...generate(1011, 20, (r) => [randomLevels(r, r.int(0, 12), 8, 0.6, () => r.int(0, 9))] as [Levels], solve),
    ...generate(1012, 14, (r, i) => [randomLevels(r, r.int(13, 800), i % 3 === 0 ? 150 : 40, [0.55, 0.7, 0.9][i % 3], () => r.int(0, 4000))] as [Levels], solve),
    c(randomLevels({ next: () => 0, int: () => 0 } as unknown as Rng, 150, 150, 0, (() => {
      let x = 0;
      return () => (x = (x * 37 + 11) % 4001);
    })())),
    ...generate(1013, 2, (r) => [randomLevels(r, 50000, 150, 0.62, () => r.int(0, 4000))] as [Levels], solve),
  ],
  hints: [
    "To decide about one point you need a single fact about the points above it. Which one?",
    "Pass the highest altitude so far down the tree: each point compares itself with it, then hands the larger of the two to its children.",
    "Start at the car park with its own altitude, walk every point once (recursively, or with your own stack of pairs), and count the points at least as high as what they inherited.",
  ],
  limitMs: 3000,
  growth: `(n) => [Array.from({ length: n }, (_, i) => (i * 37) % 4001)]`,
  tags: ["tree", "depth-first"],
};
