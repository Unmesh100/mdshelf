import { type Animation, type Frame, type GraphView, type Mark } from "../../anim";

/** The tree written level by level, left to right, with null where a child is missing. */
type Input = (number | null)[];

type TreeNode = { value: number; left: number | null; right: number | null; parent: number | null; depth: number };

const MAX_NODES = 11;
const MAX_ENTRIES = 23;

/** Build the tree from its level-by-level list. Throws a friendly Error if the list does not describe a tree. */
function build(levels: Input): TreeNode[] {
  if (levels.length === 0 || levels[0] === null) throw new Error("The first entry is the root, so it must be a number.");
  const nodes: TreeNode[] = [{ value: levels[0], left: null, right: null, parent: null, depth: 0 }];
  const waiting = [0];
  let i = 1;
  while (waiting.length && i < levels.length) {
    const at = waiting.shift() as number;
    for (const side of ["left", "right"] as const) {
      if (i >= levels.length) break;
      const v = levels[i++];
      if (v === null) continue;
      nodes.push({ value: v, left: null, right: null, parent: at, depth: nodes[at].depth + 1 });
      nodes[at][side] = nodes.length - 1;
      waiting.push(nodes.length - 1);
    }
  }
  if (i < levels.length) throw new Error("There are more entries than places for children; a missing node has no children of its own.");
  return nodes;
}

/** Positions: left to right by in-order rank (so a valid tree reads in increasing order), top to bottom by depth. */
function layout(nodes: TreeNode[]): { x: number; y: number }[] {
  const order: number[] = [];
  const walk = (k: number | null) => {
    if (k === null) return;
    walk(nodes[k].left);
    order.push(k);
    walk(nodes[k].right);
  };
  walk(0);
  const rank = new Map(order.map((k, r) => [k, r]));
  const n = nodes.length;
  const deepest = Math.max(...nodes.map((t) => t.depth));
  const step = deepest === 0 ? 0 : Math.min(14, 48 / deepest);
  return nodes.map((t, k) => ({
    x: n === 1 ? 50 : Math.round((5 + (90 * (rank.get(k) as number)) / (n - 1)) * 10) / 10,
    y: Math.round((deepest === 0 ? 30 : 6 + t.depth * step) * 10) / 10,
  }));
}

function picture(nodes: TreeNode[], nodeMarks: Record<string, Mark>, edgeMarks: Record<string, Mark>): GraphView {
  const at = layout(nodes);
  return {
    nodes: nodes.map((t, k) => ({ id: `t${k}`, x: at[k].x, y: at[k].y, label: String(t.value) })),
    edges: nodes.flatMap((t, k) => (t.parent === null ? [] : [{ from: `t${t.parent}`, to: `t${k}` }])),
    nodeMarks: { ...nodeMarks },
    edgeMarks: { ...edgeMarks },
  };
}

/** Root first, then the left branch, then the right branch. */
function preorder(nodes: TreeNode[]): number[] {
  const out: number[] = [];
  const stack = [0];
  while (stack.length) {
    const k = stack.pop() as number;
    out.push(k);
    if (nodes[k].right !== null) stack.push(nodes[k].right as number);
    if (nodes[k].left !== null) stack.push(nodes[k].left as number);
  }
  return out;
}

/** The ancestors of a node from the root down, each with the side of it the node lies on. */
function ancestors(nodes: TreeNode[], k: number): { a: number; side: "left" | "right" }[] {
  const out: { a: number; side: "left" | "right" }[] = [];
  for (let child = k, p = nodes[k].parent; p !== null; child = p, p = nodes[p].parent) {
    out.unshift({ a: p, side: nodes[p].left === child ? "left" : "right" });
  }
  return out;
}

/** Edges on the path from the root down to a node. */
function pathEdges(nodes: TreeNode[], k: number, mark: Mark): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  for (let c = k, p = nodes[k].parent; p !== null; c = p, p = nodes[p].parent) marks[`t${p}>t${c}`] = mark;
  return marks;
}

const verdict = (nodes: TreeNode[], bad: number | null) => (bad === null ? "Valid search tree" : `Not valid: ${nodes[bad].value} is on the wrong side of a node above it`);

