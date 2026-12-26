import { type Animation, type Frame, type GridView, type Mark } from "../../anim";

/** Booking requests as [start hour, end hour], in the order they arrived. */
type Input = [number, number][];

const MAX_REQUESTS = 8;
const OPEN = 8;
const CLOSE = 22;

const letter = (k: number) => String.fromCharCode(65 + k);
const span = ([s, e]: [number, number]) => `${s}–${e}`;
const name = (reqs: Input, k: number) => `${letter(k)} (${span(reqs[k])})`;
const clash = (a: [number, number], b: [number, number]) => a[0] < b[1] && b[0] < a[1];
const answer = (k: number) => `${k} session${k === 1 ? "" : "s"}`;

/**
 * The day as a table: one row per request (in the given order), one column per hour.
 * rowMarks colours a whole request.
 */
function timeline(reqs: Input, order: number[], rowMarks: Record<number, Mark>): GridView {
  const from = Math.min(...reqs.map((q) => q[0]));
  const to = Math.max(...reqs.map((q) => q[1]));
  const hours = Array.from({ length: to - from }, (_, h) => from + h);
  const marks: Record<string, Mark> = {};
  order.forEach((k, row) => {
    const m = rowMarks[k];
    if (!m) return;
    hours.forEach((h, col) => {
      if (h >= reqs[k][0] && h < reqs[k][1]) marks[`${row},${col}`] = m;
    });
  });
  return {
    name: "booth requests through the day (each cell is one hour)",
    values: order.map((k) => hours.map((h) => (h >= reqs[k][0] && h < reqs[k][1] ? letter(k) : ""))),
    rowLabels: order.map((k) => `${letter(k)} ${span(reqs[k])}`),
    colLabels: hours.map(String),
    marks,
  };
}

