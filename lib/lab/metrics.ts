import type { Metric, MetricValue } from "./types";

export type MetricLevel = "good" | "warn" | "bad" | "none";

export function levelOf(metric: Metric, value: MetricValue | undefined): MetricLevel {
  const { warn, bad } = metric;
  if (typeof value !== "number" || warn === undefined || bad === undefined) return "none";
  if (bad > warn) return value >= bad ? "bad" : value >= warn ? "warn" : "good";
  return value <= bad ? "bad" : value <= warn ? "warn" : "good";
}

export function formatMetric(value: MetricValue | undefined, unit = "", decimals?: number): string {
  if (value === undefined) return "–";
  if (typeof value === "string") return value;
  const places = decimals ?? decimalsOf(value);
  const number = value.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places });
  if (unit === "$") return `$${number}`;
  return /^[%/×]/.test(unit) || !unit ? `${number}${unit}` : `${number} ${unit}`;
}

export const decimalsOf = (value: number): number => Math.min(3, String(value).split(".")[1]?.length ?? 0);

export const LEVEL_WORD: Record<MetricLevel, string> = { good: "healthy", warn: "strained", bad: "critical", none: "" };
