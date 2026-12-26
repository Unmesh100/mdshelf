"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Gutter } from "@/components/Gutter";
import { ChevronDown, PauseIcon, PlayIcon, ReplayIcon } from "@/components/icons";
import { collect, type ArrayView, type Cell, type Frame, type GraphView, type GridView, type ListView, type Mark } from "@/lib/workshop/anim";
import { dryRun, type DryRun, namedInput, startFrame } from "@/lib/workshop/dryrun";
import { warm } from "@/lib/workshop/runner";
import { CodeEditor } from "./CodeEditor";
import { getAnimation } from "@/lib/workshop/animations";
import { recordAnimation } from "@/lib/workshop/progress";
import { seeded } from "@/lib/workshop/rng";
import { cn } from "@/lib/utils";
import { Btn, Kbd, Tabs } from "./ui";

const SPEEDS = [
  { label: "Slow", ms: 1500 },
  { label: "Normal", ms: 800 },
  { label: "Fast", ms: 350 },
  { label: "Very fast", ms: 120 },
];

const MARK_CELL: Record<Mark, string> = {
  active: "border-accent bg-accent font-semibold text-bg",
  compare: "border-warn bg-warn/15 text-fg",
  window: "border-accent/60 bg-accent/12",
  found: "border-good bg-good font-semibold text-bg",
  done: "border-good/60 bg-good/12",
  dim: "border-line text-fg-subtle opacity-40",
};

const MARK_STROKE: Record<Mark, string> = {
  active: "var(--accent)",
  compare: "var(--warn)",
  window: "var(--accent)",
  found: "var(--good)",
  done: "var(--good)",
  dim: "var(--line-strong)",
};

