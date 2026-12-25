/** Choosing things by the calendar or by a number, the same way for everyone. */

/** Whole days since 1970 where the reader is. */
export const dayNumber = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
/** Weeks start on Monday. 1970 began on a Thursday. */
export const weekNumber = (day = dayNumber()) => Math.floor((day + 3) / 7);
export const weekStart = (week: number) => new Date((week * 7 - 3) * 86400000);

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Step through a list in strides that share no factor with its length, so everything has its turn and neighbours differ. */
export function pickFor(day: number, n: number): number {
  let stride = 29;
  while (gcd(stride, n) !== 1) stride++;
  return (day * stride) % n;
}

/** A small random number generator (mulberry32) that gives the same numbers for the same seed. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** n different items of a list, in the order drawn. */
export function draw<T>(from: readonly T[], n: number, roll: () => number): T[] {
  const left = [...from];
  const out: T[] = [];
  while (out.length < n && left.length) out.push(left.splice(Math.floor(roll() * left.length), 1)[0]);
  return out;
}
