"use client";

import { useEffect, useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { cn } from "@/lib/utils";

/** One squirrel in one frame: x, y, the nuts it holds, and what is in its nest. */
type Walker = [x: number, y: number, holding: number[], stored: number];
export type Game = {
  seed: number;
  hedges: [number, number][];
  nests: [number, number][];
  /** x, y, worth */
  nuts: [number, number, number][];
  /** both squirrels, and the nuts that are still there */
  frames: [Walker, Walker, [number, number][]][];
  points: [number, number];
};

const S = 40;
const PACE = { Slow: 420, Normal: 200, Fast: 80 } as const;

function Nut({ x, y, worth, r }: { x: number; y: number; worth: number; r?: number }) {
  const size = r ?? (worth >= 5 ? 14 : worth >= 3 ? 12 : 8.5);
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M${-size} ${-size * 0.1} C${-size} ${size * 0.8} ${-size * 0.3} ${size} 0 ${size * 1.15} C${size * 0.3} ${size} ${size} ${size * 0.8} ${size} ${-size * 0.1} Z`} fill="var(--nut)" />
      <path d={`M${-size * 1.1} ${-size * 0.05} Q0 ${-size * 1.7} ${size * 1.1} ${-size * 0.05} Z`} fill="var(--nut-cap)" />
      {worth > 1 && !r && (
        <text textAnchor="middle" y={size * 0.72} style={{ fontSize: size * 0.98, fontWeight: 700, fill: "var(--on-nut)" }}>
          {worth}
        </text>
      )}
    </g>
  );
}

function Squirrel({ walker, tone, flip, name, pace }: { walker: Walker; tone: string; flip: boolean; name: string; pace: number }) {
  const [x, y, holding] = walker;
  return (
    <g className="walks" style={{ transform: `translate(${(x + 0.5) * S}px, ${(y + 0.5) * S}px)`, ["--pace" as string]: `${pace}ms` }}>
      <title>{name}</title>
      <g transform={flip ? "scale(-1 1)" : undefined} fill={tone} stroke="var(--bg)" strokeWidth={1.5} paintOrder="stroke">
        <path d="M-5 13 C-19 14 -20 -2 -14 -9 C-10 -15 -2 -12 -4 -6 C-5 -2 -10 -1 -7 5 Z" />
        <ellipse cx={2} cy={6} rx={8} ry={9} />
        <circle cx={7} cy={-6} r={6.5} />
        <path d="M3 -10 L4 -17 L8.5 -11.5 Z" />
      </g>
      <circle cx={flip ? -9 : 9} cy={-7} r={1.5} fill="var(--bg)" />
      {holding.map((w, i) => (
        <Nut key={i} x={-10 + i * 10} y={18} worth={w} r={w >= 5 ? 4.5 : w >= 3 ? 3.9 : 3} />
      ))}
    </g>
  );
}

/** The garden, one turn at a time, with buttons to run it. */
export function Garden({ game, width, height, names }: { game: Game; width: number; height: number; names: [string, string] }) {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<keyof typeof PACE>("Normal");
  const last = game.frames.length - 1;
  const [a, b, left] = game.frames[Math.min(at, last)];
  const there = new Set(left.map(([x, y]) => `${x},${y}`));
  const pace = PACE[speed];

  useEffect(() => {
    if (!playing || at >= last) return;
    const t = setTimeout(() => setAt(at + 1), pace);
    return () => clearTimeout(t);
  }, [playing, at, last, pace]);

  const running = playing && at < last;
  const toggle = () => {
    if (at >= last) setAt(0);
    setPlaying(!running);
  };
  const tones = ["var(--f1)", "var(--f2)"];

  return (
    <div className="fig garden">
      <div className="grid grid-cols-2 gap-x-6">
        {([a, b] as const).map((w, i) => (
          <p key={i} className={cn("flex items-baseline gap-3", i && "flex-row-reverse text-right")}>
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: tones[i] }} />
            <span className="min-w-0 truncate font-semibold">{names[i]}</span>
            <span className={cn("display text-2xl tabular-nums", i ? "mr-auto" : "ml-auto")}>{w[3]}</span>
          </p>
        ))}
      </div>
      <svg viewBox={`-2 -2 ${width * S + 4} ${height * S + 4}`} role="img" aria-label={`Turn ${at} of ${last}. ${names[0]} stands at column ${a[0] + 1}, row ${a[1] + 1}, and has stored ${a[3]}. ${names[1]} stands at column ${b[0] + 1}, row ${b[1] + 1}, and has stored ${b[3]}. ${left.length} nuts are left.`} className="mt-3 block w-full select-none rounded-lg bg-surface">
        {Array.from({ length: width - 1 }, (_, i) => (
          <line key={`v${i}`} x1={(i + 1) * S} x2={(i + 1) * S} y1={0} y2={height * S} stroke="var(--line)" />
        ))}
        {Array.from({ length: height - 1 }, (_, i) => (
          <line key={`h${i}`} y1={(i + 1) * S} y2={(i + 1) * S} x1={0} x2={width * S} stroke="var(--line)" />
        ))}
        {game.nests.map(([x, y], i) => (
          <rect key={i} x={x * S + 3} y={y * S + 3} width={S - 6} height={S - 6} rx={9} fill="none" stroke={tones[i]} strokeWidth={2.5} strokeDasharray="5 3.5" />
        ))}
        {game.hedges.map(([x, y]) => (
          <rect key={`${x},${y}`} x={x * S + 2} y={y * S + 2} width={S - 4} height={S - 4} rx={10} fill="var(--hedge)" />
        ))}
        {game.nuts.map(([x, y, worth]) => there.has(`${x},${y}`) && <Nut key={`${x},${y}`} x={(x + 0.5) * S} y={(y + 0.5) * S} worth={worth} />)}
        <Squirrel walker={b} tone={tones[1]} flip name={names[1]} pace={pace} />
        <Squirrel walker={a} tone={tones[0]} flip={false} name={names[0]} pace={pace} />
      </svg>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Btn size="sm" tone="ink" onClick={toggle} className="min-w-[5.5rem]">
          {running ? "Pause" : at >= last ? "Again" : "Play"}
        </Btn>
        <Btn size="sm" onClick={() => (setPlaying(false), setAt(Math.max(0, at - 1)))} disabled={at === 0} aria-label="One turn back">
          Back
        </Btn>
        <Btn size="sm" onClick={() => (setPlaying(false), setAt(Math.min(last, at + 1)))} disabled={at >= last} aria-label="One turn on">
          On
        </Btn>
        <label className="ml-auto flex items-center gap-2 text-fg-muted">
          Speed
          <select value={speed} onChange={(e) => setSpeed(e.target.value as keyof typeof PACE)} className="field h-9 px-2.5 text-fg">
            {Object.keys(PACE).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="flex w-full items-center gap-4">
          <span className="w-28 shrink-0 tabular-nums text-fg-muted">
            Turn {at} of {last}
          </span>
          <input type="range" min={0} max={last} value={at} onChange={(e) => (setPlaying(false), setAt(Number(e.target.value)))} aria-valuetext={`Turn ${at}`} className="min-w-0 flex-1" />
        </label>
      </div>
    </div>
  );
}
