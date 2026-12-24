import { type Animation, type Frame, type GridView, type Mark } from "../../anim";

/** Two dance routines, one letter per move. */
type Input = { a: string; b: string };

const MAX_MOVES = 6;

const labels = (word: string) => ["–", ...word];
const answer = (k: number) => `${k} move${k === 1 ? "" : "s"} in common`;

function table(name: string, a: string, b: string, values: (number | string | null)[][], marks: Record<string, Mark>): GridView {
  return { name, values: values.map((row) => [...row]), rowLabels: labels(a), colLabels: labels(b), marks: { ...marks } };
}

export const animation: Animation<Input> = {
  id: "routines-in-step",
  title: "Moves two routines share in order",
  pattern: "13-dynamic-programming",
  summary: "Two dancers each wrote their routine as a string of moves, one letter per move. How many moves can line up between the two without changing either order, skipping moves where needed?",
  presets: [
    { label: "Three moves line up", input: { a: "LSJTR", b: "SLJRT" } },
    { label: "Nothing in common", input: { a: "LRSJ", b: "TKHM" } },
    { label: "Six moves each", input: { a: "LRSJTK", b: "KTJSRL" } },
    { label: "The same routine twice", input: { a: "SJTL", b: "SJTL" } },
  ],
  inputHint: "two routines as letters, e.g. LSJTR; SLJRT",
  parse(text) {
    const parts = text.split(";");
    if (parts.length !== 2) throw new Error("Put a semicolon between the two routines, e.g. LSJTR; SLJRT.");
    const [a, b] = parts.map((p) => p.replace(/\s+/g, "").toUpperCase());
    for (const w of [a, b]) {
      if (!w) throw new Error("Each routine needs at least one move.");
      if (!/^[A-Z]+$/.test(w)) throw new Error("Write each move as a single letter, A to Z.");
      if (w.length > MAX_MOVES) throw new Error(`Keep each routine to at most ${MAX_MOVES} moves; plain recursion grows very fast.`);
    }
    return { a, b };
  },
  format: ({ a, b }) => `${a}; ${b}`,
  random(r) {
    const letters = r.next() < 0.5 ? "LRSJ" : "LRSJTKH";
    return { a: r.word(r.int(2, MAX_MOVES), letters), b: r.word(r.int(2, MAX_MOVES), letters) };
  },
  approaches: [
    {
      label: "Plain recursion",
      cost: "O(2^(m+n)) time, O(m + n) space",
      code: [
        "shared(i, j):   # first i moves of A, first j of B",
        "  calls = calls + 1",
        "  if i == 0 or j == 0: return 0",
        "  if A[i] == B[j]:   # the i-th move of A, the j-th of B",
        "    return shared(i - 1, j - 1) + 1",
        "  return max(shared(i - 1, j), shared(i, j - 1))",
        "answer = shared(m, n)",
      ],
      *run({ a, b }) {
        const m = a.length;
        const n = b.length;
        const asked: (number | null)[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(null));
        let calls = 0;
        let distinct = 0;
        const name = "how many times each question shared(i, j) was asked";
        const shot = (line: number, note: string, i: number, j: number): Frame => {
          const marks: Record<string, Mark> = {};
          asked.forEach((row, r) => row.forEach((c, k) => { if (c !== null && c > 1) marks[`${r},${k}`] = "compare"; }));
          marks[`${i},${j}`] = "active";
          return {
            line,
            note,
            vars: { i, j, calls, "different questions": distinct },
            grid: table(name, a, b, asked.map((row) => row.map((c) => c ?? "")), marks),
          };
        };
        // Depth-first over the calls in the order the recursion makes them; returns the answer.
        function* shared(i: number, j: number): Generator<Frame, number, void> {
          calls++;
          if (asked[i][j] === null) {
            asked[i][j] = 0;
            distinct++;
          }
          asked[i][j] = (asked[i][j] as number) + 1;
          const times = asked[i][j] as number;
          const again = times === 2 ? " (asked twice now, and redone from scratch)" : times > 2 ? ` (asked ${times} times now)` : "";
          if (i === 0 || j === 0) {
            yield shot(3, `shared(${i}, ${j}): one routine is empty, so nothing lines up: 0${again}.`, i, j);
            return 0;
          }
          if (a[i - 1] === b[j - 1]) {
            yield shot(5, `shared(${i}, ${j}): both last moves are ${a[i - 1]}, so match them and ask shared(${i - 1}, ${j - 1})${again}.`, i, j);
            return (yield* shared(i - 1, j - 1)) + 1;
          }
          yield shot(6, `shared(${i}, ${j}): ${a[i - 1]} and ${b[j - 1]} differ, so one is unmatched: ask shared(${i - 1}, ${j}) and shared(${i}, ${j - 1})${again}.`, i, j);
          const up = yield* shared(i - 1, j);
          const left = yield* shared(i, j - 1);
          return Math.max(up, left);
        }
        const best = yield* shared(m, n);
        const marks: Record<string, Mark> = {};
        asked.forEach((row, r) => row.forEach((c, k) => { if (c !== null && c > 1) marks[`${r},${k}`] = "compare"; }));
        marks[`${m},${n}`] = "found";
        yield {
          line: 7,
          note:
            calls === distinct
              ? `shared(${m}, ${n}) = ${best}, after ${calls} calls. No question came up twice on this input, so nothing was redone; routines that differ more make the calls multiply.`
              : `shared(${m}, ${n}) = ${best}, after ${calls} calls, though there are only ${distinct} different questions. Shaded cells were asked more than once.`,
          vars: { calls, "different questions": distinct, answer: best },
          grid: table(name, a, b, asked.map((row) => row.map((c) => c ?? "")), marks),
          result: answer(best),
        };
      },
    },
    {
      label: "Fill the table",
      cost: "O(m·n) time, O(m·n) space",
      code: [
        "table = (m + 1) × (n + 1), row 0 and column 0 all 0",
        "for i from 1 to m:",
        "  for j from 1 to n:",
        "    if A[i] == B[j]:",
        "      table[i][j] = table[i - 1][j - 1] + 1",
        "    else:",
        "      table[i][j] = max(table[i - 1][j], table[i][j - 1])",
        "return table[m][n]",
      ],
      *run({ a, b }) {
        const m = a.length;
        const n = b.length;
        const t: (number | null)[][] = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 || j === 0 ? 0 : null)));
        let cells = 0;
        const name = "shared(i, j): moves in common, first i of A and first j of B";
        yield {
          line: 1,
          note: "Row 0 and column 0 are an empty routine, so 0. Every other cell will be worked out once, from cells already filled.",
          vars: { cells },
          grid: table(name, a, b, t, {}),
        };
        for (let i = 1; i <= m; i++) {
          for (let j = 1; j <= n; j++) {
            cells++;
            if (a[i - 1] === b[j - 1]) {
              t[i][j] = (t[i - 1][j - 1] as number) + 1;
              yield {
                line: 5,
                note: `${a[i - 1]} and ${b[j - 1]} match: take the cell up and to the left, ${t[i - 1][j - 1]}, plus this pair: ${t[i][j]}.`,
                vars: { i, j, "A[i]": a[i - 1], "B[j]": b[j - 1], cells },
                grid: table(name, a, b, t, { [`${i - 1},${j - 1}`]: "compare", [`${i},${j}`]: "active" }),
              };
            } else {
              const up = t[i - 1][j] as number;
              const left = t[i][j - 1] as number;
              t[i][j] = Math.max(up, left);
              yield {
                line: 7,
                note: `${a[i - 1]} and ${b[j - 1]} differ: drop one or the other and keep the better of the cell above (${up}) and the cell to the left (${left}): ${t[i][j]}.`,
                vars: { i, j, "A[i]": a[i - 1], "B[j]": b[j - 1], cells },
                grid: table(name, a, b, t, { [`${i - 1},${j}`]: "compare", [`${i},${j - 1}`]: "compare", [`${i},${j}`]: "active" }),
              };
            }
          }
        }
        // Walk back from the corner to recover one order of shared moves.
        const marks: Record<string, Mark> = {};
        const moves: string[] = [];
        let i = m;
        let j = n;
        while (i > 0 && j > 0) {
          if (a[i - 1] === b[j - 1]) {
            marks[`${i},${j}`] = "found";
            moves.unshift(a[i - 1]);
            i--;
            j--;
          } else if ((t[i - 1][j] as number) >= (t[i][j - 1] as number)) i--;
          else j--;
        }
        const best = t[m][n] as number;
        yield {
          line: 8,
          note: `The corner holds ${best}, after ${cells} cells worked out once each.${best ? ` Walking back through the matches gives one shared order: ${moves.join(", ")}.` : ""}`,
          vars: { cells, answer: best },
          grid: table(name, a, b, t, { ...marks, [`${m},${n}`]: best ? (marks[`${m},${n}`] ?? "window") : "window" }),
          result: answer(best),
        };
      },
    },
  ],
};
