import { parseInts, type Animation, type Frame, type Mark } from "../../anim";

type Input = { clips: number[]; gap: number };

const MAX_CLIPS = 8;

const show = (set: number[]) => set.join(" + ");

/** Smallest first, comparing number by number. */
function byValues(a: number[], b: number[]): number {
  for (let k = 0; k < Math.min(a.length, b.length); k++) if (a[k] !== b[k]) return a[k] - b[k];
  return a.length - b.length;
}

function answer(sets: number[][]): string {
  if (sets.length === 0) return "No set fills the gap exactly";
  const sorted = [...sets].sort(byValues);
  return `${sorted.length} way${sorted.length === 1 ? "" : "s"}: ${sorted.map(show).join("; ")}`;
}

export const animation: Animation<Input> = {
  id: "fill-the-radio-gap",
  title: "Fill the gap before the news",
  pattern: "12-backtracking",
  summary: "A radio host has a gap of exact minutes to fill before the news and a shelf of clips of known lengths, each usable once. List every different set of clip lengths that fills the gap exactly.",
  presets: [
    { label: "Three ways", input: { clips: [12, 5, 9, 3, 7, 10], gap: 15 } },
    { label: "Two clips the same length", input: { clips: [5, 2, 5, 3, 8], gap: 10 } },
    { label: "Nothing fits", input: { clips: [6, 9, 4, 11], gap: 8 } },
    { label: "Eight clips, a short gap", input: { clips: [6, 1, 8, 3, 10, 4, 12, 9], gap: 7 } },
  ],
  inputHint: "clip lengths; gap, e.g. 12, 5, 9, 3; 15",
  parse(text) {
    const [left, right] = text.split(";");
    if (right === undefined) throw new Error("Put a semicolon between the clip lengths and the gap.");
    const clips = parseInts(left, "clip lengths");
    const [gap, extra] = parseInts(right, "gap");
    if (clips.length < 1 || clips.length > MAX_CLIPS) throw new Error(`Use between 1 and ${MAX_CLIPS} clips.`);
    if (clips.some((c) => c < 1 || c > 30)) throw new Error("Each clip lasts between 1 and 30 minutes.");
    if (gap === undefined || extra !== undefined) throw new Error("Give one gap length after the semicolon.");
    if (gap < 1 || gap > 60) throw new Error("The gap must be between 1 and 60 minutes.");
    return { clips, gap };
  },
  format: ({ clips, gap }) => `${clips.join(", ")}; ${gap}`,
  random(r) {
    const clips = r.ints(r.int(3, MAX_CLIPS), 1, 12);
    // Half the time the gap is the total of some clips, so at least one way exists.
    const gap = r.next() < 0.5 ? Math.max(1, clips.filter(() => r.next() < 0.4).reduce((a, b) => a + b, 0)) : r.int(1, 30);
    return { clips, gap };
  },
  approaches: [
    {
      label: "Brute force",
      cost: "O(n·2ⁿ) time, O(n) extra space",
      code: [
        "listed = empty",
        "for each of the 2^n ways to choose clips:",
        "  total = the lengths of the chosen clips, added up",
        "  if total == gap and this set is not listed yet:",
        "    add the set to listed",
        "return listed",
      ],
      *run({ clips, gap }) {
        const n = clips.length;
        const found: number[][] = [];
        const seen = new Set<string>();
        let tried = 0;
        const shelf = (inSet: number[], mark: Mark) => ({ name: "clips on the shelf (minutes)", values: [...clips], marks: Object.fromEntries(inSet.map((k) => [k, mark])) as Record<number, Mark> });
        const lists = (set: number[], fresh = false): Frame["lists"] => [
          { name: "this choice", kind: "set", items: [...set] },
          { name: "sets listed", kind: "list", items: found.map(show), marks: fresh ? { [found.length - 1]: "found" as Mark } : {} },
        ];
        yield {
          line: 1,
          note: `Each clip is either in or out, so ${n} clips make ${1 << n} choices. Try every one, with no way to tell early which cannot work.`,
          vars: { gap, tried, listed: 0 },
          arrays: [shelf([], "active")],
          lists: lists([]),
        };
        for (let mask = 0; mask < 1 << n; mask++) {
          tried++;
          const chosen = clips.map((_, k) => k).filter((k) => (mask >> k) & 1);
          const set = chosen.map((k) => clips[k]).sort((a, b) => a - b);
          const total = set.reduce((a, b) => a + b, 0);
          const key = show(set);
          const fits = total === gap;
          const repeat = fits && seen.has(key);
          yield {
            line: 4,
            note:
              set.length === 0
                ? `Choice ${tried} of ${1 << n}: no clips at all, 0 minutes.`
                : `Choice ${tried} of ${1 << n}: ${set.length === 1 ? "just " : `${key} = `}${total} minutes${fits ? (repeat ? ", exact, but this set of lengths is already listed." : ", exactly the gap.") : total > gap ? ", too long." : ", too short."}`,
            vars: { total, gap, tried, listed: found.length },
            arrays: [shelf(chosen, fits ? "found" : "active")],
            lists: lists(set),
          };
          if (fits && !repeat) {
            seen.add(key);
            found.push(set);
            yield {
              line: 5,
              note: `List ${key}. Every other choice must still be tried: nothing tells this method which ones cannot work.`,
              vars: { total, gap, tried, listed: found.length },
              arrays: [shelf(chosen, "found")],
              lists: lists(set, true),
            };
          }
        }
        yield {
          line: 6,
          note: `All ${tried} choices tried, ${found.length === 0 ? "and none adds up to the gap" : `and ${found.length} different set${found.length === 1 ? "" : "s"} fill${found.length === 1 ? "s" : ""} the gap`}.`,
          vars: { gap, tried, listed: found.length },
          arrays: [shelf([], "active")],
          lists: lists([]),
          result: answer(found),
        };
      },
    },
    {
      label: "Backtracking",
      cost: "O(n·2ⁿ) time at worst, O(n) space",
      code: [
        "sort the clips, shortest first",
        "fill(start, left):",
        "  if left == 0: record a copy of picked; return",
        "  for i from start to n - 1:",
        "    if clips[i] > left: stop the loop",
        "    if i > start and clips[i] == clips[i - 1]: skip it",
        "    push clips[i] onto picked",
        "    fill(i + 1, left - clips[i])",
        "    pop clips[i] off picked",
        "fill(0, gap)",
      ],
      *run({ clips, gap }) {
        const sorted = [...clips].sort((a, b) => a - b);
        const n = sorted.length;
        const found: number[][] = [];
        const picked: number[] = []; // indices into sorted
        let tried = 0;
        const shot = (line: number, note: string, left: number, i: number | null, extra: Record<number, Mark> = {}, fresh = false): Frame => {
          const marks: Record<number, Mark> = {};
          for (const k of picked) marks[k] = "window";
          Object.assign(marks, extra);
          return {
            line,
            note,
            vars: { left, i: i === null ? undefined : i, tried, listed: found.length },
            arrays: [{ name: "clips, shortest first", values: [...sorted], pointers: i === null ? {} : { i }, marks }],
            lists: [
              { name: "picked", kind: "stack", items: picked.map((k) => sorted[k]) },
              { name: "sets found", kind: "list", items: found.map(show), marks: fresh ? { [found.length - 1]: "found" as Mark } : {} },
            ],
          };
        };
        yield shot(1, `Sort the clips: ${sorted.join(", ")}. Now once one clip is too long, every clip after it is too.`, gap, null);
        function* fill(start: number, left: number): Generator<Frame, void, void> {
          tried++;
          if (left === 0) {
            found.push(picked.map((k) => sorted[k]));
            const marks: Record<number, Mark> = Object.fromEntries(picked.map((k) => [k, "found" as Mark]));
            yield shot(3, `Nothing left to fill: ${show(picked.map((k) => sorted[k]))} is exact. Record a copy, then back up to look for more.`, left, null, marks, true);
            return;
          }
          for (let i = start; i < n; i++) {
            if (sorted[i] > left) {
              const cut: Record<number, Mark> = {};
              for (let k = i; k < n; k++) cut[k] = "dim";
              yield shot(
                5,
                `${sorted[i]} is longer than the ${left} minutes left${i < n - 1 ? ", and every clip after it is at least as long, so stop trying at this level." : ", so stop trying at this level."}`,
                left,
                i,
                cut,
              );
              return;
            }
            if (i > start && sorted[i] === sorted[i - 1]) {
              yield shot(6, `Another ${sorted[i]} in the same place would only rebuild the sets the first ${sorted[i]} already found: skip it.`, left, i, { [i]: "dim" });
              continue;
            }
            picked.push(i);
            yield shot(7, `Push ${sorted[i]}: picked so far ${show(picked.map((k) => sorted[k]))}, leaving ${left - sorted[i]} of the gap to fill.`, left - sorted[i], i, { [i]: "active" });
            yield* fill(i + 1, left - sorted[i]);
            const before = show(picked.map((k) => sorted[k]));
            picked.pop();
            yield shot(9, `Pop ${sorted[i]}: every set that extends ${before} has been tried. ${left} minutes to fill again.`, left, i, { [i]: "compare" });
          }
        }
        yield* fill(0, gap);
        yield {
          line: 10,
          note: `The search is over after ${tried} calls${found.length === 0 ? ": no set fills the gap." : `, with ${found.length} different set${found.length === 1 ? "" : "s"} found.`} Cutting off long clips early skipped whole branches.`,
          vars: { left: gap, tried, listed: found.length },
          arrays: [{ name: "clips, shortest first", values: [...sorted] }],
          lists: [
            { name: "picked", kind: "stack", items: [] },
            { name: "sets found", kind: "list", items: found.map(show) },
          ],
          result: answer(found),
        };
      },
    },
  ],
};
