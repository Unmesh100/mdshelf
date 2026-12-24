import { parseInts, type Animation, type ArrayView, type Cell, type GraphView, type Mark } from "../../anim";

type Input = { scores: number[]; k: number };

const STREAM = "scores, in the order the games end";

/** Where each heap position sits in the tree picture: top-down by level. */
const SPOTS: [number, number][] = [
  [50, 8],
  [26, 30],
  [74, 30],
  [13, 52],
  [39, 52],
  [61, 52],
  [87, 52],
];

/** One board entry: the score and the game it came from. */
type Entry = { v: number; game: number };

const comparisons = (n: number) => `${n} comparison${n === 1 ? "" : "s"}`;

const answer = (board: Entry[]) => `Board: ${board.map((e) => e.v).sort((a, b) => b - a).join(", ")}`;

/** The stream with the current game active, games that missed or were pushed off dimmed. */
function stream(scores: number[], i: number | undefined, out: boolean[], extra: Record<number, Mark> = {}): ArrayView {
  const marks: Record<number, Mark> = {};
  out.forEach((o, g) => {
    if (o) marks[g] = "dim";
  });
  if (i !== undefined) marks[i] = "active";
  return { name: STREAM, values: [...scores], pointers: i === undefined ? {} : { game: i }, marks: { ...marks, ...extra } };
}

function finalStream(scores: number[], board: Entry[]): ArrayView {
  const marks: Record<number, Mark> = {};
  scores.forEach((_, g) => (marks[g] = "dim"));
  for (const e of board) marks[e.game] = "found";
  return { name: STREAM, values: [...scores], marks };
}

