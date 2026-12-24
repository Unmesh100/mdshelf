import { parseInts, type Animation } from "../../anim";

type Input = { prices: number[]; target: number };

export const animation: Animation<Input> = {
  id: "pair-for-voucher",
  title: "Two prices that use up a voucher",
  pattern: "01-two-indices",
  summary: "The prices are sorted from cheapest to dearest. Find two different items whose prices add up exactly to the voucher, or say there are none.",
  presets: [
    { label: "A pair near the middle", input: { prices: [3, 5, 8, 11, 14, 19, 23, 27], target: 25 } },
    { label: "No pair exists", input: { prices: [2, 4, 9, 12, 15, 21], target: 20 } },
    { label: "The two dearest", input: { prices: [1, 2, 6, 7, 30, 34], target: 64 } },
  ],
  inputHint: "sorted prices; voucher, e.g. 3, 5, 8, 11, 14; 19",
  parse(text) {
    const [left, right] = text.split(";");
    if (right === undefined) throw new Error("Put a semicolon between the prices and the voucher.");
    const prices = parseInts(left, "prices");
    const [target] = parseInts(right, "voucher");
    if (prices.length < 2 || prices.length > 14) throw new Error("Use between 2 and 14 prices.");
    if (prices.some((p, i) => i > 0 && p < prices[i - 1])) throw new Error("The prices must be sorted, cheapest first.");
    if (target === undefined) throw new Error("Give the voucher amount after the semicolon.");
    return { prices, target };
  },
  format: ({ prices, target }) => `${prices.join(", ")}; ${target}`,
  random(r) {
    const prices = r.ints(r.int(4, 10), 1, 40).sort((a, b) => a - b);
    // Half the time pick a target that has a pair.
    const target = r.next() < 0.5 ? prices[r.int(0, 1)] + prices[r.int(2, prices.length - 1)] : r.int(2, 80);
    return { prices, target };
  },
  approaches: [
    {
      label: "Brute force",
      cost: "O(n²) time, O(1) space",
      code: [
        "for i from 0 to n - 1:",
        "  for j from i + 1 to n - 1:",
        "    if prices[i] + prices[j] == target:",
        "      return (i, j)",
        "return none",
      ],
      *run({ prices, target }) {
        const n = prices.length;
        let checked = 0;
        for (let i = 0; i < n; i++) {
          yield { line: 1, note: `Fix item ${i} (${prices[i]}) and try every item after it.`, vars: { i, target, checked }, arrays: [{ name: "prices", values: prices, pointers: { i }, marks: { [i]: "active" } }] };
          for (let j = i + 1; j < n; j++) {
            checked++;
            const sum = prices[i] + prices[j];
            yield {
              line: 3,
              note: `${prices[i]} + ${prices[j]} = ${sum}${sum === target ? ", the voucher exactly." : sum > target ? ", too much." : ", too little."}`,
              vars: { i, j, sum, target, checked },
              arrays: [{ name: "prices", values: prices, pointers: { i, j }, marks: { [i]: "active", [j]: "compare" } }],
            };
            if (sum === target) {
              yield {
                line: 4,
                note: `Found it after checking ${checked} pairs.`,
                vars: { i, j, sum, target, checked },
                arrays: [{ name: "prices", values: prices, pointers: { i, j }, marks: { [i]: "found", [j]: "found" } }],
                result: `${prices[i]} + ${prices[j]} = ${target}`,
              };
              return;
            }
          }
        }
        yield { line: 5, note: `No pair adds up to ${target}; ${checked} pairs checked.`, vars: { target, checked }, arrays: [{ name: "prices", values: prices }], result: "No pair" };
      },
    },
    {
      label: "Two indices",
      cost: "O(n) time, O(1) space",
      code: [
        "lo = 0, hi = n - 1",
        "while lo < hi:",
        "  sum = prices[lo] + prices[hi]",
        "  if sum == target: return (lo, hi)",
        "  if sum < target: lo = lo + 1",
        "  else: hi = hi - 1",
        "return none",
      ],
      *run({ prices, target }) {
        let lo = 0;
        let hi = prices.length - 1;
        let checked = 0;
        const out = new Set<number>();
        const marks = () => Object.fromEntries([...out].map((k) => [k, "dim" as const]));
        yield { line: 1, note: "Start with the cheapest and the dearest item.", vars: { lo, hi, target, checked }, arrays: [{ name: "prices", values: prices, pointers: { lo, hi }, range: [lo, hi] }] };
        while (lo < hi) {
          const sum = prices[lo] + prices[hi];
          checked++;
          yield {
            line: 3,
            note: `${prices[lo]} + ${prices[hi]} = ${sum}.`,
            vars: { lo, hi, sum, target, checked },
            arrays: [{ name: "prices", values: prices, pointers: { lo, hi }, range: [lo, hi], marks: { ...marks(), [lo]: "compare", [hi]: "compare" } }],
          };
          if (sum === target) {
            yield {
              line: 4,
              note: `Found it after checking ${checked} pairs.`,
              vars: { lo, hi, sum, target, checked },
              arrays: [{ name: "prices", values: prices, pointers: { lo, hi }, marks: { ...marks(), [lo]: "found", [hi]: "found" } }],
              result: `${prices[lo]} + ${prices[hi]} = ${target}`,
            };
            return;
          }
          if (sum < target) {
            out.add(lo);
            yield {
              line: 5,
              note: `Too little. Even the dearest item left cannot lift ${prices[lo]} to ${target}, so ${prices[lo]} is out for good.`,
              vars: { lo, hi, sum, target, checked },
              arrays: [{ name: "prices", values: prices, pointers: { lo: lo + 1, hi }, range: [lo + 1, hi], marks: marks() }],
            };
            lo++;
          } else {
            out.add(hi);
            yield {
              line: 6,
              note: `Too much. Even the cheapest item left is too dear to go with ${prices[hi]}, so ${prices[hi]} is out for good.`,
              vars: { lo, hi, sum, target, checked },
              arrays: [{ name: "prices", values: prices, pointers: { lo, hi: hi - 1 }, range: [lo, hi - 1], marks: marks() }],
            };
            hi--;
          }
        }
        yield { line: 7, note: `The indices met: no pair adds up to ${target}; ${checked} pairs checked.`, vars: { target, checked }, arrays: [{ name: "prices", values: prices, marks: marks() }], result: "No pair" };
      },
    },
  ],
};
