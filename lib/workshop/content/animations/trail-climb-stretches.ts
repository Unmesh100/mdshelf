import { parseInts, type Animation, type ArrayView, type ListView, type Mark } from "../../anim";

type Input = { climbs: number[]; target: number };

const NAME = "net climb of each section (m)";
const TOTALS = "running total at each boundary";

const stretches = (n: number) => `${n} stretch${n === 1 ? "" : "es"}`;

function answer(count: number, target: number): string {
  return count === 0 ? `No stretch climbs exactly ${target} m` : `${stretches(count)} climb${count === 1 ? "s" : ""} exactly ${target} m`;
}

export const animation: Animation<Input> = {
  id: "trail-climb-stretches",
  title: "Stretches of trail that climb exactly the target",
  pattern: "04-running-totals",
  summary: "A trail is split into sections, each with its net climb in metres, negative where it goes down. Count the stretches of one or more sections in a row whose climbs add up to exactly the target.",
  presets: [
    { label: "Ups and downs", input: { climbs: [5, -2, 3, -1, -2, 4, -3, 2], target: 3 } },
    { label: "Back where you started", input: { climbs: [3, -3, 2, -2, 1, -1], target: 0 } },
    { label: "The same total again and again", input: { climbs: [4, -1, 1, -4, 4, 1, -1], target: 4 } },
    { label: "No stretch fits", input: { climbs: [2, 4, 6, -3], target: 5 } },
  ],
  inputHint: "climb of each section; target, e.g. 5, -2, 3, -1, -2, 4; 3",
  parse(text) {
    const [left, right, extra] = text.split(";");
    if (right === undefined || extra !== undefined) throw new Error("Write the climbs, a semicolon, then the target.");
    const climbs = parseInts(left, "climbs");
    const ts = parseInts(right, "target");
    if (climbs.length < 1 || climbs.length > 12) throw new Error("Use between 1 and 12 sections.");
    if (climbs.some((c) => c < -99 || c > 99)) throw new Error("Each climb must be from -99 to 99 metres.");
    if (ts.length !== 1) throw new Error("Give one target after the semicolon.");
    const [target] = ts;
    if (target < -999 || target > 999) throw new Error("The target must be from -999 to 999.");
    return { climbs, target };
  },
  format: ({ climbs, target }) => `${climbs.join(", ")}; ${target}`,
  random(r) {
    const climbs = Array.from({ length: r.int(4, 10) }, () => r.int(-5, 6));
    if (r.next() < 0.5) {
      // A target that at least one stretch reaches.
      const from = r.int(0, climbs.length - 1);
      const to = r.int(from, climbs.length - 1);
      return { climbs, target: climbs.slice(from, to + 1).reduce((a, b) => a + b, 0) };
    }
    return { climbs, target: r.int(-6, 12) };
  },
  approaches: [
    {
      label: "Brute force",
      cost: "O(n²) time, O(1) space",
      code: [
        "count = 0",
        "for start from 0 to n - 1:",
        "  total = 0",
        "  for end from start to n - 1:",
        "    total = total + climbs[end]",
        "    if total == target: count = count + 1",
        "return count",
      ],
      *run({ climbs, target }) {
        const n = climbs.length;
        let count = 0;
        let added = 0;
        yield {
          line: 1,
          note: `Try every stretch: each start, with every end after it, adding as the stretch grows. Looking for a net climb of ${target} m.`,
          vars: { target, count, added },
          arrays: [{ name: NAME, values: [...climbs] }],
        };
        for (let start = 0; start < n; start++) {
          let total = 0;
          yield {
            line: 3,
            note: `Start at section ${start} with a total of 0. A climb can be undone by a later drop, so we cannot stop early.`,
            vars: { start, total, target, count, added },
            arrays: [{ name: NAME, values: [...climbs], pointers: { start }, marks: { [start]: "active" } }],
          };
          for (let end = start; end < n; end++) {
            total += climbs[end];
            added++;
            const hit = total === target;
            if (hit) count++;
            yield {
              line: 6,
              note: hit
                ? `${start === end ? `Section ${start} alone climbs` : `Sections ${start} to ${end} climb`} ${total} m, exactly the target: count ${count}.`
                : `${start === end ? `Section ${start} alone climbs` : `Sections ${start} to ${end} climb`} ${total} m, not ${target}.`,
              vars: { start, end, total, target, count, added },
              arrays: [{ name: NAME, values: [...climbs], pointers: { start, end }, range: [start, end], marks: { [end]: hit ? "found" : "active" } }],
            };
          }
        }
        yield {
          line: 7,
          note: `All ${n * (n + 1) / 2} stretches tried, with ${added} additions: ${count === 0 ? "none" : stretches(count)} hit ${target} m.`,
          vars: { target, count, added },
          arrays: [{ name: NAME, values: [...climbs] }],
          result: answer(count, target),
        };
      },
    },
    {
      label: "Running totals",
      cost: "O(n) time, O(n) space",
      code: [
        "seen = {0: 1}; total = 0; count = 0",
        "for each section's climb c:",
        "  total = total + c",
        "  count = count + seen[total - target], or 0",
        "  seen[total] = seen[total] + 1",
        "return count",
      ],
      *run({ climbs, target }) {
        const n = climbs.length;
        let total = 0;
        let count = 0;
        let added = 0;
        // Running totals at each boundary (boundary b sits just before section b), for the picture.
        const totals: (number | null)[] = [0, ...climbs.map(() => null)];
        // The map as pairs in insertion order, so frames stay plain data.
        const seen: [number, number][] = [[0, 1]];
        const times = (t: number) => seen.find(([k]) => k === t)?.[1] ?? 0;
        const list = (mark?: [number, Mark]): ListView => {
          const marks: Record<number, Mark> = {};
          seen.forEach(([k], idx) => {
            if (mark && k === mark[0]) marks[idx] = mark[1];
          });
          return { name: "seen: total:times", kind: "set", items: seen.map(([k, v]) => `${k}:${v}`), marks };
        };
        const totalsView = (marks: Record<number, Mark>): ArrayView => ({ name: TOTALS, values: [...totals], marks });
        yield {
          line: 1,
          note: "Before any section the total is 0, at boundary 0. Recording it lets a stretch start at the very first section.",
          vars: { total, target, count, added },
          arrays: [{ name: NAME, values: [...climbs] }, totalsView({ 0: "active" })],
          lists: [list([0, "active"])],
        };
        for (let i = 0; i < n; i++) {
          total += climbs[i];
          added++;
          totals[i + 1] = total;
          yield {
            line: 3,
            note: `Section ${i} climbs ${climbs[i]}: the running total after it is ${total}.`,
            vars: { i, total, target, count, added },
            arrays: [{ name: NAME, values: [...climbs], pointers: { i }, marks: { [i]: "active" } }, totalsView({ [i + 1]: "active" })],
            lists: [list()],
          };
          const want = total - target;
          const m = times(want);
          count += m;
          // Every earlier boundary holding the partner total starts one stretch that ends here.
          const partners: Record<number, Mark> = {};
          const at: number[] = [];
          for (let b = 0; b <= i; b++) {
            if (totals[b] === want) {
              partners[b] = "found";
              at.push(b);
            }
          }
          yield {
            line: 4,
            note:
              m === 0
                ? `A stretch ending here climbs ${target} only if it starts where the total was ${total} − ${target} = ${want}. No boundary had ${want}.`
                : m === 1
                  ? `A stretch ending here needs an earlier total of ${total} − ${target} = ${want}. Boundary ${at[0]} had it, so ${at[0] === i ? `section ${i} alone climbs` : `sections ${at[0]} to ${i} climb`} ${target}: count ${count}.`
                  : `A stretch ending here needs an earlier total of ${want}. Boundaries ${at.slice(0, -1).join(", ")} and ${at[at.length - 1]} had it: ${m} stretches end here, count ${count}.`,
            vars: { i, total, want, target, count, added },
            arrays: [{ name: NAME, values: [...climbs], pointers: { i }, marks: { [i]: "active" } }, totalsView({ ...partners, [i + 1]: "active" })],
            lists: [list(m > 0 ? [want, "found"] : undefined)],
          };
          const slot = seen.findIndex(([k]) => k === total);
          if (slot < 0) seen.push([total, 1]);
          else seen[slot] = [total, seen[slot][1] + 1];
          yield {
            line: 5,
            note: `Record total ${total}, now seen ${times(total) === 1 ? "once" : times(total) === 2 ? "twice" : `${times(total)} times`}.${i === 0 ? " It goes in after the lookup, so a stretch can never be empty." : ""}`,
            vars: { i, total, target, count, added },
            arrays: [{ name: NAME, values: [...climbs], pointers: { i } }, totalsView({ [i + 1]: "done" })],
            lists: [list([total, "active"])],
          };
        }
        yield {
          line: 6,
          note: `One pass, ${added} additions and ${n} lookups: ${count === 0 ? "no stretch climbs" : `${stretches(count)} climb`} exactly ${target} m.`,
          vars: { total, target, count, added },
          arrays: [{ name: NAME, values: [...climbs] }, totalsView({})],
          lists: [list()],
          result: answer(count, target),
        };
      },
    },
  ],
};
