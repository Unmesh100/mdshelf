import { type Animation, type Frame, type GridView, type Mark } from "../../anim";

/** The floor, one string per row: S entrance, G alarm panel, # display case, . open floor. */
type Input = string[];

const MAX_SIDE = 8;
const STEPS: [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const at = (r: number, c: number) => `(${r},${c})`;
const steps = (d: number) => `${d} step${d === 1 ? "" : "s"}`;

function find(rows: Input, ch: string): [number, number] {
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].indexOf(ch);
    if (c >= 0) return [r, c];
  }
  return [0, 0];
}

function neighbours(rows: Input, r: number, c: number): [number, number][] {
  return STEPS.map(([dr, dc]) => [r + dr, c + dc] as [number, number]).filter(([y, x]) => y >= 0 && x >= 0 && y < rows.length && x < rows[0].length && rows[y][x] !== "#");
}

/** The floor as a table: # for cases, the distance once known, G for the panel until it is reached. */
function floor(rows: Input, dist: (number | null)[][], extra: Record<string, Mark>): GridView {
  const marks: Record<string, Mark> = {};
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === "#") marks[`${r},${c}`] = "dim";
      else if (dist[r][c] !== null) marks[`${r},${c}`] = "done";
    }),
  );
  Object.assign(marks, extra);
  return {
    name: "steps from the entrance (# = display case, G = alarm panel)",
    values: rows.map((row, r) => [...row].map((ch, c) => (ch === "#" ? "#" : dist[r][c] !== null ? dist[r][c] : ch === "G" ? "G" : ""))),
    rowLabels: rows.map((_, r) => String(r)),
    colLabels: [...rows[0]].map((_, c) => String(c)),
    marks,
  };
}

/** Walk back from the panel through squares one step nearer each time. */
function routeMarks(rows: Input, dist: (number | null)[][], goal: [number, number]): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  let [r, c] = goal;
  marks[`${r},${c}`] = "found";
  while (dist[r][c] !== 0) {
    const d = dist[r][c] as number;
    const back = neighbours(rows, r, c).find(([y, x]) => dist[y][x] === d - 1);
    if (!back) break;
    [r, c] = back;
    marks[`${r},${c}`] = "found";
  }
  return marks;
}

const answer = (d: number | null) => (d === null ? "No route" : steps(d));

