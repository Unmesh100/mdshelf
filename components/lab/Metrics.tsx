"use client";

import { useEffect, useRef } from "react";
import { decimalsOf, formatMetric, LEVEL_WORD, levelOf } from "@/lib/lab/metrics";
import type { Metric, MetricValue, MetricValues } from "@/lib/lab/types";
import { cn } from "@/lib/utils";

/** A number that counts from its previous value to the new one. */
function Count({ value, unit }: { value: MetricValue | undefined; unit?: string }) {
  const node = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useEffect(() => {
    const from = shown.current;
    shown.current = value;
    const el = node.current;
    if (!el || typeof from !== "number" || typeof value !== "number" || from === value) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const places = Math.max(decimalsOf(value), 0);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / 700);
      const eased = 1 - (1 - t) ** 3;
      el.textContent = formatMetric(from + (value - from) * eased, unit, places);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = formatMetric(value, unit);
    };
  }, [value, unit]);

  return <span ref={node}>{formatMetric(value, unit)}</span>;
}

/** The instrument strip above a stage. */
export function Metrics({ metrics, values }: { metrics: Metric[]; values?: MetricValues }) {
  return (
    <dl className="lab-tones grid shrink-0 border-b border-line" style={{ gridTemplateColumns: `repeat(${metrics.length}, minmax(0, 1fr))` }}>
      {metrics.map((metric, i) => {
        const value = values?.[metric.key];
        const level = levelOf(metric, value);
        return (
          <div key={metric.key} className={cn("flex min-w-0 flex-col justify-between px-3 py-2.5 sm:px-5 sm:py-3", i > 0 && "border-l border-line")}>
            <dt className="line-clamp-2 text-[0.8125rem] leading-tight text-fg-muted sm:block sm:truncate sm:text-[0.875rem] sm:leading-normal">{metric.label}</dt>
            <dd className={cn("mt-1 flex items-center gap-2 whitespace-nowrap head text-[1.0625rem] tabular-nums transition-colors duration-200 sm:text-[1.1875rem]", `lab-level-${level}`)}>
              <Count value={value} unit={metric.unit} />
              <span className="sr-only">{LEVEL_WORD[level]}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
