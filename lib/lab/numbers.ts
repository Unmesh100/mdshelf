const SCALE: Record<string, number> = { "": 1, k: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, g: 1e9, billion: 1e9, t: 1e12, trillion: 1e12, thousand: 1e3 };

/** Reads an estimate the way people type one: "2300", "2,300", "2.3k", "1.5 M", "3e5". */
export function parseEstimate(text: string): number | null {
  const m = /^\s*~?\$?\s*(\d[\d,_\s]*\.?\d*(?:e\d+)?|\.\d+)\s*([a-z]*)\s*$/i.exec(text);
  if (!m) return null;
  const unit = m[2].toLowerCase();
  if (!(unit in SCALE)) return null;
  const value = Number(m[1].replace(/[,_\s]/g, "")) * SCALE[unit];
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** 1234567 → "1.2M". */
export function short(value: number): string {
  for (const [size, unit] of [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]] as const) {
    if (value >= size * 0.9995) return `${trim(value / size)}${unit}`;
  }
  return trim(value);
}
const trim = (n: number) => String(n >= 100 ? Math.round(n) : n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100);

export type Judgement = { level: "spot-on" | "close" | "off"; text: string };

/** Estimates are judged by ratio: half as much and twice as much are equally far off. */
export function judge(guess: number, answer: number, within = 2): Judgement {
  const ratio = guess / answer;
  const off = ratio >= 1 ? ratio : 1 / ratio;
  if (off <= 1.15) return { level: "spot-on", text: "Spot on" };
  if (off <= within) return { level: "close", text: "Close enough" };
  const times = off >= 1e6 ? "over a million" : off >= 10 ? Math.round(off).toLocaleString("en-US") : (Math.round(off * 10) / 10).toString();
  return { level: "off", text: `${times}× too ${ratio > 1 ? "high" : "low"}` };
}