/** A random search tree, sometimes spoiled by one changed value. */
function randomTree(r: { int: (lo: number, hi: number) => number; next: () => number; shuffle: <T>(xs: T[]) => T[] }): Input {
  const count = r.int(3, MAX_NODES);
  const pool = r.shuffle(Array.from({ length: 60 }, (_, k) => k + 10)).slice(0, count);
  const nodes: { value: number; left: number | null; right: number | null }[] = [];
  for (const v of pool) {
    nodes.push({ value: v, left: null, right: null });
    const me = nodes.length - 1;
    if (me === 0) continue;
    let at = 0;
    for (;;) {
      const side = v < nodes[at].value ? "left" : "right";
      const next = nodes[at][side];
      if (next === null) {
        nodes[at][side] = me;
        break;
      }
      at = next;
    }
  }
  if (r.next() < 0.6) nodes[r.int(0, nodes.length - 1)].value = r.int(5, 80);
  const out: Input = [];
  const queue: (number | null)[] = [0];
  while (queue.length) {
    const k = queue.shift() as number | null;
    if (k === null) {
      out.push(null);
      continue;
    }
    out.push(nodes[k].value);
    queue.push(nodes[k].left, nodes[k].right);
  }
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

export const animation: Animation<Input> = {
  id: "seed-bank-tree-check",
  title: "Is the seed bank's search tree still in order?",
  pattern: "10-trees-and-tries",
  summary: "A seed bank files its packet numbers in a search tree: smaller numbers down the left, larger down the right. After hand edits, check that every number is on the correct side of every node above it.",
  presets: [
    { label: "A misfit deep down", input: [40, 22, 61, 15, 33, 52, 77, null, null, 28, 44] },
    { label: "Everything in order", input: [40, 22, 61, 15, 33, 52, 77, null, null, 28, 37] },
    { label: "One long branch", input: [5, null, 12, null, 19, null, 26, null, 33, null, 41] },
    { label: "A number filed twice", input: [30, 18, 45, 9, 30] },
  ],
  inputHint: "level by level, - for a missing child, e.g. 40, 22, 61, -, 33",
  dry: (levels) => {
    // The same tree the animation draws, as nodes with a value and two branches.
    type Node = { value: number; left: Node | null; right: Node | null };
    const nodes = build(levels);
    const node = (i: number | null): Node | null => (i === null ? null : { value: nodes[i].value, left: node(nodes[i].left), right: node(nodes[i].right) });
    return { root: node(0) };
  },
  parse(text) {
    const tokens = text.split(/[\s,]+/).filter(Boolean);
    if (tokens.length === 0) throw new Error("Write the tree level by level, e.g. 40, 22, 61, -, 33.");
    if (tokens.length > MAX_ENTRIES) throw new Error(`Use at most ${MAX_ENTRIES} entries, counting the gaps.`);
    const levels: Input = tokens.map((t) => {
      if (t === "-" || t.toLowerCase() === "none" || t.toLowerCase() === "null") return null;
      const v = Number(t);
      if (!Number.isInteger(v)) throw new Error(`"${t}" is not a whole number; write - for a missing child.`);
      if (v < 0 || v > 99) throw new Error("Packet numbers must be between 0 and 99.");
      return v;
    });
    const nodes = build(levels);
    if (nodes.length > MAX_NODES) throw new Error(`Use at most ${MAX_NODES} numbers, so the tree fits on screen.`);
    return levels;
  },
  format: (levels) => levels.map((v) => (v === null ? "-" : String(v))).join(", "),
  random: (r) => randomTree(r),
  approaches: [
    {
      label: "Brute force",
      cost: "O(n·h) time for height h, O(h) space",
      code: [
        "for each node y, root first, then left, then right:",
        "  for each ancestor a of y, from the root down:",
        "    if y is in a's left branch and y.value >= a.value:",
        "      return not valid",
        "    if y is in a's right branch and y.value <= a.value:",
        "      return not valid",
        "return valid",
      ],
      *run(levels) {
        const nodes = build(levels);
        const cleared = new Set<number>();
        let checks = 0;
        const shot = (line: number, note: string, y: number | null, a: number | null, extra: Record<string, Mark> = {}, vars: Frame["vars"] = {}): Frame => {
          const nodeMarks: Record<string, Mark> = {};
          for (const k of cleared) nodeMarks[`t${k}`] = "done";
          if (a !== null) nodeMarks[`t${a}`] = "compare";
          if (y !== null) nodeMarks[`t${y}`] = "active";
          Object.assign(nodeMarks, extra);
          return { line, note, vars: { ...vars, checks }, graph: picture(nodes, nodeMarks, y === null ? {} : pathEdges(nodes, y, "window")) };
        };
        for (const y of preorder(nodes)) {
          const above = ancestors(nodes, y);
          const v = nodes[y].value;
          yield shot(
            1,
            above.length === 0
              ? `${v} is the root: nothing above it to compare with.`
              : above.length === 1
                ? `Check ${v} against the one node above it, ${nodes[above[0].a].value}.`
                : `Check ${v} against all ${above.length} nodes above it, ${above.map((x) => nodes[x.a].value).join(", ")}, one by one.`,
            y,
            null,
            {},
            { y: v, a: undefined },
          );
          for (const { a, side } of above) {
            checks++;
            const av = nodes[a].value;
            const ok = side === "left" ? v < av : v > av;
            yield shot(
              side === "left" ? 3 : 5,
              `${v} is in ${av}'s ${side} branch, so it must be ${side === "left" ? "smaller" : "larger"} than ${av}: ${ok ? "it is." : "it is not."}`,
              y,
              a,
              {},
              { y: v, a: av, side },
            );
            if (!ok) {
              yield {
                line: side === "left" ? 4 : 6,
                note:
                  v === av
                    ? `${v} is filed twice: a search for ${v} stops at the upper copy and never reaches this one. ${checks} checks made.`
                    : `${v} breaks the rule of ${av}, so a search for ${v} from the root would turn the wrong way at ${av}. ${checks} checks made.`,
                vars: { y: v, a: av, side, checks },
                graph: picture(nodes, { [`t${y}`]: "active", [`t${a}`]: "compare" }, pathEdges(nodes, y, "window")),
                result: verdict(nodes, y),
              };
              return;
            }
          }
          cleared.add(y);
        }
        const all: Record<string, Mark> = Object.fromEntries(nodes.map((_, k) => [`t${k}`, "found" as Mark]));
        yield {
          line: 7,
          note: `Every node is on the right side of all its ancestors: a valid search tree. ${checks} checks, and a deep node pays for every level above it.`,
          vars: { checks },
          graph: picture(nodes, all, {}),
          result: verdict(nodes, null),
        };
      },
    },
    {
      label: "Pass the limits down",
      cost: "O(n) time, O(h) space",
      code: [
        "check(node, low, high):",
        "  if node is empty: return true",
        "  if not (low < node.value < high): return false",
        "  if not check(node.left, low, node.value): return false",
        "  return check(node.right, node.value, high)",
        "valid = check(root, -inf, +inf)",
      ],
      *run(levels) {
        const nodes = build(levels);
        const cleared = new Set<number>();
        let checks = 0;
        const show = (x: number) => (x === -Infinity ? "-inf" : x === Infinity ? "+inf" : x);
        // Depth-first, root then left then right, carrying the range each node must sit in.
        type Call = { k: number; low: number; high: number; line: number; how: string };
        const stack: Call[] = [{ k: 0, low: -Infinity, high: Infinity, line: 3, how: "" }];
        let bad: number | null = null;
        while (stack.length) {
          const { k, low, high, line, how } = stack.pop() as Call;
          const v = nodes[k].value;
          checks++;
          const ok = low < v && v < high;
          const marks: Record<string, Mark> = {};
          for (const c of cleared) marks[`t${c}`] = "done";
          marks[`t${k}`] = "active";
          const range = `${v} must lie strictly between ${show(low)} and ${show(high)}`;
          yield {
            line,
            note: k === 0 ? `The root may hold anything: ${range}. It does.` : `${how} ${range}: ${ok ? "it does." : "it does not."}`,
            vars: { node: v, low: show(low), high: show(high), checks },
            graph: picture(nodes, marks, pathEdges(nodes, k, "window")),
          };
          if (!ok) {
            bad = k;
            yield {
              line: 3,
              note: `${v} is outside (${show(low)}, ${show(high)}), the range every node above it allows, so this call returns false.`,
              vars: { node: v, low: show(low), high: show(high), checks },
              graph: picture(nodes, { ...marks, [`t${k}`]: "active" }, pathEdges(nodes, k, "window")),
            };
            break;
          }
          cleared.add(k);
          const { left, right } = nodes[k];
          if (right !== null) stack.push({ k: right, low: v, high, line: 5, how: `Go right of ${v}, so the lower limit rises to ${v}:` });
          if (left !== null) stack.push({ k: left, low, high: v, line: 4, how: `Go left of ${v}, so the upper limit drops to ${v}:` });
        }
        if (bad !== null) {
          yield {
            line: 6,
            note: `One bad node is enough: false travels all the way up, and nothing else is visited. ${checks} checks, one per node visited.`,
            vars: { node: nodes[bad].value, checks },
            graph: picture(nodes, { [`t${bad}`]: "active" }, pathEdges(nodes, bad, "window")),
            result: verdict(nodes, bad),
          };
          return;
        }
        const all: Record<string, Mark> = Object.fromEntries(nodes.map((_, k) => [`t${k}`, "found" as Mark]));
        yield {
          line: 6,
          note: `Every node sat inside its range: a valid search tree, after ${checks} checks. The two limits carried every ancestor's rule at once.`,
          vars: { checks },
          graph: picture(nodes, all, {}),
          result: verdict(nodes, null),
        };
      },
    },
  ],
};
