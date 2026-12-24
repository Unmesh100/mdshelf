"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PauseIcon, PlayIcon, ReplayIcon } from "@/components/icons";
import { collect, type ArrayView, type Cell, type Frame, type GraphView, type GridView, type ListView, type Mark } from "@/lib/workshop/anim";
import { getAnimation } from "@/lib/workshop/animations";
import { recordAnimation } from "@/lib/workshop/progress";
import { seeded } from "@/lib/workshop/rng";
import { cn } from "@/lib/utils";
import { Btn, Tabs } from "./ui";

const SPEEDS = [
  { label: "Slow", ms: 1500 },
  { label: "Normal", ms: 800 },
  { label: "Fast", ms: 350 },
  { label: "Very fast", ms: 120 },
];

const MARK_CELL: Record<Mark, string> = {
  active: "border-accent bg-accent text-white",
  compare: "border-[#b7791f] bg-[#b7791f]/15 text-fg",
  window: "border-accent/50 bg-accent/10",
  found: "border-[#3f9a5b] bg-[#3f9a5b] text-white",
  done: "border-[#3f9a5b]/50 bg-[#3f9a5b]/10 text-fg-muted",
  dim: "border-line text-fg-subtle opacity-40",
};

const MARK_STROKE: Record<Mark, string> = {
  active: "var(--accent)",
  compare: "#b7791f",
  window: "var(--accent)",
  found: "#3f9a5b",
  done: "#3f9a5b",
  dim: "var(--line-strong)",
};

const text = (v: Cell | boolean | undefined) => (v === null || v === undefined ? "–" : typeof v === "boolean" ? (v ? "true" : "false") : String(v));