/** "a", "a and b", "a, b and c". */
const listing = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export const animation: Animation<Input> = {
  id: "night-guard-fewest-steps",
  title: "The night guard's fewest steps",
  pattern: "11-graphs",
  summary: "A night guard crosses a museum floor, moving up, down, left or right, and cannot walk through display cases. What is the fewest steps from the entrance S to the alarm panel G?",
  presets: [
    {
      label: "Two ways round",
      input: ["S.#...", "..#.#.", ".##.#.", "....#G", ".#...."],
    },
    { label: "Panel walled off", input: ["S..#.", ".#.#.", "...#G"] },
    { label: "An open floor", input: ["S...", "....", "....", "...G"] },
    { label: "Right next door", input: [".S.", "#G#"] },
  ],
  inputHint: "rows split by /, e.g. S.#. / ..#G / ....",
  dry: (rows) => {
    const at = (ch: string) => {
      const r = rows.findIndex((row) => row.includes(ch));
      return r < 0 ? null : [r, rows[r].indexOf(ch)];
    };
    return { grid: rows, start: at("S"), goal: at("G") };
  },
  parse(text) {
    const rows = text
      .split(/[\/\n]+/)
      .map((row) => row.replace(/\s+/g, "").toUpperCase())
      .filter(Boolean);
    if (rows.length === 0) throw new Error("Write the floor as rows split by /, e.g. S.#. / ..#G.");
    if (rows.length > MAX_SIDE || rows.some((row) => row.length > MAX_SIDE)) throw new Error(`Keep the floor to at most ${MAX_SIDE} rows of ${MAX_SIDE} squares.`);
    if (rows.some((row) => row.length !== rows[0].length)) throw new Error("Every row must have the same number of squares.");
    if (rows.some((row) => /[^SG.#]/.test(row))) throw new Error("Use only S (entrance), G (alarm panel), . (open floor) and # (display case).");
    const count = (ch: string) => rows.join("").split(ch).length - 1;
    if (count("S") !== 1 || count("G") !== 1) throw new Error("Put exactly one S and one G on the floor.");
    return rows;
  },
  format: (rows) => rows.join(" / "),
  random(r) {
    const h = r.int(3, 6);
    const w = r.int(3, 7);
    const cells: string[][] = Array.from({ length: h }, () => Array.from({ length: w }, () => (r.next() < 0.28 ? "#" : ".")));
    const spots = r.shuffle(Array.from({ length: h * w }, (_, k) => k)).slice(0, 2);
    cells[Math.floor(spots[0] / w)][spots[0] % w] = "S";
    cells[Math.floor(spots[1] / w)][spots[1] % w] = "G";
    return cells.map((row) => row.join(""));
  },
  approaches: [
    {
      label: "Rescan every ring",
      cost: "O((R·C)²) time, O(R·C) space",
      code: [
        "dist[start] = 0; ring = 0",
        "repeat:",
        "  ring = ring + 1; grew = false",
        "  for each open square s with no dist yet, row by row:",
        "    if a neighbour of s has dist ring - 1:",
        "      dist[s] = ring; grew = true",
        "  if the goal has a dist: return dist[goal]",
        "  if not grew: return no route",
      ],
      *run(rows) {
        const dist: (number | null)[][] = rows.map((row) => [...row].map(() => null));
        const [sr, sc] = find(rows, "S");
        const goal = find(rows, "G");
        dist[sr][sc] = 0;
        let ring = 0;
        let looked = 0;
        const distinct = new Set<string>();
        const tally = () => (looked > distinct.size ? `${looked} looks at just ${distinct.size} squares, rescanned ring after ring.` : `${looked} squares looked at.`);
        const shot = (line: number, note: string, extra: Record<string, Mark> = {}): Frame => ({
          line,
          note,
          vars: { ring, looked },
          grid: floor(rows, dist, extra),
        });
        yield shot(1, `The entrance ${at(sr, sc)} is 0 steps away. Without a queue, each new ring is found by scanning the whole floor.`, { [`${sr},${sc}`]: "active" });
        for (;;) {
          ring++;
          let grew = false;
          const fresh: Record<string, Mark> = {};
          yield shot(3, `Ring ${ring}: scan every unreached square, row by row, for one next to a square ${steps(ring - 1)} away.`);
          for (let r = 0; r < rows.length; r++) {
            for (let c = 0; c < rows[0].length; c++) {
              if (rows[r][c] === "#" || dist[r][c] !== null) continue;
              looked++;
              distinct.add(`${r},${c}`);
              const from = neighbours(rows, r, c).find(([y, x]) => dist[y][x] === ring - 1);
              if (from) {
                dist[r][c] = ring;
                grew = true;
                yield shot(6, `${at(r, c)} is next to ${at(from[0], from[1])}, which is ${steps(ring - 1)} away, so ${at(r, c)} is ${steps(ring)} away.`, {
                  ...fresh,
                  [`${from[0]},${from[1]}`]: "compare",
                  [`${r},${c}`]: "active",
                });
                fresh[`${r},${c}`] = "window";
              } else {
                yield shot(5, `${at(r, c)} has no neighbour ${steps(ring - 1)} away, so it waits; a later scan will look at it again.`, { ...fresh, [`${r},${c}`]: "active" });
              }
            }
          }
          const gd = dist[goal[0]][goal[1]];
          if (gd !== null) {
            yield {
              line: 7,
              note: `The panel got a distance in ring ${ring}: ${steps(gd)}. ${tally()}`,
              vars: { ring, looked },
              grid: floor(rows, dist, routeMarks(rows, dist, goal)),
              result: answer(gd),
            };
            return;
          }
          if (!grew) {
            yield {
              line: 8,
              note: `Ring ${ring} reached no new square, so the panel is cut off. ${tally()}`,
              vars: { ring, looked },
              grid: floor(rows, dist, { [`${goal[0]},${goal[1]}`]: "compare" }),
              result: answer(null),
            };
            return;
          }
        }
      },
    },
    {
      label: "Breadth-first search",
      cost: "O(R·C) time, O(R·C) space",
      code: [
        "dist[start] = 0; queue = [start]",
        "while queue is not empty:",
        "  s = take from the front of queue",
        "  if s is the goal: return dist[s]",
        "  for each open neighbour n of s:",
        "    if n has no dist yet:",
        "      dist[n] = dist[s] + 1; add n to the back",
        "return no route",
      ],
      *run(rows) {
        const dist: (number | null)[][] = rows.map((row) => [...row].map(() => null));
        const [sr, sc] = find(rows, "S");
        const goal = find(rows, "G");
        dist[sr][sc] = 0;
        const queue: [number, number][] = [[sr, sc]];
        let looked = 0;
        const shot = (line: number, note: string, extra: Record<string, Mark>, added = 0): Frame => {
          const inQueue: Record<string, Mark> = {};
          for (const [y, x] of queue) inQueue[`${y},${x}`] = "window";
          const qMarks: Record<number, Mark> = {};
          for (let k = queue.length - added; k < queue.length; k++) qMarks[k] = "compare";
          return {
            line,
            note,
            vars: { looked, "queue size": queue.length },
            grid: floor(rows, dist, { ...inQueue, ...extra }),
            lists: [{ name: "queue", kind: "queue", items: queue.map(([y, x]) => at(y, x)), marks: qMarks }],
          };
        };
        yield shot(1, `The entrance ${at(sr, sc)} is 0 steps away and waits in the queue. The queue hands out squares nearest first.`, {});
        while (queue.length) {
          const [r, c] = queue.shift() as [number, number];
          looked++;
          const d = dist[r][c] as number;
          if (r === goal[0] && c === goal[1]) {
            yield {
              line: 4,
              note: `Take ${at(r, c)}: the panel, ${steps(d)} away. Every square nearer than that left the queue first, so no shorter route exists.`,
              vars: { looked, "queue size": queue.length },
              grid: floor(rows, dist, routeMarks(rows, dist, goal)),
              lists: [{ name: "queue", kind: "queue", items: queue.map(([y, x]) => at(y, x)) }],
              result: answer(d),
            };
            return;
          }
          yield shot(3, `Take ${at(r, c)} from the front: it is ${steps(d)} away. It is looked at once and never again.`, { [`${r},${c}`]: "active" });
          const added: string[] = [];
          for (const [y, x] of neighbours(rows, r, c)) {
            if (dist[y][x] !== null) continue;
            dist[y][x] = d + 1;
            queue.push([y, x]);
            added.push(at(y, x));
          }
          if (added.length) {
            yield shot(
              7,
              `${listing(added)} ${added.length === 1 ? "has" : "have"} no distance yet: ${steps(d + 1)}, to the back of the queue, behind everything nearer.`,
              { [`${r},${c}`]: "active" },
              added.length,
            );
          }
        }
        yield {
          line: 8,
          note: `The queue is empty: every square the entrance can reach has been taken, and the panel was not among them. ${looked} squares looked at.`,
          vars: { looked, "queue size": 0 },
          grid: floor(rows, dist, { [`${goal[0]},${goal[1]}`]: "compare" }),
          lists: [{ name: "queue", kind: "queue", items: [] }],
          result: answer(null),
        };
      },
    },
  ],
};
