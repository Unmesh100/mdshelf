/**
 * Estimate how running time grows, for the complexity meter.
 *
 * Timing in a browser is noisy, and O(n) and O(n log n) differ by only about
 * 7% per doubling at the sizes we can time, so no meter can tell them apart
 * honestly. We therefore measure the growth exponent k in time ≈ c·n^k (the
 * slope on a log-log plot) and report one of four broad classes that timing
 * *can* separate: flat, about linear, about quadratic, cubic or worse.
 */

export type Point = { n: number; ms: number };

export const CLASSES = [
  { id: 0, label: "flat", detail: "O(1) or O(log n)" },
  { id: 1, label: "about linear", detail: "O(n) or O(n log n)" },
  { id: 2, label: "about quadratic", detail: "O(n²)" },
  { id: 3, label: "cubic or worse", detail: "O(n³) or more" },
] as const;

export type GrowthClass = (typeof CLASSES)[number];

export type Growth = {
  /** k in time ≈ c·n^k. */
  exponent: number;
  /** How many times longer the run takes when n doubles: 2^k. */
  perDoubling: number;
  cls: GrowthClass;
  /** The points the estimate used: those clear of the timer's noise floor. */
  used: Point[];
};

/** Below this, timings are mostly timer resolution and call overhead. */
export const NOISE_FLOOR_MS = 1;

/** Least-squares slope of log(ms) against log(n). */
export function slope(points: Point[]): number {
  const xs = points.map((p) => Math.log(p.n));
  const ys = points.map((p) => Math.log(p.ms));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

export function classify(exponent: number): GrowthClass {
  if (exponent < 0.45) return CLASSES[0];
  if (exponent < 1.5) return CLASSES[1];
  if (exponent < 2.5) return CLASSES[2];
  return CLASSES[3];
}

/**
 * The growth estimate, or null when too few timings rose above the noise
 * floor. Only the largest sizes are used, since small runs are dominated by
 * fixed costs that flatten the curve.
 */
export function measure(points: Point[]): Growth | null {
  const clear = points.filter((p) => p.ms >= NOISE_FLOOR_MS && Number.isFinite(p.ms) && p.n > 0).sort((a, b) => a.n - b.n);
  const used = clear.slice(-5);
  if (used.length < 3) {
    // Everything ran under the floor even at the largest size: that is flat.
    const all = points.filter((p) => Number.isFinite(p.ms));
    if (all.length >= 3 && Math.max(...all.map((p) => p.ms)) < NOISE_FLOOR_MS) {
      return { exponent: 0, perDoubling: 1, cls: CLASSES[0], used: [] };
    }
    return null;
  }
  const exponent = Math.max(0, slope(used));
  return { exponent, perDoubling: 2 ** exponent, cls: classify(exponent), used };
}

/** The class a complexity such as "O(n log W)" belongs to, or -1 if unknown. */
export function classOf(big: string): number {
  const s = big.replace(/\s+/g, "").replace("²", "^2").replace("³", "^3").toLowerCase();
  if (/^o\((1|logn|log\w+)\)$/.test(s)) return 0;
  if (/n\^3|n\*n\*n/.test(s)) return 3;
  if (/n\^2|n\*n/.test(s)) return 2;
  if (s.startsWith("o(n") || s.startsWith("o(m") || s.startsWith("o(v+e") || s.startsWith("o(e")) return 1;
  return -1;
}