/** Plays one animation: pick an approach and an input, then step or play through its frames. */
export function AnimationPlayer({ id }: { id: string }) {
  const anim = getAnimation(id)!;
  const [approach, setApproach] = useState(String(anim.approaches.length - 1));
  const [preset, setPreset] = useState(0);
  const [custom, setCustom] = useState<{ text: string; input?: unknown; error?: string }>({ text: anim.format(anim.presets[0].input) });
  const [useCustom, setUseCustom] = useState(false);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const input = useCustom && custom.input !== undefined ? custom.input : anim.presets[preset].input;
  const runs = useMemo(() => anim.approaches.map((a) => collect(a, input)), [anim, input]);
  const current = anim.approaches[Number(approach)];
  const { frames, capped } = runs[Number(approach)];
  const frame: Frame = frames[Math.min(i, frames.length - 1)];
  const last = i >= frames.length - 1;

  // A new input or approach starts from the first frame. Resetting during render avoids a stale frame flash.
  const [key, setKey] = useState("");
  const nextKey = `${approach}|${useCustom ? custom.text : preset}`;
  if (key !== nextKey) {
    setKey(nextKey);
    setI(0);
    setPlaying(false);
  }

  useEffect(() => {
    if (!playing) return;
    if (last) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setI((n) => n + 1), SPEEDS[speed].ms);
    return () => clearTimeout(t);
  }, [playing, i, last, speed]);

  useEffect(() => {
    if (last && frames.length > 1) recordAnimation(anim.id);
  }, [last, frames.length, anim.id]);

  const step = useCallback((d: number) => {
    setPlaying(false);
    setI((n) => Math.max(0, Math.min(frames.length - 1, n + d)));
  }, [frames.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === " ") {
        e.preventDefault();
        if (last) {
          setI(0);
          setPlaying(true);
        } else setPlaying((p) => !p);
      } else return;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, last]);

  const applyCustom = () => {
    try {
      const value = anim.parse(custom.text);
      setCustom({ text: custom.text, input: value });
      setUseCustom(true);
    } catch (e) {
      setCustom({ text: custom.text, error: e instanceof Error ? e.message : String(e) });
    }
  };

  return (
    <div className="grid gap-px border-y border-line bg-line lg:grid-cols-[minmax(0,1fr)_24rem]">
      {/* Stage */}
      <div className="flex min-w-0 flex-col bg-bg">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-5 py-3 sm:px-8">
          {anim.approaches.length > 1 && (
            <Tabs label="Approach" value={approach} onChange={setApproach} tabs={anim.approaches.map((a, k) => ({ id: String(k), label: `${a.label} · ${runs[k].frames.length} steps` }))} />
          )}
          <label className="ml-auto flex items-center gap-2 text-[0.86rem] text-fg-muted">
            Input
            <select
              value={useCustom ? "custom" : String(preset)}
              onChange={(e) => {
                if (e.target.value === "custom") applyCustom();
                else {
                  setUseCustom(false);
                  setPreset(Number(e.target.value));
                  setCustom({ text: anim.format(anim.presets[Number(e.target.value)].input) });
                }
              }}
              className="rounded-full border border-line-strong bg-bg px-3 py-1 text-fg"
            >
              {anim.presets.map((p, k) => (
                <option key={k} value={k}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Your own</option>
            </select>
          </label>
        </div>
        <form
          className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-2.5 sm:px-8"
          onSubmit={(e) => {
            e.preventDefault();
            applyCustom();
          }}
        >
          <input
            value={custom.text}
            onChange={(e) => setCustom({ text: e.target.value })}
            aria-label={`Your own input: ${anim.inputHint}`}
            placeholder={anim.inputHint}
            spellCheck={false}
            className="min-w-0 flex-1 rounded-md border border-line bg-surface px-3 py-1.5 font-mono text-[0.82rem]"
          />
          <Btn size="sm" type="submit">
            Use this input
          </Btn>
          <Btn
            size="sm"
            tone="quiet"
            onClick={() => {
              const value = anim.random(seeded(Date.now() % 2147483647));
              setCustom({ text: anim.format(value), input: value });
              setUseCustom(true);
            }}
          >
            Random
          </Btn>
          {custom.error && <p className="w-full text-[0.85rem] text-accent">{custom.error}</p>}
        </form>
        <div className="flex min-h-[20rem] flex-1 flex-col justify-center gap-8 overflow-x-auto px-5 py-10 sm:px-8" aria-live="polite">
          {frame.arrays?.map((a) => <ArrayRow key={a.name} view={a} />)}
          {frame.grid && <GridTable view={frame.grid} />}
          {frame.graph && <GraphPicture view={frame.graph} />}
          {frame.lists && (
            <div className="flex flex-wrap gap-8">
              {frame.lists.map((l) => (
                <ListRow key={l.name} view={l} />
              ))}
            </div>
          )}
        </div>
        <div className="border-t border-line px-5 py-4 sm:px-8">
          <p className="min-h-[3rem] text-[1.02rem] leading-snug">{frame.note}</p>
          {frame.result && <p className="mt-1 font-medium text-[#3f9a5b]">Answer: {frame.result}</p>}
          {capped && <p className="mt-1 text-[0.85rem] text-accent">This input makes too many steps to show them all; try a smaller one.</p>}
        </div>
        {/* Transport */}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 sm:px-8">
          <Btn size="sm" tone="quiet" onClick={() => (setPlaying(false), setI(0))} aria-label="Back to the start">
            <ReplayIcon className="size-4" />
          </Btn>
          <Btn size="sm" onClick={() => step(-1)} disabled={i === 0} aria-label="Step back">
            ←
          </Btn>
          <Btn size="sm" tone="ink" onClick={() => (last ? (setI(0), setPlaying(true)) : setPlaying((p) => !p))} aria-label={playing ? "Pause" : "Play"} className="min-w-[5.5rem]">
            {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
            {playing ? "Pause" : last ? "Replay" : "Play"}
          </Btn>
          <Btn size="sm" onClick={() => step(1)} disabled={last} aria-label="Step forward">
            →
          </Btn>
          <input
            type="range"
            min={0}
            max={frames.length - 1}
            value={Math.min(i, frames.length - 1)}
            onChange={(e) => (setPlaying(false), setI(Number(e.target.value)))}
            aria-label="Step"
            className="min-w-[8rem] flex-1 accent-[var(--accent)]"
          />
          <span className="label tabular-nums text-fg-subtle">
            Step {Math.min(i, frames.length - 1) + 1} / {frames.length}
          </span>
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed" className="rounded-full border border-line-strong bg-bg px-2 py-1 text-[0.82rem]">
            {SPEEDS.map((s, k) => (
              <option key={s.label} value={k}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Code and variables */}
      <aside className="flex flex-col bg-bg">
        <div className="border-b border-line px-5 py-3">
          <p className="label text-fg-subtle">{current.label}</p>
          <p className="mt-0.5 text-[0.88rem] text-fg-muted">{current.cost}</p>
        </div>
        <ol className="m-0 list-none bg-[var(--code-bg)] py-3 font-mono text-[0.8rem] leading-[1.7] text-[#d9d3c7]" aria-label="Pseudocode">
          {current.code.map((line, k) => (
            <li
              key={k}
              aria-current={frame.line === k + 1 ? "step" : undefined}
              className={cn("flex gap-3 border-l-2 px-4 transition-colors", frame.line === k + 1 ? "border-accent bg-accent/35 text-white" : "border-transparent")}
            >
              <span className="w-4 shrink-0 select-none text-right text-[#6c675e]">{k + 1}</span>
              <span className="whitespace-pre">{line}</span>
            </li>
          ))}
        </ol>
        <div className="flex-1 px-5 py-4">
          <p className="label text-fg-subtle">Variables</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-mono text-[0.85rem]">
            {Object.entries(frame.vars ?? {}).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-fg-subtle">{k}</dt>
                <dd className="m-0 break-all">{text(v)}</dd>
              </div>
            ))}
          </dl>
          {anim.approaches.length > 1 && (
            <p className="mt-6 border-t border-line pt-4 text-[0.88rem] text-fg-muted">
              On this input: {anim.approaches.map((a, k) => `${a.label.toLowerCase()} takes ${runs[k].frames.length} steps`).join(", ")}. Try a bigger input to see the gap widen.
            </p>
          )}
          <p className="mt-4 text-[0.8rem] text-fg-subtle">Keys: Space plays or pauses, ← and → step.</p>
        </div>
      </aside>
    </div>
  );
}

function ArrayRow({ view }: { view: ArrayView }) {
  const byIndex = new Map<number, string[]>();
  for (const [name, at] of Object.entries(view.pointers ?? {})) {
    if (at >= 0 && at < view.values.length) byIndex.set(at, [...(byIndex.get(at) ?? []), name]);
  }
  const [from, to] = view.range ?? [-1, -2];
  return (
    <div>
      <p className="label mb-2 text-fg-subtle">{view.name}</p>
      <div className="flex gap-1.5">
        {view.values.map((v, k) => {
          const mark = view.marks?.[k];
          const inRange = k >= from && k <= to;
          return (
            <div key={k} className="flex w-12 shrink-0 flex-col items-center">
              <div className="flex h-9 flex-col items-center justify-end text-[0.7rem] leading-tight text-accent">
                {(byIndex.get(k) ?? []).map((n) => (
                  <span key={n} className="font-mono font-medium">
                    {n}
                  </span>
                ))}
                {byIndex.has(k) && <span aria-hidden>↓</span>}
              </div>
              <div
                className={cn(
                  "grid h-12 w-12 place-items-center rounded-md border font-mono text-[0.95rem] transition-colors duration-300",
                  mark ? MARK_CELL[mark] : inRange ? MARK_CELL.window : "border-line-strong bg-surface",
                )}
              >
                {text(v)}
              </div>
              <span className="mt-1 font-mono text-[0.68rem] text-fg-subtle">{k}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GridTable({ view }: { view: GridView }) {
  return (
    <div>
      <p className="label mb-2 text-fg-subtle">{view.name}</p>
      <table className="border-separate border-spacing-1 font-mono text-[0.85rem]">
        {view.colLabels && (
          <thead>
            <tr>
              {view.rowLabels && <th />}
              {view.colLabels.map((c, k) => (
                <th key={k} className="px-1 text-[0.72rem] font-normal text-fg-subtle">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {view.values.map((row, r) => (
            <tr key={r}>
              {view.rowLabels && <th className="pr-2 text-right text-[0.72rem] font-normal text-fg-subtle">{view.rowLabels[r]}</th>}
              {row.map((v, c) => {
                const mark = view.marks?.[`${r},${c}`];
                return (
                  <td key={c} className={cn("h-10 min-w-10 rounded border px-1.5 text-center transition-colors duration-300", mark ? MARK_CELL[mark] : "border-line bg-surface")}>
                    {text(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GraphPicture({ view }: { view: GraphView }) {
  const at = new Map(view.nodes.map((n) => [n.id, n]));
  const edgeMark = (a: string, b: string) => view.edgeMarks?.[`${a}>${b}`] ?? (view.directed ? undefined : view.edgeMarks?.[`${b}>${a}`]);
  return (
    <svg viewBox="-6 -6 112 72" className="mx-auto w-full max-w-[46rem]" role="img" aria-label="Graph">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
        </marker>
      </defs>
      {view.edges.map((e, k) => {
        const a = at.get(e.from);
        const b = at.get(e.to);
        if (!a || !b) return null;
        const mark = edgeMark(e.from, e.to);
        // Stop the line at the node's edge so arrowheads stay visible.
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const r = 4.6;
        return (
          <g key={k}>
            <line
              x1={a.x + (dx / len) * r}
              y1={a.y + (dy / len) * r}
              x2={b.x - (dx / len) * r}
              y2={b.y - (dy / len) * r}
              stroke={mark ? MARK_STROKE[mark] : "var(--line-strong)"}
              strokeWidth={mark && mark !== "dim" ? 0.9 : 0.5}
              markerEnd={view.directed ? "url(#arrow)" : undefined}
            />
            {e.label && (
              <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 1.2} fontSize={2.6} textAnchor="middle" fill="var(--fg-muted)">
                {e.label}
              </text>
            )}
          </g>
        );
      })}
      {view.nodes.map((n) => {
        const mark = view.nodeMarks?.[n.id];
        const fill = mark === "active" ? "var(--accent)" : mark === "found" ? "#3f9a5b" : mark === "done" ? "color-mix(in oklab, #3f9a5b 18%, var(--surface))" : mark === "compare" ? "color-mix(in oklab, #b7791f 22%, var(--surface))" : "var(--surface)";
        const ink = mark === "active" || mark === "found" ? "#fff" : "var(--fg)";
        return (
          <g key={n.id} opacity={mark === "dim" ? 0.4 : 1}>
            <circle cx={n.x} cy={n.y} r={4.4} fill={fill} stroke={mark ? MARK_STROKE[mark] : "var(--line-strong)"} strokeWidth={0.5} />
            <text x={n.x} y={n.y + 1.1} fontSize={3} textAnchor="middle" fill={ink} fontFamily="var(--font-mono)">
              {n.label ?? n.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function ListRow({ view }: { view: ListView }) {
  const ends = view.kind === "stack" ? ["bottom", "top"] : view.kind === "queue" ? ["front", "back"] : view.kind === "heap" ? ["smallest first", ""] : ["", ""];
  return (
    <div>
      <p className="label mb-2 text-fg-subtle">
        {view.name} <span className="normal-case tracking-normal">({view.kind})</span>
      </p>
      <div className="flex min-h-12 items-center gap-1.5">
        {view.items.length === 0 && <span className="text-[0.85rem] text-fg-subtle">empty</span>}
        {view.items.map((v, k) => {
          const mark = view.marks?.[k];
          return (
            <span key={k} className={cn("grid h-10 min-w-10 place-items-center rounded-md border px-2 font-mono text-[0.88rem] transition-colors duration-300", mark ? MARK_CELL[mark] : "border-line-strong bg-surface")}>
              {text(v)}
            </span>
          );
        })}
      </div>
      {view.items.length > 1 && (ends[0] || ends[1]) && (
        <div className="mt-1 flex justify-between font-mono text-[0.68rem] text-fg-subtle">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}