export const animation: Animation<Input> = {
  id: "high-score-board",
  title: "A high-score board with k places",
  pattern: "08-heaps",
  summary: "A pinball machine shows the k best scores. Games end one at a time; keep the board up to date without storing every game, then list it best first.",
  presets: [
    { label: "A busy evening, 5 places", input: { scores: [120, 45, 310, 80, 275, 60, 400, 150, 90, 330, 70, 100], k: 5 } },
    { label: "Nothing beats the early scores", input: { scores: [500, 480, 470, 30, 40, 20, 10, 60], k: 3 } },
    { label: "Every game beats the last", input: { scores: [10, 20, 30, 40, 50, 60, 70], k: 3 } },
    { label: "Fewer games than places", input: { scores: [70, 20], k: 3 } },
  ],
  inputHint: "scores in order; places on the board, e.g. 120, 45, 310, 80, 275; 3",
  parse(text) {
    const [left, right, extra] = text.split(";");
    if (right === undefined || extra !== undefined) throw new Error("Write the scores, a semicolon, then the number of places.");
    const scores = parseInts(left, "scores");
    const ks = parseInts(right, "number of places");
    if (scores.length < 1 || scores.length > 12) throw new Error("Use between 1 and 12 scores.");
    if (scores.some((s) => s < 0 || s > 999)) throw new Error("Each score must be from 0 to 999.");
    if (ks.length !== 1) throw new Error("Give one number of places after the semicolon.");
    const [k] = ks;
    if (k < 1 || k > 7) throw new Error("The board can have from 1 to 7 places.");
    return { scores, k };
  },
  format: ({ scores, k }) => `${scores.join(", ")}; ${k}`,
  random(r) {
    const n = r.int(5, 12);
    // Half the time a strong start, so most later games miss the board.
    const scores = r.next() < 0.5 ? r.ints(n, 1, 99).map((x) => x * 10) : r.ints(n, 1, 99).map((x) => x * 10).sort((a, b) => b - a).map((x) => (r.next() < 0.3 ? x / 2 : x));
    return { scores, k: r.int(2, 5) };
  },
  approaches: [
    {
      label: "Plain list",
      cost: "O(n·k) time, O(k) space",
      code: [
        "board = empty list",
        "for each score s:",
        "  if board has fewer than k: add s; next",
        "  low = the lowest on the board, checking all k",
        "  if s > low: replace low with s",
        "return the board, best first",
      ],
      *run({ scores, k }) {
        const board: Entry[] = [];
        const out = scores.map(() => false);
        let compared = 0;
        const boardView = (marks: Record<number, Mark> = {}): ArrayView => ({
          name: "board, in no order",
          values: Array.from({ length: k }, (_, x): Cell => (x < board.length ? board[x].v : null)),
          marks,
        });
        yield {
          line: 1,
          note: `The board has ${k} places, kept as a plain list in no particular order.`,
          vars: { k, compared },
          arrays: [stream(scores, undefined, out), boardView()],
        };
        for (let i = 0; i < scores.length; i++) {
          const s = scores[i];
          if (board.length < k) {
            board.push({ v: s, game: i });
            yield {
              line: 3,
              note: `${s}: the board has a free place, so it goes straight on.`,
              vars: { s, k, compared },
              arrays: [stream(scores, i, out), boardView({ [board.length - 1]: "active" })],
            };
            continue;
          }
          let low = 0;
          yield {
            line: 4,
            note: `${s}: the board is full. To know whether it gets on, find the lowest entry. Start with ${board[0].v}.`,
            vars: { s, low: board[0].v, k, compared },
            arrays: [stream(scores, i, out), boardView({ 0: "active" })],
          };
          for (let x = 1; x < k; x++) {
            compared++;
            const lower = board[x].v < board[low].v;
            if (lower) low = x;
            yield {
              line: 4,
              note: lower ? `${board[x].v} is lower: the lowest so far.` : `${board[x].v} is not lower than ${board[low].v}.`,
              vars: { s, low: board[low].v, k, compared },
              arrays: [stream(scores, i, out), boardView({ [low]: "active", ...(lower ? {} : { [x]: "compare" }) })],
            };
          }
          compared++;
          if (s > board[low].v) {
            const gone = board[low];
            out[gone.game] = true;
            board[low] = { v: s, game: i };
            yield {
              line: 5,
              note: `${s} beats the lowest, ${gone.v}, which leaves the board. That took ${k} comparisons for this one game.`,
              vars: { s, low: gone.v, k, compared },
              arrays: [stream(scores, i, out), boardView({ [low]: "found" })],
            };
          } else {
            out[i] = true;
            yield {
              line: 5,
              note: `${s} does not beat the lowest, ${board[low].v}, so it misses the board. All ${k} entries were read to learn that.`,
              vars: { s, low: board[low].v, k, compared },
              arrays: [stream(scores, i, out), boardView({ [low]: "compare" })],
            };
          }
        }
        yield {
          line: 6,
          note:
            scores.length <= k
              ? "The board never filled, so every score is on it, sorted best first. No comparisons were needed."
              : `Sorted best first. ${comparisons(compared)}: once the board was full, every game cost ${k}, whether it got on or not.`,
          vars: { k, compared },
          arrays: [finalStream(scores, board), { name: "board, best first", values: board.map((e) => e.v).sort((a, b) => b - a) }],
          result: answer(board),
        };
      },
    },
    {
      label: "Min-heap",
      cost: "O(n log k) time, O(k) space",
      code: [
        "board = empty min-heap (lowest at the root)",
        "for each score s:",
        "  if size < k: push s, then sift it up",
        "  else if s > board[0]:",
        "    board[0] = s, then sift it down",
        "  else: s misses the board",
        "return the board, best first",
      ],
      *run({ scores, k }) {
        const heap: Entry[] = [];
        const out = scores.map(() => false);
        let compared = 0;
        let swaps = 0;
        const list = (marks: Record<number, Mark>): ArrayView => ({
          name: "board as a heap list",
          values: Array.from({ length: k }, (_, x): Cell => (x < heap.length ? heap[x].v : null)),
          marks,
        });
        const tree = (marks: Record<number, Mark>, edge?: [number, number]): GraphView => ({
          nodes: heap.map((e, x) => ({ id: `p${x}`, x: SPOTS[x][0], y: SPOTS[x][1], label: String(e.v) })),
          edges: heap.slice(1).map((_, c) => ({ from: `p${Math.floor(c / 2)}`, to: `p${c + 1}` })),
          directed: false,
          nodeMarks: Object.fromEntries(Object.entries(marks).map(([x, m]) => [`p${x}`, m])),
          edgeMarks: edge ? { [`p${edge[0]}>p${edge[1]}`]: "compare" } : {},
        });
        const draw = (i: number | undefined, marks: Record<number, Mark>, edge?: [number, number]) => ({
          arrays: [stream(scores, i, out), list(marks)],
          graph: tree(marks, edge),
        });
        yield {
          line: 1,
          note: "Keep the board as a min-heap: every parent is no higher than its children, so the lowest score on the board sits at the root.",
          vars: { k, compared, swaps },
          ...draw(undefined, {}),
        };
        for (let i = 0; i < scores.length; i++) {
          const s = scores[i];
          if (heap.length < k) {
            heap.push({ v: s, game: i });
            let at = heap.length - 1;
            yield {
              line: 3,
              note: at === 0 ? `${s}: the board is empty, so it becomes the root.` : `${s}: there is a free place. Put it in the next free leaf, position ${at}, then compare it with its parent.`,
              vars: { s, k, compared, swaps },
              ...draw(i, { [at]: "active" }),
            };
            while (at > 0) {
              const up = Math.floor((at - 1) / 2);
              compared++;
              if (heap[at].v < heap[up].v) {
                [heap[at], heap[up]] = [heap[up], heap[at]];
                swaps++;
                yield {
                  line: 3,
                  note: `${s} is lower than its parent ${heap[at].v}, so they swap: ${s} moves up to position ${up}.`,
                  vars: { s, k, compared, swaps },
                  ...draw(i, { [up]: "active", [at]: "compare" }, [up, at]),
                };
                at = up;
              } else {
                yield {
                  line: 3,
                  note: `${s} is not lower than its parent ${heap[up].v}: the heap rule holds, so it stays at position ${at}.`,
                  vars: { s, k, compared, swaps },
                  ...draw(i, { [at]: "active", [up]: "compare" }, [up, at]),
                };
                break;
              }
            }
            continue;
          }
          compared++;
          const root = heap[0];
          if (s <= root.v) {
            out[i] = true;
            yield {
              line: 6,
              note: `${s} is not above the root, ${root.v}, the lowest score on the board, so it cannot get on. One comparison settled it.`,
              vars: { s, root: root.v, k, compared, swaps },
              ...draw(i, { 0: "compare" }),
            };
            continue;
          }
          out[root.game] = true;
          heap[0] = { v: s, game: i };
          yield {
            line: 5,
            note: `${s} beats the root, ${root.v}, the lowest on the board. ${root.v} leaves and ${s} takes the root, which may break the heap rule below it.`,
            vars: { s, root: root.v, k, compared, swaps },
            ...draw(i, { 0: "active" }),
          };
          let at = 0;
          while (2 * at + 1 < heap.length) {
            const left = 2 * at + 1;
            const right = left + 1;
            let child = left;
            if (right < heap.length) {
              compared++;
              if (heap[right].v < heap[left].v) child = right;
            }
            compared++;
            const kids = right < heap.length ? `Children ${heap[left].v} and ${heap[right].v}; the smaller is ${heap[child].v}.` : `Its one child is ${heap[child].v}.`;
            if (heap[child].v < heap[at].v) {
              [heap[at], heap[child]] = [heap[child], heap[at]];
              swaps++;
              yield {
                line: 5,
                note: `${kids} ${s} is higher, so swap with the smaller child, which can sit above its sibling.`,
                vars: { s, k, compared, swaps },
                ...draw(i, { [child]: "active", [at]: "compare" }, [at, child]),
              };
              at = child;
            } else {
              yield {
                line: 5,
                note: `${kids} ${s} is not higher, so the heap rule holds again.`,
                vars: { s, k, compared, swaps },
                ...draw(i, { [at]: "active", [child]: "compare" }, [at, child]),
              };
              break;
            }
          }
        }
        const marks: Record<number, Mark> = {};
        heap.forEach((_, x) => (marks[x] = "found"));
        yield {
          line: 7,
          note:
            scores.length <= k
              ? `The board never filled, so every score is on it. Sorted best first; ${comparisons(compared)} were spent keeping the heap rule.`
              : `Sorted best first. ${comparisons(compared)}: a game that misses costs one, and one that gets on walks at most one path of the tree, about log k levels.`,
          vars: { k, compared, swaps },
          arrays: [finalStream(scores, heap), list(marks), { name: "board, best first", values: heap.map((e) => e.v).sort((a, b) => b - a) }],
          graph: tree(marks),
          result: answer(heap),
        };
      },
    },
  ],
};
