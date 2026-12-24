/** A small seeded random generator (mulberry32), so generated tests are the same on every build. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** An integer from lo to hi, both included. */
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: <T,>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)],
    ints: (n: number, lo: number, hi: number) => Array.from({ length: n }, () => lo + Math.floor(next() * (hi - lo + 1))),
    word: (len: number, letters = "abcdefghijklmnopqrstuvwxyz") => Array.from({ length: len }, () => letters[Math.floor(next() * letters.length)]).join(""),
    shuffle: <T,>(xs: T[]) => {
      const out = [...xs];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

export type Rng = ReturnType<typeof seeded>;

/** Build cases from argument generators and a reference solution. */
export function generate<A extends unknown[]>(seed: number, count: number, make: (r: Rng, i: number) => A, solve: (...args: A) => unknown) {
  const r = seeded(seed);
  return Array.from({ length: count }, (_, i) => {
    const args = make(r, i);
    const expected = solve(...(structuredClone(args) as A));
    return { args, expected };
  });
}
