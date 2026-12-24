import { parseInts, type Animation, type ArrayView, type GridView, type Mark } from "../../anim";

type Input = { calls: number[]; k: number };

const NAME = "caller of each call";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function answer(calls: number[], j: number, i: number): string {
  return `Caller ${calls[i]} rang again ${plural(i - j, "call")} later (calls ${j} and ${i})`;
}

const none = (k: number) => `No caller rang back within ${plural(k, "call")}`;

export const animation: Animation<Input> = {
  id: "repeat-caller",
  title: "A caller who rings back too soon",
  pattern: "03-hash-lookups",
  summary: "A help line logs the number of each caller, in order. Find the first call from someone who already rang within the last k calls, or say that nobody did.",
  presets: [
    { label: "Two near misses, then a repeat", input: { calls: [12, 47, 8, 33, 12, 21, 47, 9, 21, 5], k: 3 } },
    { label: "Only the latest call counts", input: { calls: [7, 30, 41, 52, 7, 18, 7], k: 3 } },
    { label: "Nobody rings back in time", input: { calls: [4, 18, 27, 4, 33, 18, 50, 27], k: 2 } },
    { label: "Back to back", input: { calls: [61, 15, 15, 61], k: 1 } },
  ],
  inputHint: "caller numbers in order; k, e.g. 12, 47, 8, 33, 12, 21; 3",
  parse(text) {
    const [left, right, extra] = text.split(";");
    if (right === undefined || extra !== undefined) throw new Error("Write the caller numbers, a semicolon, then k.");
    const calls = parseInts(left, "caller numbers");
    const ks = parseInts(right, "value of k");
    if (calls.length < 2 || calls.length > 14) throw new Error("Use between 2 and 14 calls.");
    if (calls.some((c) => c < 1 || c > 999)) throw new Error("Caller numbers run from 1 to 999.");
    if (ks.length !== 1) throw new Error("Give one value of k after the semicolon.");
    const [k] = ks;
    if (k < 1 || k > 13) throw new Error("k must be from 1 to 13.");
    return { calls, k };
  },
  format: ({ calls, k }) => `${calls.join(", ")}; ${k}`,
  random(r) {
    const n = r.int(6, 12);
    const calls = r.ints(n, 10, 60);
    const k = r.int(1, 4);
    if (r.next() < 0.5) {
      // Plant a call from someone who rang within the last k calls.
      const i = r.int(1, n - 1);
      calls[i] = calls[Math.max(0, i - r.int(1, k))];
    }
    return { calls, k };
  },
  approaches: [
    {
      label: "Look back",
      cost: "O(n·k) time, O(1) space",
      code: [
        "for i from 0 to n - 1:",
        "  for j from i - 1 down to i - k, not below 0:",
        "    if calls[j] == calls[i]:",
        "      return calls j and i",
        "return none",
      ],
      *run({ calls, k }) {
        const n = calls.length;
        let checked = 0;
        const view = (i: number, j: number | undefined, marks: Record<number, Mark>): ArrayView => ({
          name: NAME,
          values: [...calls],
          pointers: j === undefined ? { i } : { j, i },
          range: i > 0 ? [Math.max(0, i - k), i - 1] : null,
          marks,
        });
        for (let i = 0; i < n; i++) {
          yield {
            line: 1,
            note: i === 0 ? `Call 0 is from caller ${calls[0]}. Nothing came before it.` : `Call ${i} is from caller ${calls[i]}. Look back over the last ${plural(Math.min(k, i), "call")}, one by one, for the same number.`,
            vars: { i, caller: calls[i], k, checked },
            arrays: [view(i, undefined, { [i]: "active" })],
          };
          for (let j = i - 1; j >= Math.max(0, i - k); j--) {
            checked++;
            const same = calls[j] === calls[i];
            yield {
              line: 3,
              note: same ? `Call ${j} was also from caller ${calls[i]}, only ${plural(i - j, "call")} back.` : `Call ${j} was from caller ${calls[j]}, not ${calls[i]}.`,
              vars: { i, j, caller: calls[i], k, checked },
              arrays: [view(i, j, { [i]: "active", [j]: "compare" })],
            };
            if (same) {
              yield {
                line: 4,
                note: `Found after ${plural(checked, "comparison")}. Each call was checked against up to ${plural(k, "earlier call")}.`,
                vars: { i, j, caller: calls[i], k, checked },
                arrays: [view(i, j, { [i]: "found", [j]: "found" })],
                result: answer(calls, j, i),
              };
              return;
            }
          }
        }
        yield { line: 5, note: `No call matches any of the ${plural(k, "call")} before it; ${plural(checked, "comparison")} made.`, vars: { k, checked }, arrays: [{ name: NAME, values: [...calls] }], result: none(k) };
      },
    },
    {
      label: "Hash map",
      cost: "O(n) time, O(number of callers) space",
      code: [
        "last = empty map: caller -> latest call",
        "for i from 0 to n - 1:",
        "  p = last.get(calls[i])",
        "  if p exists and i - p <= k:",
        "    return calls p and i",
        "  last[calls[i]] = i",
        "return none",
      ],
      *run({ calls, k }) {
        const n = calls.length;
        let lookups = 0;
        // The map as parallel lists in insertion order, so frames stay plain data.
        const keys: number[] = [];
        const vals: number[] = [];
        const grid = (marks: Record<number, Mark> = {}): GridView | undefined =>
          keys.length === 0
            ? undefined
            : {
                name: "last: caller → latest call",
                values: [[...vals]],
                rowLabels: ["call"],
                colLabels: keys.map(String),
                marks: Object.fromEntries(Object.entries(marks).map(([c, m]) => [`0,${c}`, m])),
              };
        yield {
          line: 1,
          note: "The map will hold one entry per caller: the latest call they made. One lookup replaces the whole look-back.",
          vars: { k, lookups },
          arrays: [{ name: NAME, values: [...calls] }],
        };
        for (let i = 0; i < n; i++) {
          lookups++;
          const col = keys.indexOf(calls[i]);
          if (col < 0) {
            yield {
              line: 3,
              note: `Call ${i}: caller ${calls[i]} is not in the map, so this is their first call.`,
              vars: { i, caller: calls[i], p: undefined, k, lookups },
              arrays: [{ name: NAME, values: [...calls], pointers: { i }, marks: { [i]: "active" } }],
              grid: grid(),
            };
          } else {
            const p = vals[col];
            const gap = i - p;
            if (gap <= k) {
              yield {
                line: 5,
                note: `Call ${i}: caller ${calls[i]} last rang at call ${p}, ${plural(gap, "call")} ago, within ${k}. Found with ${plural(lookups, "lookup")}.`,
                vars: { i, caller: calls[i], p, gap, k, lookups },
                arrays: [{ name: NAME, values: [...calls], pointers: { p, i }, marks: { [p]: "found", [i]: "found" } }],
                grid: grid({ [col]: "found" }),
                result: answer(calls, p, i),
              };
              return;
            }
            yield {
              line: 4,
              note: `Call ${i}: caller ${calls[i]} last rang at call ${p}, ${plural(gap, "call")} ago. That is more than ${k}, too long ago.`,
              vars: { i, caller: calls[i], p, gap, k, lookups },
              arrays: [{ name: NAME, values: [...calls], pointers: { p, i }, marks: { [p]: "compare", [i]: "active" } }],
              grid: grid({ [col]: "compare" }),
            };
          }
          const old = col < 0 ? undefined : vals[col];
          if (col < 0) {
            keys.push(calls[i]);
            vals.push(i);
          } else vals[col] = i;
          yield {
            line: 6,
            note:
              old === undefined
                ? `Record ${calls[i]} → ${i}, after the lookup rather than before, so a call can never match itself.`
                : `Overwrite ${calls[i]} → ${old} with ${i}. A later call is always nearer to what comes next, so the older one can never matter again.`,
            vars: { i, caller: calls[i], k, lookups },
            arrays: [{ name: NAME, values: [...calls], pointers: { i }, marks: { [i]: "done" } }],
            grid: grid({ [col < 0 ? keys.length - 1 : col]: "active" }),
          };
        }
        yield { line: 7, note: `Every call had its one lookup and nobody rang back within ${plural(k, "call")}; ${plural(lookups, "lookup")} in all.`, vars: { k, lookups }, arrays: [{ name: NAME, values: [...calls] }], grid: grid(), result: none(k) };
      },
    },
  ],
};