const OWN = "own";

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

  // Your own: code you write, dry-run line by line on the same input.
  const own = approach === OWN;
  const [mine, setMine] = useState(() => anim.approaches[anim.approaches.length - 1].code.join("\n"));
  const [dry, setDry] = useState<(DryRun & { code: string; input: unknown; id: number; autoplay: boolean }) | null>(null);
  const [running, setRunning] = useState(false);
  // What was saved in this browser can only be read once the page is on screen.
  useEffect(() => {
    const saved = localStorage.getItem(`dry:${anim.id}`);
    if (saved) setMine(saved);
  }, [anim.id]);

  const named = useMemo(() => namedInput(input, anim.dry as never, mine), [input, anim, mine]);
  const changed = !!dry && dry.code !== mine;
  const keep = useCallback(
    (code: string) => {
      setMine(code);
      localStorage.setItem(`dry:${anim.id}`, code);
    },
    [anim.id],
  );
  /** Run code (yours, or an approach's as it stands) line by line on the current input. */
  const runMine = useCallback(
    async (code: string = mine) => {
      if (code !== mine) keep(code);
      setApproach(OWN);
      setRunning(true);
      setPlaying(false);
      const result = await dryRun(code, namedInput(input, anim.dry as never, code));
      // A run that went well plays from its first step.
      setDry({ ...result, code, input, id: Date.now(), autoplay: result.frames.length > 2 && !result.error });
      setRunning(false);
    },
    [mine, input, anim, keep],
  );
  // A new input runs your code again, if it has run before; typing waits for a pause.
  useEffect(() => {
    if (!own || !dry || dry.input === input || running) return;
    const t = setTimeout(() => void runMine(dry.code), 350);
    return () => clearTimeout(t);
  }, [own, dry, input, running, runMine]);

  const current = own ? null : anim.approaches[Number(approach)];
  const fresh = own && dry && dry.input === input ? dry : null;
  const { frames, capped } = own ? (fresh ? fresh : { frames: [startFrame(named)], capped: false }) : runs[Number(approach)];
  const frame: Frame = frames[Math.min(i, frames.length - 1)];
  const last = i >= frames.length - 1;

  // A new input or approach starts from the first frame. Resetting during render avoids a stale frame flash.
  const [key, setKey] = useState("");
  const nextKey = `${approach}|${JSON.stringify(input)}|${fresh?.id ?? ""}`;
  if (key !== nextKey) {
    setKey(nextKey);
    setI(0);
    setPlaying(!!fresh?.autoplay);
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
      if (e.defaultPrevented || t.closest('input, textarea, select, [contenteditable], [role="separator"]')) return;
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
    <div className="relative grid gap-px border-y border-line bg-line lg:grid-cols-[minmax(0,1fr)_minmax(0,var(--aside,24rem))]">
      {/* Stage */}
      <div className="player-stage-col flex min-w-0 flex-col bg-bg">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-5 py-3 sm:px-8">
          <Tabs
            label="Approach"
            value={approach}
            onChange={(next) => {
              if (next === OWN) warm("python");
              setApproach(next);
            }}
            tabs={[
              ...anim.approaches.map((a, k) => ({ id: String(k), label: `${a.label}, ${runs[k].frames.length} steps` })),
              { id: OWN, label: fresh ? `Your own, ${fresh.frames.length} steps` : "Your own" },
            ]}
          />
          <label className="ml-auto flex items-center gap-2 text-fg-muted">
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
              className="field !w-auto py-1.5 pl-3 pr-2 text-fg"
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
            onChange={(e) => {
              // A valid input is drawn as you type; a half-typed one keeps the last good one.
              const typed = e.target.value;
              try {
                const value = anim.parse(typed);
                setCustom({ text: typed, input: value });
                setUseCustom(true);
              } catch {
                setCustom((c) => ({ text: typed, input: c.input }));
              }
            }}
            aria-label={`Your own input: ${anim.inputHint}`}
            placeholder={anim.inputHint}
            spellCheck={false}
            className="field min-w-0 flex-1 px-3 py-1.5 font-mono"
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
          {custom.error && <p className="w-full text-[0.875rem] text-bad">{custom.error}</p>}
        </form>
        <div className="player-stage flex flex-col justify-center gap-8 overflow-auto px-5 py-10 sm:px-8" tabIndex={0} role="group" aria-label="This step, drawn" aria-live="polite">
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
        <Gutter axis="y" resizes="prev" name="--stage" unit="px" initial={320} min={200} max={1100} id="pattern-stage" label="Resize the drawing and its caption" />
        <div className="player-note border-t border-line px-5 py-4 sm:px-8">
          <p className="min-h-[3.5rem] max-w-[60rem] text-lg leading-snug">
            {own && !fresh ? (running ? "Running your code…" : "Write your idea in the editor, in pseudocode or Python, then press Dry run. Every line it runs is drawn here.") : frame.note}
          </p>
          {frame.result && <p className="mt-1 text-lg font-semibold text-good">Answer: {frame.result}</p>}
          {capped && <p className="mt-1 text-[0.875rem] text-bad">This input makes too many steps to show them all; try a smaller one.</p>}
        </div>
        {/* Transport */}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 sm:px-8">
          <Btn size="sm" tone="quiet" onClick={() => (setPlaying(false), setI(0))} aria-label="Back to the start">
            <ReplayIcon className="size-4" />
          </Btn>
          <Btn size="sm" onClick={() => step(-1)} disabled={i === 0} aria-label="Step back">
            <ChevronDown className="size-4 rotate-90" />
          </Btn>
          <Btn size="sm" tone="ink" onClick={() => (last ? (setI(0), setPlaying(true)) : setPlaying((p) => !p))} aria-label={playing ? "Pause" : "Play"} className="min-w-[5.5rem]">
            {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
            {playing ? "Pause" : last ? "Replay" : "Play"}
          </Btn>
          <Btn size="sm" onClick={() => step(1)} disabled={last} aria-label="Step forward">
            <ChevronDown className="size-4 -rotate-90" />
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
          <span className="tabular-nums text-fg-subtle">
            Step {Math.min(i, frames.length - 1) + 1} of {frames.length}
          </span>
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed" className="field !w-auto py-1.5 pl-2.5 pr-2">
            {SPEEDS.map((s, k) => (
              <option key={s.label} value={k}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Gutter axis="x" resizes="next" name="--aside" unit="px" initial={384} min={300} max={(total) => total - 440} id="pattern-aside" label="Resize the drawing and the code" />

      {/* Code and variables */}
      <aside className="flex min-w-0 flex-col bg-bg">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-3">
          <div className="mr-auto min-w-0">
            <h2 className="head text-lg">{current ? current.label : "Your own"}</h2>
            <p className="mt-0.5 text-fg-muted">{current ? current.cost : "Pseudocode or Python, on the input on the left"}</p>
          </div>
          <Btn
            size="sm"
            tone="ink"
            data-sound="run"
            onClick={() => void runMine(current ? current.code.join("\n") : mine)}
            disabled={running}
            title="Dry run this code on the input (Ctrl or ⌘ with Enter)"
            className="min-w-[6.5rem]"
          >
            {running ? "Running…" : "Dry run"}
          </Btn>
        </div>
        <p className="flex items-center gap-2 border-b border-line bg-[var(--code-bg)] px-5 py-2 text-[0.875rem] text-fg-muted">
          <span className="size-1.5 shrink-0 rounded-full bg-good" aria-hidden />
          {current ? "Live editor: change any line, and it becomes your own version to dry-run." : changed && !running ? "Changed since it last ran: dry-run it again." : "Live editor: type, then dry-run line by line."}
        </p>
        <CodeEditor
          className="h-[var(--code,20rem)] min-h-[7rem] overflow-hidden"
          value={current ? current.code.join("\n") : mine}
          onChange={(code) => {
            if (current) setApproach(OWN);
            keep(code);
          }}
          lang="python"
          onRun={() => void runMine(current ? current.code.join("\n") : mine)}
          label={current ? `${current.label}, as pseudocode you can edit` : "Your own pseudocode or Python"}
          activeLine={current ? frame.line : fresh && !changed ? frame.line : 0}
          errorLine={fresh && !changed ? (fresh.error?.line ?? 0) : 0}
        />
        <Gutter axis="y" resizes="prev" name="--code" unit="px" initial={320} min={112} max={720} id="pattern-code" label="Resize the code and the variables" />
        <div className="flex-1 border-t border-line px-5 py-4">
          {own && (
            <div className="mb-5 space-y-3 text-[0.9375rem]">
              {fresh?.error && (
                <p className="text-bad" role="alert">
                  {fresh.error.line ? `Line ${fresh.error.line}: ` : ""}
                  {fresh.error.message}
                  {fresh.error.python && (
                    <>
                      {" "}It reads as <code className="font-mono">{fresh.error.python}</code>
                    </>
                  )}
                </p>
              )}
              {changed && !running && <p className="text-fg-muted">You changed the code since it ran. Dry run again to watch the new version.</p>}
              <p className="text-fg-muted">
                Ready to use: {Object.keys(named).map((k, n) => (
                  <span key={k}>
                    {n > 0 && ", "}
                    <code className="font-mono text-fg">{k}</code>
                  </span>
                ))}
                .
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-fg-muted">Start from</span>
                {anim.approaches.map((a) => (
                  <Btn
                    key={a.label}
                    size="sm"
                    tone="quiet"
                    onClick={() => keep(a.code.join("\n"))}
                  >
                    {a.label}
                  </Btn>
                ))}
              </div>
              <details className="group">
                <summary className="cursor-pointer font-semibold">How to write it</summary>
                <ul className="mt-2 space-y-1 text-fg-muted">
                  <li>Any Python works, functions and recursion included. A bare <code className="font-mono">return</code> ends the run with your answer.</li>
                  <li>
                    So does pseudocode like the code here: <code className="font-mono">for i from 0 to n - 1:</code>, <code className="font-mono">for each x in prices:</code>,{" "}
                    <code className="font-mono">else if</code>, <code className="font-mono">lo = 0, hi = n - 1</code>, <code className="font-mono">push x onto stack</code>,{" "}
                    <code className="font-mono">x = pop stack</code>, <code className="font-mono">swap a and b</code>, <code className="font-mono">stop</code>, <code className="font-mono">none</code>,{" "}
                    <code className="font-mono">length of xs</code>, <code className="font-mono">XOR</code>.
                  </li>
                  <li>Indent with spaces, as in Python. Lists draw as rows of cells, and <code className="font-mono">i</code>, <code className="font-mono">j</code>, <code className="font-mono">lo</code>, <code className="font-mono">hi</code> and the like point into them.</li>
                </ul>
              </details>
            </div>
          )}
          <h2 className="head text-lg">Variables</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 font-mono text-[0.875rem]">
            {Object.entries(frame.vars ?? {}).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-fg-subtle">{k}</dt>
                <dd className="m-0 break-all">{text(v)}</dd>
              </div>
            ))}
          </dl>
          {anim.approaches.length > 1 && (
            <p className="mt-6 border-t border-line pt-4 text-fg-muted">
              On this input: {anim.approaches.map((a, k) => `${a.label.toLowerCase()} takes ${runs[k].frames.length} steps`).join(", ")}
              {fresh && !fresh.error ? `, yours takes ${fresh.frames.length}` : ""}. Try a bigger input to see the gap widen.
            </p>
          )}
          <p className="mt-4 hidden text-[0.9375rem] text-fg-subtle lg:block">
            <Kbd>Space</Kbd> plays or pauses. <Kbd>←</Kbd> and <Kbd>→</Kbd> step.
          </p>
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
      <p className="mb-2 font-semibold">{view.name}</p>
      <div className="flex gap-1.5">
        {view.values.map((v, k) => {
          const mark = view.marks?.[k];
          const inRange = k >= from && k <= to;
          return (
            <div key={k} className="flex w-12 shrink-0 flex-col items-center">
              <div className="flex h-9 flex-col items-center justify-end text-[0.8125rem] leading-tight text-accent">
                {(byIndex.get(k) ?? []).map((n) => (
                  <span key={n} className="font-mono font-medium">
                    {n}
                  </span>
                ))}
                {byIndex.has(k) && <svg viewBox="0 0 10 6" className="mt-0.5 h-1.5 w-2.5" aria-hidden><path d="M0 0h10L5 6z" fill="currentColor" /></svg>}
              </div>
              <div
                className={cn(
                  "grid h-12 w-12 place-items-center rounded-md border font-mono text-[0.95rem] transition-colors duration-200",
                  mark ? MARK_CELL[mark] : inRange ? MARK_CELL.window : "border-line-strong bg-surface",
                )}
              >
                {text(v)}
              </div>
              <span className="mt-1 font-mono text-[0.8125rem] text-fg-subtle">{k}</span>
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
      <p className="mb-2 font-semibold">{view.name}</p>
      <table className="border-separate border-spacing-1 font-mono text-[0.875rem]">
        {view.colLabels && (
          <thead>
            <tr>
              {view.rowLabels && <th />}
              {view.colLabels.map((c, k) => (
                <th key={k} className="px-1 text-[0.8125rem] font-normal text-fg-subtle">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {view.values.map((row, r) => (
            <tr key={r}>
              {view.rowLabels && <th className="pr-2 text-right text-[0.8125rem] font-normal text-fg-subtle">{view.rowLabels[r]}</th>}
              {row.map((v, c) => {
                const mark = view.marks?.[`${r},${c}`];
                return (
                  <td key={c} className={cn("h-10 min-w-10 rounded border px-1.5 text-center transition-colors duration-200", mark ? MARK_CELL[mark] : "border-line bg-surface")}>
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
        const fill = mark === "active" ? "var(--accent)" : mark === "found" ? "var(--good)" : mark === "done" ? "color-mix(in oklab, var(--good) 18%, var(--surface))" : mark === "compare" ? "color-mix(in oklab, var(--warn) 24%, var(--surface))" : "var(--surface)";
        const ink = mark === "active" || mark === "found" ? "var(--bg)" : "var(--fg)";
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
      <p className="mb-2 font-semibold">
        {view.name} <span className="font-normal text-fg-subtle">({view.kind})</span>
      </p>
      <div className="flex min-h-12 items-center gap-1.5">
        {view.items.length === 0 && <span className="text-[0.875rem] text-fg-subtle">empty</span>}
        {view.items.map((v, k) => {
          const mark = view.marks?.[k];
          return (
            <span key={k} className={cn("grid h-10 min-w-10 place-items-center rounded-md border px-2 font-mono text-[0.875rem] transition-colors duration-200", mark ? MARK_CELL[mark] : "border-line-strong bg-surface")}>
              {text(v)}
            </span>
          );
        })}
      </div>
      {view.items.length > 1 && (ends[0] || ends[1]) && (
        <div className="mt-1 flex justify-between font-mono text-[0.8125rem] text-fg-subtle">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}