export const animation: Animation<Input> = {
  id: "recording-booth-bookings",
  title: "The most sessions in one recording booth",
  pattern: "14-greedy-choices",
  summary: "A community radio station has one recording booth and a pile of requests, each for a fixed block of hours. Accept as many sessions as possible with no two overlapping; one may start the hour another ends.",
  presets: [
    { label: "Six requests", input: [[8, 14], [9, 11], [10, 13], [11, 12], [12, 15], [14, 16]] },
    { label: "Everything overlaps", input: [[9, 13], [10, 14], [11, 15], [12, 16]] },
    { label: "Back to back", input: [[9, 15], [8, 10], [12, 14], [10, 12], [14, 16]] },
    { label: "Eight requests", input: [[13, 17], [8, 11], [16, 18], [10, 12], [9, 10], [17, 21], [12, 13], [11, 15]] },
  ],
  inputHint: "start-end hours between 8 and 22, e.g. 9-11, 10-13, 12-14",
  dry: (requests) => ({ requests: requests.map(([start, end]) => ({ start, end })) }),
  parse(text) {
    const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length === 0) throw new Error("Write each request as start-end, e.g. 9-11, 10-13.");
    if (parts.length > MAX_REQUESTS) throw new Error(`Use at most ${MAX_REQUESTS} requests; trying every subset doubles with each one.`);
    return parts.map((p) => {
      const m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(p);
      if (!m) throw new Error(`"${p}" is not a request; write it as start-end, e.g. 9-11.`);
      const s = Number(m[1]);
      const e = Number(m[2]);
      if (s < OPEN || e > CLOSE) throw new Error(`The booth is open from ${OPEN} to ${CLOSE}.`);
      if (s >= e) throw new Error(`In "${p}" the session must end after it starts.`);
      return [s, e] as [number, number];
    });
  },
  format: (reqs) => reqs.map(([s, e]) => `${s}-${e}`).join(", "),
  random(r) {
    return Array.from({ length: r.int(2, MAX_REQUESTS) }, () => {
      const s = r.int(OPEN, CLOSE - 2);
      return [s, Math.min(CLOSE, s + r.int(1, 4))] as [number, number];
    });
  },
  approaches: [
    {
      label: "Try every subset",
      cost: "O(n²·2ⁿ) time, O(n) space",
      code: [
        "best = 0",
        "for each subset of the requests:",
        "  for each pair of requests in the subset:",
        "    if they overlap: the subset is out",
        "  if the subset is not out:",
        "    best = max(best, size of the subset)",
        "return best",
      ],
      *run(reqs) {
        const n = reqs.length;
        const order = reqs.map((_, k) => k);
        let best = 0;
        let bestSet: number[] = [];
        let tried = 0;
        yield { line: 1, note: `There are ${(1 << n) - 1} non-empty subsets of ${n} requests. Check each one for overlaps and keep the largest that has none.`, vars: { best, tried }, grid: timeline(reqs, order, {}) };
        for (let mask = 1; mask < 1 << n; mask++) {
          tried++;
          const set = order.filter((k) => (mask >> k) & 1);
          let bad: [number, number] | null = null;
          for (let x = 0; x < set.length && !bad; x++) for (let y = x + 1; y < set.length && !bad; y++) if (clash(reqs[set[x]], reqs[set[y]])) bad = [set[x], set[y]];
          const who = set.map(letter).join(", ");
          if (bad) {
            const marks: Record<number, Mark> = Object.fromEntries(set.map((k) => [k, "window" as Mark]));
            marks[bad[0]] = "compare";
            marks[bad[1]] = "compare";
            yield { line: 4, note: `{${who}}: ${name(reqs, bad[0])} and ${name(reqs, bad[1])} overlap, so this subset is out.`, vars: { size: set.length, best, tried }, grid: timeline(reqs, order, marks) };
          } else {
            const better = set.length > best;
            if (better) {
              best = set.length;
              bestSet = set;
            }
            const marks: Record<number, Mark> = Object.fromEntries(set.map((k) => [k, "active" as Mark]));
            yield {
              line: 6,
              note: `{${who}}: no overlaps, ${answer(set.length)}${better ? `, the best so far.` : `, no better than ${best}.`}`,
              vars: { size: set.length, best, tried },
              grid: timeline(reqs, order, marks),
            };
          }
        }
        yield {
          line: 7,
          note: `All ${tried} subsets checked: at most ${answer(best)}, for example {${bestSet.map(letter).join(", ")}}. One more request would double the work.`,
          vars: { best, tried },
          grid: timeline(reqs, order, Object.fromEntries(bestSet.map((k) => [k, "found" as Mark]))),
          result: answer(best),
        };
      },
    },
    {
      label: "Earliest end first",
      cost: "O(n log n) time, O(n) space",
      code: [
        "sort the requests by end time",
        "free = opening time; taken = 0",
        "for each request r in that order:",
        "  if r.start >= free:",
        "    taken = taken + 1; free = r.end",
        "  else: skip r, it overlaps",
        "return taken",
      ],
      *run(reqs) {
        const order = reqs.map((_, k) => k).sort((x, y) => reqs[x][1] - reqs[y][1] || reqs[x][0] - reqs[y][0]);
        const marks: Record<number, Mark> = {};
        let free = OPEN;
        let taken = 0;
        let looked = 0;
        let last: number | null = null;
        const shot = (line: number, note: string, current: number | null, how: Mark): Frame => ({
          line,
          note,
          vars: { free, taken, looked },
          grid: timeline(reqs, order, current === null ? { ...marks } : { ...marks, [current]: how }),
        });
        yield shot(1, `Sort by end time: ${order.map(letter).join(", ")}. The request that ends first leaves the booth free soonest, which can only help later ones.`, null, "active");
        for (const k of order) {
          looked++;
          const [s, e] = reqs[k];
          if (s >= free) {
            taken++;
            const was = free;
            free = e;
            marks[k] = "found";
            yield shot(
              5,
              `${name(reqs, k)} starts at ${s}, ${last === null ? "and nothing is booked yet" : `and the booth is free from ${was}`}: take it. The booth is now free from ${e}.`,
              k,
              "active",
            );
            last = k;
          } else {
            marks[k] = "dim";
            yield shot(6, `${name(reqs, k)} starts at ${s}, before ${name(reqs, last as number)} ends at ${free}: skip it. The session already taken ends no later, so keeping it costs nothing.`, k, "compare");
          }
        }
        yield {
          line: 7,
          note: `${answer(taken)}, after looking at each request once. Swapping any best plan's first session for the earliest-ending one never makes it worse.`,
          vars: { free, taken, looked },
          grid: timeline(reqs, order, { ...marks }),
          result: answer(taken),
        };
      },
    },
  ],
};
