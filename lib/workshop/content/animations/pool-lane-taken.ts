import type { Animation, GridView, ListView, Mark } from "../../anim";

type Input = { bookings: [number, number][] };

/** A booking or a joined period: the hours [s, e), with a name for the row. */
type Bar = { label: string; s: number; e: number };

const LETTERS = "ABCDEFGH";
const span = (b: { s: number; e: number }) => `[${b.s}, ${b.e})`;

/**
 * Draw bars as a timetable: one row per bar, one column per hour.
 * Hours a bar covers are marked; an optional last row shows several periods.
 */
function chart(rows: Bar[], rowMark: (r: number) => Mark, lo: number, hi: number, last?: { label: string; bars: { s: number; e: number; mark: Mark }[] }): GridView {
  const width = hi - lo;
  const values = rows.map(() => Array.from({ length: width }, () => ""));
  const marks: Record<string, Mark> = {};
  rows.forEach((b, r) => {
    for (let h = b.s; h < b.e; h++) marks[`${r},${h - lo}`] = rowMark(r);
  });
  const rowLabels = rows.map((b) => `${b.label} ${span(b)}`);
  if (last) {
    const r = rows.length;
    values.push(Array.from({ length: width }, () => ""));
    rowLabels.push(last.label);
    for (const b of last.bars) for (let h = b.s; h < b.e; h++) marks[`${r},${h - lo}`] = b.mark;
  }
  return { name: "lane timetable (hours)", values, rowLabels, colLabels: Array.from({ length: width }, (_, k) => String(lo + k)), marks };
}

const answer = (periods: { s: number; e: number }[]) => `Taken ${periods.map(span).join(", ")}`;

