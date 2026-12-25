"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { clamp } from "@/lib/bench/maths";
import { cn } from "@/lib/utils";

/* The parts every figure is made of: a frame, controls, and a plot you can drag things on. */

export type Tone = "f1" | "f2" | "f3" | "fg" | "fg-muted" | "fg-subtle" | "line-strong" | "good" | "bad";
export const ink = (t: Tone) => `var(--${t})`;
export type Pt = readonly [number, number];

/** A figure with its controls, and a sentence that says what it shows right now. */
export function Frame({ title, children, controls, says }: { title: string; children: ReactNode; controls?: ReactNode; says: ReactNode }) {
  return (
    <figure className="fig rounded-xl bg-surface p-4 sm:p-6" data-lenis-prevent-touch>
      <figcaption className="head mb-3 text-lg">{title}</figcaption>
      {children}
      {controls && <div className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">{controls}</div>}
      <p className="mt-4 min-h-[3.2em] border-t border-line pt-4 tabular-nums" role="status">
        {says}
      </p>
    </figure>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, show = String, wide }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; show?: (v: number) => string; wide?: boolean }) {
  return (
    <label className={cn("block min-w-0", wide && "sm:col-span-2")}>
      <span className="flex items-baseline justify-between gap-4">
        <span className="text-fg-muted">{label}</span>
        <span className="font-semibold tabular-nums">{show(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show(value)} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** One of a few choices, side by side. */
export function Pick<T extends string>({ label, options, value, onChange, wide }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; wide?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <span className="block text-fg-muted">{label}</span>
      <div role="radiogroup" aria-label={label} className="mt-1.5 flex flex-wrap gap-1 rounded-[8px] bg-sunken p-1">
        {options.map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={value === id}
            onClick={() => onChange(id)}
            className={cn("min-h-9 flex-1 whitespace-nowrap rounded-[6px] px-3 text-[0.9375rem] font-semibold", value === id ? "bg-bg text-fg shadow-[0_1px_2px_rgb(0_0_0/0.18)]" : "text-fg-muted hover:text-fg")}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-5 accent-[var(--fg)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-3 sm:col-span-2">{children}</div>;

/** Which colour is which. Shape repeats the difference, so colour is never the only clue. */
export function Key({ items }: { items: { name: ReactNode; tone: Tone; mark?: "dot" | "line" | "dash" | "ring" | "box" }[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.9375rem] text-fg-muted">
      {items.map((x, i) => (
        <li key={i} className="flex items-center gap-2">
          <svg width="18" height="12" aria-hidden>
            {x.mark === "line" || x.mark === "dash" ? (
              <line x1="0" x2="18" y1="6" y2="6" stroke={ink(x.tone)} strokeWidth="2.5" strokeDasharray={x.mark === "dash" ? "5 3" : undefined} />
            ) : x.mark === "ring" ? (
              <circle cx="9" cy="6" r="4.5" fill="none" stroke={ink(x.tone)} strokeWidth="2" />
            ) : x.mark === "box" ? (
              <rect x="3" y="0" width="12" height="12" rx="2" fill={ink(x.tone)} />
            ) : (
              <circle cx="9" cy="6" r="5" fill={ink(x.tone)} />
            )}
          </svg>
          {x.name}
        </li>
      ))}
    </ul>
  );
}

/** The width the figure really has, so that text in a drawing keeps its size on a phone. */
export function useWidth(initial = 560) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const o = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}

type Scale = { X: (v: number) => number; Y: (v: number) => number; at: (e: { clientX: number; clientY: number }) => [number, number]; x: Pt; y: Pt; left: number; right: number; top: number; bottom: number; clip: string };
const ScaleContext = createContext<Scale | null>(null);
export const useScale = () => {
  const s = useContext(ScaleContext);
  if (!s) throw new Error("This must be drawn inside a Plot");
  return s;
};

/** Round numbers to mark on an axis. */
function ticksFor([a, b]: Pt, want: number): number[] {
  const raw = Math.abs(b - a) / want;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.999) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(Math.min(a, b) / step - 1e-9) * step; v <= Math.max(a, b) + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

const plain = (v: number) => String(v).replace("-", "−");

export function Plot({
  x,
  y,
  aspect = 0.62,
  equal,
  label,
  xLabel,
  yLabel,
  xTicks,
  yTicks,
  xShow = plain,
  yShow = plain,
  grid = true,
  origin,
  children,
}: {
  x: Pt;
  y: Pt;
  /** Height as a share of the width. */
  aspect?: number;
  /** One unit is as long upwards as it is sideways. */
  equal?: boolean;
  label: string;
  xLabel?: string;
  yLabel?: string;
  xTicks?: number[] | false;
  yTicks?: number[] | false;
  xShow?: (v: number) => string;
  yShow?: (v: number) => string;
  grid?: boolean;
  /** Draw the axes through zero instead of along the edges. */
  origin?: boolean;
  children: ReactNode;
}) {
  const [ref, w] = useWidth();
  const svg = useRef<SVGSVGElement>(null);
  const clip = useId();
  const left = yTicks === false || origin ? 6 : yLabel ? 52 : 40;
  const bottomPad = xTicks === false || origin ? 6 : xLabel ? 44 : 26;
  const top = 10;
  const right = w - 8;
  const h = equal ? ((right - left) * Math.abs(y[1] - y[0])) / Math.abs(x[1] - x[0]) + top + bottomPad : Math.max(200, w * aspect);
  const bottom = h - bottomPad;
  const X = (v: number) => left + ((v - x[0]) / (x[1] - x[0])) * (right - left);
  const Y = (v: number) => bottom - ((v - y[0]) / (y[1] - y[0])) * (bottom - top);
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * w;
    const py = ((e.clientY - r.top) / r.height) * h;
    return [x[0] + ((px - left) / (right - left)) * (x[1] - x[0]), y[0] + ((bottom - py) / (bottom - top)) * (y[1] - y[0])];
  };
  const xt = xTicks === false ? [] : (xTicks ?? ticksFor(x, w < 420 ? 5 : 8));
  const yt = yTicks === false ? [] : (yTicks ?? ticksFor(y, 5));
  return (
    <div ref={ref}>
      <svg ref={svg} width="100%" viewBox={`0 0 ${w} ${h}`} role="group" aria-label={label} className="block select-none overflow-visible">
        <defs>
          <clipPath id={clip}>
            <rect x={left} y={top} width={Math.max(0, right - left)} height={Math.max(0, bottom - top)} />
          </clipPath>
        </defs>
        <g aria-hidden>
          {grid && xt.map((v) => <line key={`x${v}`} x1={X(v)} x2={X(v)} y1={top} y2={bottom} stroke="var(--line)" />)}
          {grid && yt.map((v) => <line key={`y${v}`} y1={Y(v)} y2={Y(v)} x1={left} x2={right} stroke="var(--line)" />)}
          {origin ? (
            <>
              <line x1={left} x2={right} y1={Y(0)} y2={Y(0)} stroke="var(--line-strong)" />
              <line y1={top} y2={bottom} x1={X(0)} x2={X(0)} stroke="var(--line-strong)" />
            </>
          ) : (
            xTicks !== false && <line x1={left} x2={right} y1={bottom} y2={bottom} stroke="var(--line-strong)" />
          )}
          {!origin && xt.map((v) => <text key={v} x={X(v)} y={bottom + 18} textAnchor="middle">{xShow(v)}</text>)}
          {!origin && yt.map((v) => <text key={v} x={left - 8} y={Y(v) + 4} textAnchor="end">{yShow(v)}</text>)}
          {xLabel && <text x={(left + right) / 2} y={h - 6} textAnchor="middle">{xLabel}</text>}
          {yLabel && <text transform={`translate(12 ${(top + bottom) / 2}) rotate(-90)`} textAnchor="middle">{yLabel}</text>}
        </g>
        <ScaleContext.Provider value={{ X, Y, at, x, y, left, right, top, bottom, clip: `url(#${clip})` }}>{children}</ScaleContext.Provider>
      </svg>
    </div>
  );
}

export function Line({ points, tone = "f1", width = 2.25, dash, opacity }: { points: Pt[]; tone?: Tone; width?: number; dash?: boolean; opacity?: number }) {
  const { X, Y, clip } = useScale();
  return <polyline clipPath={clip} fill="none" stroke={ink(tone)} strokeWidth={width} strokeDasharray={dash ? "6 5" : undefined} strokeLinejoin="round" strokeLinecap="round" opacity={opacity} points={points.map(([a, b]) => `${X(a).toFixed(2)},${Y(b).toFixed(2)}`).join(" ")} />;
}

/** The area between a curve and a level. */
export function Area({ points, base = 0, tone = "f1", opacity = 0.22 }: { points: Pt[]; base?: number; tone?: Tone; opacity?: number }) {
  const { X, Y, clip } = useScale();
  if (points.length < 2) return null;
  const line = points.map(([a, b]) => `${X(a).toFixed(2)},${Y(b).toFixed(2)}`);
  return <polygon clipPath={clip} fill={ink(tone)} opacity={opacity} points={[`${X(points[0][0])},${Y(base)}`, ...line, `${X(points.at(-1)![0])},${Y(base)}`].join(" ")} />;
}

export function Dot({ at, tone = "f1", r = 4.5, ring, title }: { at: Pt; tone?: Tone; r?: number; ring?: boolean; title?: string }) {
  const { X, Y } = useScale();
  return (
    <circle cx={X(at[0])} cy={Y(at[1])} r={r} fill={ring ? "var(--surface)" : ink(tone)} stroke={ring ? ink(tone) : "var(--surface)"} strokeWidth={ring ? 2 : 1.5}>
      {title && <title>{title}</title>}
    </circle>
  );
}

export function Arrow({ from = [0, 0], to, tone = "f1", width = 3, dash }: { from?: Pt; to: Pt; tone?: Tone; width?: number; dash?: boolean }) {
  const { X, Y } = useScale();
  const [x0, y0, x1, y1] = [X(from[0]), Y(from[1]), X(to[0]), Y(to[1])];
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 2) return <circle cx={x1} cy={y1} r={3} fill={ink(tone)} />;
  const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
  const s = Math.min(12, len * 0.6);
  return (
    <g>
      <line x1={x0} y1={y0} x2={x1 - ux * s * 0.8} y2={y1 - uy * s * 0.8} stroke={ink(tone)} strokeWidth={width} strokeDasharray={dash ? "6 5" : undefined} />
      <polygon fill={ink(tone)} points={`${x1},${y1} ${x1 - ux * s - uy * s * 0.45},${y1 - uy * s + ux * s * 0.45} ${x1 - ux * s + uy * s * 0.45},${y1 - uy * s - ux * s * 0.45}`} />
    </g>
  );
}

export function Word({ at, children, dx = 0, dy = 0, anchor = "start", strong }: { at: Pt; children: ReactNode; dx?: number; dy?: number; anchor?: "start" | "middle" | "end"; strong?: boolean }) {
  const { X, Y } = useScale();
  return (
    <text x={X(at[0]) + dx} y={Y(at[1]) + dy} textAnchor={anchor} className={strong ? "strong" : undefined} style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 4, strokeLinejoin: "round" }}>
      {children}
    </text>
  );
}

/** Something to drag, or to move with the arrow keys. */
export function Handle({ at, onMove, label, tone = "f1", step = 0.1, lock, r = 7 }: { at: Pt; onMove: (x: number, y: number) => void; label: string; tone?: Tone; step?: number; lock?: "x" | "y"; r?: number }) {
  const s = useScale();
  const inside = (a: number, b: number) => {
    const snap = (v: number) => Math.round(v / step) * step;
    const [x0, x1] = [Math.min(...s.x), Math.max(...s.x)];
    const [y0, y1] = [Math.min(...s.y), Math.max(...s.y)];
    onMove(lock === "x" ? at[0] : Number(clamp(snap(a), x0, x1).toFixed(6)), lock === "y" ? at[1] : Number(clamp(snap(b), y0, y1).toFixed(6)));
  };
  const drag = (e: PointerEvent<SVGGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) inside(...s.at(e));
  };
  const keys = (e: KeyboardEvent) => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[e.key];
    if (!k) return;
    e.preventDefault();
    const by = step * (e.shiftKey ? 5 : 1);
    inside(at[0] + k[0] * by, at[1] + k[1] * by);
  };
  const where = [lock !== "x" && `${Number(at[0].toFixed(2))} across`, lock !== "y" && `${Number(at[1].toFixed(2))} up`].filter(Boolean).join(", ");
  return (
    <g
      className="grab"
      tabIndex={0}
      role="slider"
      aria-label={label}
      aria-valuenow={Number((lock === "x" ? at[1] : at[0]).toFixed(3))}
      aria-valuetext={where}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.stopPropagation();
      }}
      onPointerMove={drag}
      onKeyDown={keys}
    >
      <circle cx={s.X(at[0])} cy={s.Y(at[1])} r={r + 9} fill={ink(tone)} fillOpacity={0.14} stroke={ink(tone)} strokeOpacity={0} />
      <circle cx={s.X(at[0])} cy={s.Y(at[1])} r={r} fill={ink(tone)} stroke="var(--surface)" strokeWidth={2} />
    </g>
  );
}

/** Upright bars from zero, with rounded tops. */
export function Bars({ values, width = 0.76, tone = "f1", tones, titles, at }: { values: number[]; width?: number; tone?: Tone; tones?: Tone[]; titles?: string[]; at?: number[] }) {
  const { X, Y } = useScale();
  return values.map((v, i) => {
    const c = at?.[i] ?? i;
    const [x0, x1] = [X(c - width / 2), X(c + width / 2)];
    const top = Y(v);
    const h = Math.max(0, Y(0) - top);
    const r = Math.min(4, h, (x1 - x0) / 2);
    return (
      <path key={i} fill={ink(tones?.[i] ?? tone)} d={`M${x0},${top + h} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x1 - r} Q${x1},${top} ${x1},${top + r} V${top + h} Z`}>
        {titles && <title>{titles[i]}</title>}
      </path>
    );
  });
}

export const fix = (v: number, d = 2) => {
  const s = v.toFixed(d);
  return Number(s) === 0 ? (0).toFixed(d) : s.replace("-", "−");
};
export const pct = (v: number, d = 0) => `${(100 * v).toFixed(d)}%`;
export const B = ({ children }: { children: ReactNode }) => <b className="font-semibold">{children}</b>;
