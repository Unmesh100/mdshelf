/** Small numerical helpers for the interactive figures. */

/** A repeatable source of random numbers between 0 and 1. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One draw from the standard normal distribution. */
export const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs: number[]) => sum(xs) / Math.max(1, xs.length);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** n numbers evenly spaced from a to b, both included. */
export const spread = (a: number, b: number, n: number) => range(n).map((i) => a + ((b - a) * i) / (n - 1));

export const normalPdf = (x: number, m = 0, s = 1) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));

/** Area under the standard normal curve to the left of z (error below 1.5e-7). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = normalPdf(z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - tail : tail;
}

/** The z with a given area to its left, found by bisection. */
export function normalQuantile(p: number): number {
  let [a, b] = [-9, 9];
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (normalCdf(m) < p) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

export function softmax(xs: number[]): number[] {
  const top = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - top));
  const s = sum(e);
  return e.map((x) => x / s);
}

/** Bits of surprise, on average. */
export const entropy = (p: number[]) => sum(p.map((x) => (x > 0 ? -x * Math.log2(x) : 0)));

/** Solve A x = b by elimination with row swaps. */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) x[r] = (M[r][n] - sum(range(n).map((k) => (k > r ? M[r][k] * x[k] : 0)))) / M[r][r];
  return x;
}

/** Split a table into layers, strongest first, by turning pairs of columns until they are all at right angles. */
export function svd(A: number[][]): { u: number[][]; s: number[]; v: number[][] } {
  const rows = A.length;
  const cols = A[0].length;
  const U = range(cols).map((j) => A.map((r) => r[j]));
  const V = range(cols).map((j) => range(cols).map((i) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < cols; p++)
      for (let q = p + 1; q < cols; q++) {
        let [a, b, c] = [0, 0, 0];
        for (let i = 0; i < rows; i++) {
          a += U[p][i] ** 2;
          b += U[q][i] ** 2;
          c += U[p][i] * U[q][i];
        }
        if (Math.abs(c) <= 1e-12 * Math.sqrt(a * b) || c === 0) continue;
        off++;
        const z = (b - a) / (2 * c);
        const t = Math.sign(z || 1) / (Math.abs(z) + Math.sqrt(1 + z * z));
        const cs = 1 / Math.sqrt(1 + t * t);
        const sn = cs * t;
        for (const M of [U, V])
          for (let i = 0; i < M[p].length; i++) {
            const x = M[p][i];
            M[p][i] = cs * x - sn * M[q][i];
            M[q][i] = sn * x + cs * M[q][i];
          }
      }
    if (!off) break;
  }
  const s = U.map((u) => Math.hypot(...u));
  const order = range(cols).sort((a, b) => s[b] - s[a]);
  return { u: order.map((j) => U[j].map((x) => x / (s[j] || 1))), s: order.map((j) => s[j]), v: order.map((j) => V[j]) };
}

/** A number for a sentence: 1234567 -> "1.23 million". */
export function big(n: number): string {
  for (const [size, name] of [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"]] as const) if (n >= size) return `${Number((n / size).toPrecision(3))} ${name}`;
  return Math.round(n).toLocaleString("en-GB");
}
