import { parseInts, type Animation, type ArrayView, type Mark } from "../../anim";

type Input = { lengths: number[]; budget: number };

const NAME = "episode lengths (minutes)";

/** The answer as text: the run's values, so both approaches describe it the same way. */
function answer(lengths: number[], from: number, best: number): string {
  if (best === 0) return "No episode fits";
  const run = lengths.slice(from, from + best);
  const sum = run.reduce((a, b) => a + b, 0);
  return best === 1 ? `1 episode of ${sum} minutes` : `${best} episodes in a row: ${run.join(" + ")} = ${sum} minutes`;
}

function finalView(lengths: number[], from: number, best: number): ArrayView {
  const marks: Record<number, Mark> = {};
  for (let k = from; k < from + best; k++) marks[k] = "found";
  return { name: NAME, values: [...lengths], marks };
}

export const animation: Animation<Input> = {
  id: "episodes-before-bed",
  title: "The longest run of episodes before bed",
  pattern: "02-sliding-windows",
  summary: "A series lists its episode lengths in order, and you have a fixed number of free minutes tonight. Find the most episodes in a row you can watch without going over.",
  presets: [
    { label: "A run in the middle", input: { lengths: [50, 40, 20, 15, 30, 25, 10, 45], budget: 90 } },
    { label: "A long episode empties the window", input: { lengths: [30, 20, 120, 25, 35, 15, 30], budget: 100 } },
    { label: "Every episode is too long", input: { lengths: [70, 95, 80], budget: 60 } },
    { label: "The whole series fits", input: { lengths: [20, 15, 25, 10], budget: 90 } },
  ],
  inputHint: "episode lengths; free minutes, e.g. 50, 40, 20, 15, 30; 90",
  parse(text) {
    const [left, right, extra] = text.split(";");
    if (right === undefined || extra !== undefined) throw new Error("Write the episode lengths, a semicolon, then your free minutes.");
    const lengths = parseInts(left, "episode lengths");
    const minutes = parseInts(right, "free minutes");
    if (lengths.length < 1 || lengths.length > 12) throw new Error("Use between 1 and 12 episodes.");
    if (lengths.some((x) => x < 1 || x > 999)) throw new Error("Each episode lasts from 1 to 999 minutes.");
    if (minutes.length !== 1) throw new Error("Give one number of free minutes after the semicolon.");
    const [budget] = minutes;
    if (budget < 1 || budget > 9999) throw new Error("The free minutes must be from 1 to 9999.");
    return { lengths, budget };
  },
  format: ({ lengths, budget }) => `${lengths.join(", ")}; ${budget}`,
  random(r) {
    const lengths = Array.from({ length: r.int(4, 10) }, () => r.int(2, 12) * 5);
    if (r.next() < 0.5) {
      // A budget that one run of two to four episodes fills exactly.
      const len = r.int(2, Math.min(4, lengths.length));
      const from = r.int(0, lengths.length - len);
      return { lengths, budget: lengths.slice(from, from + len).reduce((a, b) => a + b, 0) };
    }
    return { lengths, budget: r.int(4, 30) * 5 };
  },
  approaches: [
    {
      label: "Brute force",
      cost: "O(n²) time, O(1) space",
      code: [
        "best = 0",
        "for start from 0 to n - 1:",
        "  total = 0",
        "  for end from start to n - 1:",
        "    total = total + lengths[end]",
        "    if total > budget: stop this start",
        "    best = longer of best and end - start + 1",
        "return best",
      ],
      *run({ lengths, budget }) {
        const n = lengths.length;
        let best = 0;
        let bestFrom = 0;
        let steps = 0;
        yield {
          line: 1,
          note: `Try every episode as the first of the run, and see how far a run from it can go within ${budget} minutes.`,
          vars: { budget, best, steps },
          arrays: [{ name: NAME, values: [...lengths] }],
        };
        for (let start = 0; start < n; start++) {
          let total = 0;
          yield {
            line: 3,
            note: `Start a new run at episode ${start} and add up from scratch: nothing from the previous start is reused.`,
            vars: { start, total, budget, best, steps },
            arrays: [{ name: NAME, values: [...lengths], pointers: { start }, marks: { [start]: "active" } }],
          };
          for (let end = start; end < n; end++) {
            total += lengths[end];
            steps++;
            if (total > budget) {
              yield {
                line: 6,
                note: `Adding ${lengths[end]} makes ${total}, over ${budget}. Lengths are never negative, so any longer run from here costs more: stop.`,
                vars: { start, end, total, budget, best, steps },
                arrays: [{ name: NAME, values: [...lengths], pointers: { start, end }, range: [start, end], marks: { [end]: "compare" } }],
              };
              break;
            }
            const len = end - start + 1;
            const longer = len > best;
            if (longer) {
              best = len;
              bestFrom = start;
            }
            yield {
              line: 7,
              note: longer
                ? `Adding ${lengths[end]} makes ${total}, within ${budget}: ${len} episode${len === 1 ? "" : "s"}, the longest run so far.`
                : `Adding ${lengths[end]} makes ${total}, within ${budget}, but ${len} episode${len === 1 ? " is" : "s are"} no more than the best, ${best}.`,
              vars: { start, end, total, budget, best, steps },
              arrays: [{ name: NAME, values: [...lengths], pointers: { start, end }, range: [start, end], marks: { [end]: "active" } }],
            };
          }
        }
        yield {
          line: 8,
          note: best === 0 ? `Every episode is longer than ${budget} minutes on its own; ${steps} additions made.` : `The longest run is ${best} episode${best === 1 ? "" : "s"}; ${steps} additions made.`,
          vars: { budget, best, steps },
          arrays: [finalView(lengths, bestFrom, best)],
          result: answer(lengths, bestFrom, best),
        };
      },
    },
    {
      label: "Elastic window",
      cost: "O(n) time, O(1) space",
      code: [
        "start = 0, total = 0, best = 0",
        "for end from 0 to n - 1:",
        "  total = total + lengths[end]",
        "  while total > budget:",
        "    total = total - lengths[start]; start = start + 1",
        "  best = longer of best and end - start + 1",
        "return best",
      ],
      *run({ lengths, budget }) {
        const n = lengths.length;
        let start = 0;
        let total = 0;
        let best = 0;
        let bestFrom = 0;
        let steps = 0;
        // Episodes left of start have been let go for good.
        const gone = (upTo: number) => {
          const marks: Record<number, Mark> = {};
          for (let k = 0; k < upTo; k++) marks[k] = "dim";
          return marks;
        };
        const view = (end: number, extra: Record<number, Mark> = {}): ArrayView => ({
          name: NAME,
          values: [...lengths],
          pointers: { start, end },
          range: start <= end ? [start, end] : null,
          marks: { ...gone(start), ...extra },
        });
        yield {
          line: 1,
          note: `The window starts empty. Its right end will take in one episode at a time; its left end lets episodes go only when the total passes ${budget}.`,
          vars: { start, total, budget, best, steps },
          arrays: [{ name: NAME, values: [...lengths], pointers: { start } }],
        };
        for (let end = 0; end < n; end++) {
          total += lengths[end];
          steps++;
          yield {
            line: 3,
            note: `Episode ${end} (${lengths[end]} min) joins the window: the total is ${total}${total > budget ? `, over ${budget}` : ""}.`,
            vars: { start, end, total, budget, best, steps },
            arrays: [view(end, { [end]: "active" })],
          };
          while (total > budget) {
            const left = lengths[start];
            total -= left;
            start++;
            steps++;
            yield {
              line: 5,
              note: `${total + left} is over ${budget}, so episode ${start - 1} (${left} min) leaves: the total drops to ${total}. A later run from it would cost even more, so it is gone for good.`,
              vars: { start, end, total, budget, best, steps },
              arrays: [view(end)],
            };
          }
          const len = end - start + 1;
          const longer = len > best;
          if (longer) {
            best = len;
            bestFrom = start;
          }
          const fits = len === 1 ? `1 episode of ${total} minutes fits` : `${len} episodes, ${total} minutes in all, fit`;
          yield {
            line: 6,
            note:
              len === 0
                ? `The window is empty: episode ${end} alone is too long. The best stays ${best}.`
                : longer
                  ? `${fits}: the longest run so far.`
                  : `${fits}, no more than the best, ${best}.`,
            vars: { start, end, total, budget, best, steps },
            arrays: [view(end)],
          };
        }
        yield {
          line: 7,
          note: best === 0 ? `No episode fits in ${budget} minutes; ${steps} additions and removals made.` : `The longest run is ${best} episode${best === 1 ? "" : "s"}; each episode entered and left at most once, ${steps} steps in all.`,
          vars: { budget, best, steps },
          arrays: [finalView(lengths, bestFrom, best)],
          result: answer(lengths, bestFrom, best),
        };
      },
    },
  ],
};