export const animation: Animation<Input> = {
  id: "pool-lane-taken",
  title: "When the pool lane is taken",
  pattern: "05-intervals",
  summary: "Swimming clubs book one pool lane for whole hours, and their bookings may overlap. List the periods when the lane is taken, joining bookings that overlap or meet end to end.",
  presets: [
    { label: "Overlaps and a handover", input: { bookings: [[14, 16], [9, 11], [11, 13], [15, 17], [18, 20], [8, 10]] } },
    { label: "End to end all day", input: { bookings: [[12, 14], [8, 10], [10, 12], [14, 15]] } },
    { label: "Nothing touches", input: { bookings: [[8, 9], [13, 15], [10, 12]] } },
    { label: "One booking covers the rest", input: { bookings: [[10, 12], [9, 19], [13, 14], [16, 18]] } },
  ],
  inputHint: "bookings as start-end hours, e.g. 14-16, 9-11, 10-12, 15-17",
  dry: ({ bookings }) => ({ bookings: bookings.map(([start, end]) => ({ start, end })) }),
  parse(text) {
    const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length < 1 || parts.length > 8) throw new Error("Give between 1 and 8 bookings, separated by commas.");
    const bookings = parts.map((p): [number, number] => {
      const m = /^(\d{1,2})\s*[-–]\s*(\d{1,2})$/.exec(p);
      if (!m) throw new Error(`Write each booking as start-end in whole hours, like 9-11; "${p}" is not.`);
      const s = Number(m[1]);
      const e = Number(m[2]);
      if (e > 24) throw new Error(`Hours run from 0 to 24; "${p}" goes past 24.`);
      if (s >= e) throw new Error(`A booking must end after it starts; "${p}" does not.`);
      return [s, e];
    });
    const lo = Math.min(...bookings.map((b) => b[0]));
    const hi = Math.max(...bookings.map((b) => b[1]));
    if (hi - lo > 14) throw new Error("Keep every booking within one 14-hour stretch, so the timetable fits.");
    return { bookings };
  },
  format: ({ bookings }) => bookings.map(([s, e]) => `${s}-${e}`).join(", "),
  random(r) {
    const base = r.int(6, 10);
    const n = r.int(3, 7);
    // Half the time short bookings spread out, which may not touch at all.
    const longest = r.next() < 0.5 ? 1 : 4;
    return {
      bookings: Array.from({ length: n }, (): [number, number] => {
        const s = base + r.int(0, 11);
        return [s, Math.min(base + 14, s + r.int(1, longest))];
      }),
    };
  },
  approaches: [
    {
      label: "Join pairs until none touch",
      cost: "O(n³) time, O(1) extra space",
      code: [
        "repeat:",
        "  for each pair a, b in the list:",
        "    if a.start <= b.end and b.start <= a.end:",
        "      replace both by their union; start over",
        "until a whole pass joins nothing",
        "return the list sorted by start",
      ],
      *run({ bookings }) {
        const lo = Math.min(...bookings.map((b) => b[0]));
        const hi = Math.max(...bookings.map((b) => b[1]));
        let list: Bar[] = bookings.map(([s, e], k) => ({ label: LETTERS[k], s, e }));
        let checks = 0;
        let joins = 0;
        yield {
          line: 1,
          note: "Look for any two bookings that overlap or meet, join them, and repeat until no pair is left to join.",
          vars: { bookings: list.length, checks, joins },
          grid: chart(list, () => "window", lo, hi),
        };
        let joined = true;
        while (joined) {
          joined = false;
          for (let a = 0; a < list.length && !joined; a++) {
            for (let b = a + 1; b < list.length; b++) {
              checks++;
              const A = list[a];
              const B = list[b];
              const touch = A.s <= B.e && B.s <= A.e;
              const meet = touch && (A.e === B.s || B.e === A.s);
              const pair = (r: number): Mark => (r === a || r === b ? "compare" : "window");
              yield {
                line: 3,
                note: !touch
                  ? `${A.label} ${span(A)} and ${B.label} ${span(B)} are apart: there is free time between them.`
                  : meet
                    ? `${A.label} ${span(A)} and ${B.label} ${span(B)} meet end to end: no free moment between them, so they join.`
                    : `${A.label} ${span(A)} and ${B.label} ${span(B)} overlap.`,
                vars: { a: A.label, b: B.label, bookings: list.length, checks, joins },
                grid: chart(list, pair, lo, hi),
              };
              if (touch) {
                const U: Bar = { label: `${A.label}+${B.label}`, s: Math.min(A.s, B.s), e: Math.max(A.e, B.e) };
                list = [...list.slice(0, a), U, ...list.slice(a + 1, b), ...list.slice(b + 1)];
                joins++;
                yield {
                  line: 4,
                  note: `Replace both by ${span(U)}. The list changed, so every pair must be checked again from the top.`,
                  vars: { a: U.label, bookings: list.length, checks, joins },
                  grid: chart(list, (r) => (r === a ? "active" : "window"), lo, hi),
                };
                joined = true;
                break;
              }
            }
          }
        }
        yield {
          line: 5,
          note: list.length === 1 ? "Only one period is left, so there is no pair to join." : "A whole pass over every pair joined nothing, so no two periods touch.",
          vars: { bookings: list.length, checks, joins },
          grid: chart(list, () => "window", lo, hi),
        };
        const sorted = [...list].sort((x, y) => x.s - y.s);
        yield {
          line: 6,
          note: `${sorted.length === 1 ? "One period" : `${sorted.length} periods`} after ${checks} pair checks and ${joins} join${joins === 1 ? "" : "s"}.`,
          vars: { bookings: sorted.length, checks, joins },
          grid: chart(sorted, () => "found", lo, hi),
          result: answer(sorted),
        };
      },
    },
    {
      label: "Sort, then scan",
      cost: "O(n log n) time, O(n) space",
      code: [
        "sort the bookings by start",
        "taken = empty list",
        "for each booking b, in that order:",
        "  if taken is not empty and b.start <= last.end:",
        "    last.end = max(last.end, b.end)",
        "  else:",
        "    append a copy of b to taken",
        "return taken",
      ],
      *run({ bookings }) {
        const lo = Math.min(...bookings.map((b) => b[0]));
        const hi = Math.max(...bookings.map((b) => b[1]));
        const order: Bar[] = bookings.map(([s, e], k) => ({ label: LETTERS[k], s, e })).sort((x, y) => x.s - y.s || x.e - y.e);
        const taken: { s: number; e: number }[] = [];
        let checks = 0;
        const takenRow = (final = false) => ({
          label: "taken",
          bars: taken.map((p, k) => ({ s: p.s, e: p.e, mark: (final || k < taken.length - 1 ? "found" : "active") as Mark })),
        });
        const list = (): ListView => ({ name: "taken periods", kind: "list", items: taken.map(span) });
        yield {
          line: 1,
          note: "Sort by start. Then a booking can only touch the latest period: every earlier period ended before that one began.",
          vars: { checks },
          grid: chart(order, () => "window", lo, hi),
          lists: [list()],
        };
        for (let i = 0; i < order.length; i++) {
          const b = order[i];
          const rowMark = (r: number): Mark => (r < i ? "done" : r === i ? "compare" : "window");
          const last = taken[taken.length - 1];
          if (last === undefined) {
            taken.push({ s: b.s, e: b.e });
            yield {
              line: 7,
              note: `${b.label} ${span(b)} starts earliest, so it opens the first period.`,
              vars: { booking: b.label, start: b.s, checks },
              grid: chart(order, rowMark, lo, hi, takenRow()),
              lists: [list()],
            };
            continue;
          }
          checks++;
          if (b.s <= last.e) {
            const before = last.e;
            last.e = Math.max(last.e, b.e);
            yield {
              line: 5,
              note:
                last.e === before
                  ? `${b.label} starts at ${b.s}, before the latest period ends at ${before}, and lies inside it: nothing changes.`
                  : `${b.label} starts at ${b.s}, ${b.s === before ? "just as" : "before"} the latest period ends at ${before}: stretch it to ${last.e}.`,
              vars: { booking: b.label, start: b.s, "last end": last.e, checks },
              grid: chart(order, rowMark, lo, hi, takenRow()),
              lists: [list()],
            };
          } else {
            taken.push({ s: b.s, e: b.e });
            yield {
              line: 7,
              note: `${b.label} starts at ${b.s}, after the latest period ends at ${last.e}. Later bookings start later still, so that period is final: open a new one.`,
              vars: { booking: b.label, start: b.s, "last end": last.e, checks },
              grid: chart(order, rowMark, lo, hi, takenRow()),
              lists: [list()],
            };
          }
        }
        yield {
          line: 8,
          note: `${taken.length === 1 ? "One period" : `${taken.length} periods`}, with one check per booking after the sort: ${checks} in all.`,
          vars: { checks },
          grid: chart(order, () => "done", lo, hi, takenRow(true)),
          lists: [list()],
          result: answer(taken),
        };
      },
    },
  ],
};
