import { parseInts, type Animation, type ArrayView, type Cell, type ListView, type Mark } from "../../anim";

type Input = { depths: number[] };

const NAME = "snow depth each morning (cm)";
const WAIT = "mornings until deeper snow";

export const animation: Animation<Input> = {
  id: "days-until-deeper-snow",
  title: "Mornings until deeper snow",
  pattern: "07-stacks",
  summary: "A mountain hut measures the snow depth every morning. For each morning, say how many mornings pass until the snow is deeper than it is that day, or 0 if it never is.",
  presets: [
    { label: "A snowy week", input: { depths: [30, 25, 28, 40, 35, 35, 50, 20] } },
    { label: "One big storm at the end", input: { depths: [32, 18, 25, 12, 20, 9, 60] } },
    { label: "Melting all week", input: { depths: [60, 52, 47, 47, 30] } },
    { label: "Fresh snow every night", input: { depths: [10, 15, 22, 30, 41] } },
  ],
  inputHint: "depth each morning in cm, e.g. 30, 25, 28, 40, 35, 50",
  parse(text) {
    const depths = parseInts(text, "depths");
    if (depths.length < 1 || depths.length > 12) throw new Error("Use between 1 and 12 mornings.");
    if (depths.some((d) => d < 0 || d > 999)) throw new Error("Each depth must be from 0 to 999 cm.");
    return { depths };
  },
  format: ({ depths }) => depths.join(", "),
  random(r) {
    const n = r.int(4, 10);
    // Half the time a thaw: mostly falling depths, so many mornings wait long or for ever.
    if (r.next() < 0.5) return { depths: r.ints(n, 2, 14).map((x) => x * 5) };
    return { depths: r.ints(n, 2, 14).map((x) => x * 5).sort((a, b) => b - a).map((x) => (r.next() < 0.3 ? x + 15 : x)) };
  },
  approaches: [
    {
      label: "Scan forward",
      cost: "O(n²) time, O(1) extra space",
      code: [
        "for each morning i:",
        "  wait[i] = 0",
        "  for j from i + 1 to n - 1:",
        "    if depth[j] > depth[i]:",
        "      wait[i] = j - i; stop",
        "return wait",
      ],
      *run({ depths }) {
        const n = depths.length;
        const wait: Cell[] = depths.map(() => null);
        let compared = 0;
        const done = (upTo: number) => {
          const marks: Record<number, Mark> = {};
          for (let k = 0; k < upTo; k++) marks[k] = "done";
          return marks;
        };
        const views = (i: number, j: number | undefined, marks: Record<number, Mark>, waitMarks: Record<number, Mark> = {}): ArrayView[] => [
          { name: NAME, values: [...depths], pointers: j === undefined ? { i } : { i, j }, range: j === undefined ? null : [i, j], marks },
          { name: WAIT, values: [...wait], marks: waitMarks },
        ];
        for (let i = 0; i < n; i++) {
          yield {
            line: 1,
            note: `Morning ${i} has ${depths[i]} cm. Walk forward from the next morning until the snow is deeper.`,
            vars: { i, depth: depths[i], compared },
            arrays: views(i, undefined, { ...done(i), [i]: "active" }),
          };
          let answered = false;
          for (let j = i + 1; j < n; j++) {
            compared++;
            const deeper = depths[j] > depths[i];
            if (deeper) {
              wait[i] = j - i;
              answered = true;
            }
            yield {
              line: deeper ? 5 : 4,
              note: deeper
                ? `${depths[j]} cm on morning ${j} is deeper than ${depths[i]}: morning ${i} waits ${j - i}.`
                : `${depths[j]} cm on morning ${j} is not deeper than ${depths[i]}; keep walking.`,
              vars: { i, j, depth: depths[i], compared },
              arrays: views(i, j, { ...done(i), [i]: "active", [j]: deeper ? "found" : "compare" }, deeper ? { [i]: "found" } : {}),
            };
            if (deeper) break;
          }
          if (!answered) {
            wait[i] = 0;
            yield {
              line: 2,
              note: i === n - 1 ? `Morning ${i} is the last, so nothing comes after it: 0.` : `No later morning is deeper than ${depths[i]} cm, so morning ${i} keeps 0. That walk went to the very end.`,
              vars: { i, depth: depths[i], compared },
              arrays: views(i, undefined, { ...done(i), [i]: "active" }, { [i]: "done" }),
            };
          }
        }
        yield {
          line: 6,
          note: `Every morning is answered after ${compared} comparisons; a long thaw makes each walk run to the end.`,
          vars: { compared },
          arrays: [
            { name: NAME, values: [...depths], marks: done(n) },
            { name: WAIT, values: [...wait] },
          ],
          result: wait.join(", "),
        };
      },
    },
    {
      label: "Monotonic stack",
      cost: "O(n) time, O(n) space",
      code: [
        "wait = all 0, waiting = empty stack",
        "for each morning i:",
        "  while waiting and depth[top] < depth[i]:",
        "    j = pop waiting",
        "    wait[j] = i - j",
        "  push i onto waiting",
        "return wait (anyone still waiting keeps 0)",
      ],
      *run({ depths }) {
        const n = depths.length;
        const wait: Cell[] = depths.map(() => null);
        const waiting: number[] = [];
        let compared = 0;
        let moves = 0;
        const answered = new Array<boolean>(n).fill(false);
        const chip = (j: number) => `${j} (${depths[j]})`;
        const stack = (marks: Record<number, Mark> = {}): ListView => ({ name: "waiting: morning (cm)", kind: "stack", items: waiting.map(chip), marks });
        const views = (i: number | undefined, extra: Record<number, Mark>, waitMarks: Record<number, Mark> = {}): ArrayView[] => {
          const marks: Record<number, Mark> = {};
          for (let k = 0; k < n; k++) if (answered[k]) marks[k] = "done";
          return [
            { name: NAME, values: [...depths], pointers: i === undefined ? {} : { i }, marks: { ...marks, ...extra } },
            { name: WAIT, values: [...wait], marks: waitMarks },
          ];
        };
        yield {
          line: 1,
          note: "The stack will hold the mornings still waiting for deeper snow. Their depths never rise from bottom to top.",
          vars: { compared, moves },
          arrays: views(undefined, {}),
          lists: [stack()],
        };
        for (let i = 0; i < n; i++) {
          // The morning on top when popping stopped, if any.
          let blocker: number | undefined;
          while (waiting.length > 0) {
            const j = waiting[waiting.length - 1];
            compared++;
            if (depths[j] >= depths[i]) {
              blocker = j;
              break;
            }
            waiting.pop();
            moves++;
            wait[j] = i - j;
            answered[j] = true;
            yield {
              line: 5,
              note: `Morning ${i} has ${depths[i]} cm, deeper than ${depths[j]} on morning ${j}, the top: pop it, it waited ${i - j}. The next one down may be beaten too.`,
              vars: { i, j, depth: depths[i], compared, moves },
              arrays: views(i, { [i]: "active", [j]: "found" }, { [j]: "found" }),
              lists: [stack()],
            };
          }
          waiting.push(i);
          moves++;
          const chips: Record<number, Mark> = { [waiting.length - 1]: "active" };
          if (blocker !== undefined) chips[waiting.length - 2] = "compare";
          yield {
            line: 6,
            note:
              blocker === undefined
                ? `Morning ${i} has ${depths[i]} cm and nobody ${i === 0 ? "is" : "else is"} waiting. Push it: it waits for snow deeper than ${depths[i]} cm.`
                : `${depths[i]} cm is not deeper than ${depths[blocker]} on morning ${blocker}, the top, nor anything below it. Push morning ${i} to wait for more than ${depths[i]} cm.`,
            vars: { i, depth: depths[i], compared, moves },
            arrays: views(i, blocker === undefined ? { [i]: "active" } : { [i]: "active", [blocker]: "compare" }),
            lists: [stack(chips)],
          };
        }
        const left = [...waiting];
        for (const j of left) wait[j] = 0;
        yield {
          line: 7,
          note: left.length
            ? `${left.length === 1 ? `Morning ${left[0]} never saw deeper snow and keeps` : `Mornings ${left.join(", ")} never saw deeper snow and keep`} 0. Each morning was pushed once and popped at most once.`
            : "Every morning was answered. Each was pushed once and popped once.",
          vars: { compared, moves },
          arrays: [
            { name: NAME, values: [...depths], marks: Object.fromEntries(depths.map((_, k) => [k, "done" as Mark])) },
            { name: WAIT, values: [...wait] },
          ],
          lists: [stack()],
          result: wait.join(", "),
        };
      },
    },
  ],
};
