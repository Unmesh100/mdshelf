import { parseInts, type Animation, type ArrayView, type Cell, type Mark } from "../../anim";

type Input = { times: number[]; from: number; to: number };

const NAME = "finishing times (minutes), fastest first";

const runners = (n: number) => `${n} runner${n === 1 ? "" : "s"}`;

function answer(count: number, from: number, to: number): string {
  return count === 0 ? `No runner finished from ${from} to ${to} minutes` : `${runners(count)} finished from ${from} to ${to} minutes`;
}

export const animation: Animation<Input> = {
  id: "finish-times-in-band",
  title: "Runners who finished inside a time band",
  pattern: "06-binary-search",
  summary: "A fun run lists its finishing times in minutes, fastest first. Count the runners who finished between two times, both included.",
  presets: [
    { label: "A band in the middle", input: { times: [21, 23, 24, 24, 26, 27, 27, 27, 29, 31, 32, 34, 36, 39, 44], from: 25, to: 31 } },
    { label: "Nobody in the band", input: { times: [18, 22, 25, 31, 33, 40, 41, 47], from: 26, to: 30 } },
    { label: "Ties on both edges", input: { times: [19, 20, 20, 25, 30, 30, 31], from: 20, to: 30 } },
    { label: "Everyone is in the band", input: { times: [20, 21, 23, 26, 28], from: 15, to: 30 } },
  ],
  inputHint: "sorted times; from, to, e.g. 21, 23, 24, 26, 27, 29, 31; 25, 30",
  parse(text) {
    const [left, right, extra] = text.split(";");
    if (right === undefined || extra !== undefined) throw new Error("Write the times, a semicolon, then the band as from, to.");
    const times = parseInts(left, "times");
    const band = parseInts(right, "band");
    if (times.length < 1 || times.length > 15) throw new Error("Use between 1 and 15 times.");
    if (times.some((t) => t < 0 || t > 999)) throw new Error("Each time must be from 0 to 999 minutes.");
    if (times.some((t, i) => i > 0 && t < times[i - 1])) throw new Error("The times must be sorted, fastest first.");
    if (band.length !== 2) throw new Error("Give the band as two numbers after the semicolon: from, to.");
    const [from, to] = band;
    if (from < 0 || to > 999) throw new Error("The band must lie from 0 to 999 minutes.");
    if (from > to) throw new Error("The band must start no later than it ends.");
    return { times, from, to };
  },
  format: ({ times, from, to }) => `${times.join(", ")}; ${from}, ${to}`,
  random(r) {
    const times = r.ints(r.int(5, 15), 18, 50).sort((a, b) => a - b);
    // Half the time the band starts and ends on real times, so it holds runners.
    if (r.next() < 0.5) {
      const a = r.int(0, times.length - 1);
      const b = r.int(a, times.length - 1);
      return { times, from: times[a], to: times[b] };
    }
    const from = r.int(15, 50);
    return { times, from, to: from + r.int(0, 6) };
  },
  approaches: [
    {
      label: "Scan every time",
      cost: "O(n) time, O(1) space",
      code: [
        "count = 0",
        "for each time t:",
        "  if from <= t and t <= to:",
        "    count = count + 1",
        "return count",
      ],
      *run({ times, from, to }) {
        let count = 0;
        let checked = 0;
        const marks: Record<number, Mark> = {};
        yield {
          line: 1,
          note: `Look at every time and count those from ${from} to ${to}, ignoring that the list is sorted.`,
          vars: { from, to, count, checked },
          arrays: [{ name: NAME, values: [...times] }],
        };
        for (let i = 0; i < times.length; i++) {
          const t = times[i];
          checked++;
          const inside = from <= t && t <= to;
          if (inside) count++;
          marks[i] = inside ? "found" : "dim";
          yield {
            line: inside ? 4 : 3,
            note: inside ? `${t} is inside the band: count ${count}.` : t < from ? `${t} is faster than ${from}: outside the band.` : `${t} is slower than ${to}: outside the band.`,
            vars: { i, t, from, to, count, checked },
            arrays: [{ name: NAME, values: [...times], pointers: { i }, marks: { ...marks, [i]: inside ? "found" : "compare" } }],
          };
        }
        yield {
          line: 5,
          note: `Every one of the ${times.length} times was checked to find ${runners(count)}.`,
          vars: { from, to, count, checked },
          arrays: [{ name: NAME, values: [...times], marks: { ...marks } }],
          result: answer(count, from, to),
        };
      },
    },
    {
      label: "Two binary searches",
      cost: "O(log n) time, O(1) space",
      code: [
        "first_yes(is_yes):",
        "  lo = 0, hi = n",
        "  while lo < hi:",
        "    mid = (lo + hi) // 2",
        "    if is_yes(mid): hi = mid",
        "    else: lo = mid + 1",
        "  return lo",
        "start = first_yes(i -> times[i] >= from)",
        "after = first_yes(i -> times[i] > to)",
        "return after - start",
      ],
      *run({ times, from, to }) {
        const n = times.length;
        let checked = 0;
        let start: number | undefined;
        let after: number | undefined;
        const searches: { label: string; test: (t: number) => boolean; call: number }[] = [
          { label: `times[i] ≥ ${from}?`, test: (t) => t >= from, call: 8 },
          { label: `times[i] > ${to}?`, test: (t) => t > to, call: 9 },
        ];
        for (const [k, s] of searches.entries()) {
          // The answers asked so far: no, no, …, yes, yes once the search is done.
          const asked: Cell[] = times.map(() => null);
          let lo = 0;
          let hi = n;
          const views = (mid: number | undefined, extra: Record<number, Mark> = {}): ArrayView[] => {
            const marks: Record<number, Mark> = {};
            for (let i = 0; i < n; i++) if (i < lo || i >= hi) marks[i] = "dim";
            return [
              { name: NAME, values: [...times], pointers: mid === undefined ? { lo, hi } : { lo, mid, hi }, range: lo < hi ? [lo, hi - 1] : null, marks: { ...marks, ...extra } },
              { name: s.label, values: [...asked], marks: { ...extra } },
            ];
          };
          yield {
            line: s.call,
            note:
              k === 0
                ? `Where does the band start? Ask “is the time at least ${from}?” The answers run no, no, …, yes, yes, so find the first yes.`
                : `Where does the band end? Ask "is the time over ${to}?" Its first yes is the first runner after the band.`,
            vars: { lo, hi, start, after, checked },
            arrays: views(undefined),
          };
          while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            checked++;
            const yes = s.test(times[mid]);
            asked[mid] = yes ? "yes" : "no";
            if (yes) {
              hi = mid;
              yield {
                line: 5,
                note: `${times[mid]} ${k === 0 ? `≥ ${from}` : `> ${to}`}: yes. The first yes is here or to its left, so hi = ${mid}.`,
                vars: { lo, mid, hi, start, after, checked },
                arrays: views(mid, { [mid]: "compare" }),
              };
            } else {
              lo = mid + 1;
              yield {
                line: 6,
                note: `${times[mid]} ${k === 0 ? `< ${from}` : `≤ ${to}`}: no, and everything to its left is no too, so lo = ${mid + 1}.`,
                vars: { lo, mid, hi, start, after, checked },
                arrays: views(mid, { [mid]: "compare" }),
              };
            }
          }
          if (k === 0) start = lo;
          else after = lo;
          yield {
            line: 7,
            note:
              lo === n
                ? `lo = hi = ${n}: no time ${k === 0 ? `reaches ${from}` : `is over ${to}`}, so the answer is one past the end.`
                : `lo = hi = ${lo}: the first ${k === 0 ? `time at least ${from}` : `time over ${to}`} is ${times[lo]}, at position ${lo}.`,
            vars: { lo, hi, start, after, checked },
            arrays: views(undefined, lo < n ? { [lo]: "found" } : {}),
          };
        }
        const count = (after ?? 0) - (start ?? 0);
        const band: Record<number, Mark> = {};
        for (let i = 0; i < n; i++) band[i] = i >= (start ?? 0) && i < (after ?? 0) ? "found" : "dim";
        yield {
          line: 10,
          note:
            count === 0
              ? `Both searches stopped at position ${start}, so the band holds nobody. ${checked} of the ${n} times were asked about.`
              : `The band is positions ${start} up to, not including, ${after}: ${after} − ${start} = ${count}. ${checked} of the ${n} times were asked about.`,
          vars: { start, after, count, checked },
          arrays: [{ name: NAME, values: [...times], pointers: { start: start ?? 0, after: after ?? 0 }, marks: band }],
          result: answer(count, from, to),
        };
      },
    },
  ],
};
