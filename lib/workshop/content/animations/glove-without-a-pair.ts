import { parseInts, type Animation, type ArrayView, type Frame, type Mark } from "../../anim";

/** The tag numbers on the gloves, in the order they came out of the box. */
type Input = number[];

const MAX_TAGS = 15;
const MAX_TAG = 255;

/** Bits of a number, highest first, padded to the given width. */
const bits = (x: number, width: number) => x.toString(2).padStart(width, "0").split("").map(Number);
const widthFor = (tags: number[]) => Math.max(4, ...tags.map((t) => t.toString(2).length));

function binaryRow(name: string, x: number, width: number, marks: Record<number, Mark> = {}): ArrayView {
  return { name, values: bits(x, width), marks: { ...marks } };
}

export const animation: Animation<Input> = {
  id: "glove-without-a-pair",
  title: "The glove without a pair",
  pattern: "15-bits-and-numbers",
  summary: "Gloves in a lost-property box carry tag numbers, and both gloves of a pair share a tag. Every glove has its partner except one. Which tag is on the glove without a pair?",
  presets: [
    { label: "Seven gloves", input: [12, 7, 12, 10, 3, 10, 7] },
    { label: "The odd one comes last", input: [21, 5, 18, 5, 21, 18, 40] },
    { label: "A single glove", input: [9] },
    { label: "The lost tag is 0", input: [4, 0, 9, 4, 9] },
  ],
  inputHint: "tag numbers 0 to 255, pairs plus one single, e.g. 12, 7, 12, 3, 7",
  dry: (tags) => ({ tags }),
  parse(text) {
    const tags = parseInts(text, "tag numbers");
    if (tags.length === 0) throw new Error("Give at least one tag number.");
    if (tags.length > MAX_TAGS) throw new Error(`Use at most ${MAX_TAGS} gloves.`);
    if (tags.some((t) => t < 0 || t > MAX_TAG)) throw new Error(`Tags must be between 0 and ${MAX_TAG}, so they fit in 8 bits.`);
    const counts = new Map<number, number>();
    for (const t of tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    const singles = [...counts].filter(([, c]) => c === 1).length;
    if ([...counts.values()].some((c) => c > 2)) throw new Error("A tag may appear at most twice: once for each glove of a pair.");
    if (singles !== 1) throw new Error("Exactly one tag must appear once; every other tag appears twice.");
    return tags;
  },
  format: (tags) => tags.join(", "),
  random(r) {
    const values = r.shuffle(Array.from({ length: 64 }, (_, k) => k)).slice(0, r.int(1, 8));
    const [single, ...paired] = values;
    return r.shuffle([single, ...paired, ...paired]);
  },
  approaches: [
    {
      label: "Count each tag",
      cost: "O(n²) time, O(1) space",
      code: [
        "for i from 0 to n - 1:",
        "  count = 0",
        "  for j from 0 to n - 1:",
        "    if tags[j] == tags[i]:",
        "      count = count + 1",
        "  if count == 1: return tags[i]",
      ],
      *run(tags) {
        const n = tags.length;
        let comparisons = 0;
        const box = (pointers: Record<string, number>, marks: Record<number, Mark>): ArrayView => ({ name: "tags in the box", values: [...tags], pointers: { ...pointers }, marks: { ...marks } });
        for (let i = 0; i < n; i++) {
          let count = 0;
          const hits: Record<number, Mark> = {};
          yield { line: 2, note: `How many gloves carry tag ${tags[i]}? Compare it with every glove in the box, itself included.`, vars: { i, tag: tags[i], count, comparisons }, arrays: [box({ i }, { [i]: "active" })] };
          for (let j = 0; j < n; j++) {
            comparisons++;
            const same = tags[j] === tags[i];
            if (same) count++;
            yield {
              line: same ? 5 : 4,
              note: `Glove ${j} has tag ${tags[j]}${same ? `: a match, count is ${count}.` : `, not ${tags[i]}.`}`,
              vars: { i, j, tag: tags[i], count, comparisons },
              arrays: [box({ i, j }, { ...hits, [i]: "active", [j]: same ? "found" : "compare" })],
            };
            if (same && j !== i) hits[j] = "done";
          }
          if (count === 1) {
            yield {
              line: 6,
              note: `Tag ${tags[i]} appears once: that glove has no pair. ${comparisons} comparisons, about n for every tag checked.`,
              vars: { i, tag: tags[i], count, comparisons },
              arrays: [box({ i }, { [i]: "found" })],
              result: `Tag ${tags[i]}`,
            };
            return;
          }
          yield { line: 6, note: `Tag ${tags[i]} appears twice, so it has its pair. Move on to the next glove and count again from scratch.`, vars: { i, tag: tags[i], count, comparisons }, arrays: [box({ i }, { ...hits, [i]: "dim" })] };
        }
      },
    },
    {
      label: "Exclusive or",
      cost: "O(n) time, O(1) space",
      code: [
        "left = 0",
        "for each tag t in the box:",
        "  left = left XOR t",
        "  # each 1 bit of t flips that bit of left;",
        "  # a tag seen twice flips the same bits back",
        "return left",
      ],
      *run(tags) {
        const width = widthFor(tags);
        let left = 0;
        let steps = 0;
        const box = (k: number | null, marks: Record<number, Mark> = {}): ArrayView => ({ name: "tags in the box", values: [...tags], pointers: k === null ? {} : { t: k }, marks: { ...marks } });
        yield {
          line: 1,
          note: `Start with left = 0, every switch off. XOR flips a switch wherever the tag has a 1, so a tag seen twice flips the same switches back.`,
          vars: { left, steps },
          arrays: [box(null), binaryRow("left = 0", 0, width)],
        };
        const seen: Record<number, Mark> = {};
        for (let k = 0; k < tags.length; k++) {
          const t = tags[k];
          const before = left;
          left ^= t;
          steps++;
          const ones = bits(t, width);
          const flip: Record<number, Mark> = {};
          ones.forEach((b, c) => {
            if (b) flip[c] = "active";
          });
          const flipped: Record<number, Mark> = {};
          ones.forEach((b, c) => {
            if (b) flipped[c] = "compare";
          });
          const twice = tags.slice(0, k).includes(t);
          yield {
            line: 3,
            note: twice
              ? `${t} again: its switches flip back, so its first visit cancels out. ${before} XOR ${t} = ${left}.`
              : t === 0
                ? `${before} XOR 0 = ${left}: 0 has no 1 bits, so nothing flips.`
                : `${before} XOR ${t} = ${left}: each 1 in ${t} flips that switch of left; the 0s leave it alone.`,
            vars: { t, left, steps },
            arrays: [box(k, { ...seen, [k]: "active" }), binaryRow(`left before = ${before}`, before, width), binaryRow(`t = ${t}`, t, width, flip), binaryRow(`left after = ${left}`, left, width, flipped)],
          };
          seen[k] = "done";
        }
        const where = tags.indexOf(left);
        yield {
          line: 6,
          note: `Every pair cancelled itself out, so what is left is the single tag: ${left}, after ${steps} steps and one number of memory.`,
          vars: { left, steps },
          arrays: [box(null, where >= 0 ? { [where]: "found" } : {}), binaryRow(`left = ${left}`, left, width, Object.fromEntries(bits(left, width).map((_, c) => [c, "found" as Mark])))],
          result: `Tag ${left}`,
        };
      },
    },
  ],
};
