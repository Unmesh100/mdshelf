"use client";

import { useEffect, useMemo, useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { gauss, mean, range, seeded, solve, spread, sum } from "@/lib/bench/maths";
import { Arrow, B, Dot, fix, Frame, Key, Line, Plot, Row, Slider, Word, type Pt, type Tone } from "./kit";

/* ---------------------------------------------------------------- */

export function StepSize() {
  const [size, setSize] = useState(0.1);
  const xs = [-4];
  for (let i = 0; i < 20; i++) xs.push(xs[i] - size * 2 * xs[i]);
  const seen = xs.filter((x) => Math.abs(x) <= 5.2);
  const last = xs[20];
  const says =
    size < 0.045 ? "The steps are safe and very slow."
      : size < 0.485 ? "It slides down one side and settles."
        : size < 0.515 ? "One jump lands on the bottom. In real life you never know this number in advance."
          : size < 0.985 ? "It leaps across the valley every time, a little lower on each side."
            : size < 1.005 ? "It bounces between two sides for ever and learns nothing."
              : "Every leap lands higher than the last. The error grows without end.";
  return (
    <Frame
      title="One slider, five different fates"
      controls={<Slider wide label="Step size" value={size} min={0.01} max={1.1} step={0.01} onChange={setSize} show={(v) => v.toFixed(2)} />}
      says={
        <>
          {says} After 20 steps the error is <B>{last * last < 0.0005 ? "0.000" : last * last > 9999 ? Math.round(last * last).toLocaleString("en-GB") : (last * last).toFixed(3)}</B>. It began at 16.
        </>
      }
    >
      <Plot x={[-5.2, 5.2]} y={[-1, 27]} yLabel="error" xLabel="weight" label="A valley and the first twenty steps across it">
        <Line points={spread(-5.2, 5.2, 120).map((x) => [x, x * x] as const)} tone="fg-muted" />
        {seen.slice(1).map((x, i) => (i < 8 ? <Arrow key={i} from={[seen[i], seen[i] ** 2]} to={[x, x * x]} tone="f1" width={1.5} /> : <Line key={i} points={[[seen[i], seen[i] ** 2], [x, x * x]]} tone="f1" width={1.25} />))}
        {seen.map((x, i) => <Dot key={i} at={[x, x * x]} tone={i ? "f1" : "f2"} r={i ? 4 : 6.5} title={`Step ${i}: weight ${fix(x)}, error ${fix(x * x)}`} />)}
        <Word at={[-4, 16]} dx={-12} dy={4} anchor="end">start</Word>
      </Plot>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const LONG = 1 / 60;
const height = ([x, y]: Pt) => LONG * x * x + y * y;
const slope = ([x, y]: Pt): Pt => [2 * LONG * x, 2 * y];
const FROM: Pt = [-7, 2];
const STEPS = 80;

const WALKS: { name: string; tone: Tone; path: Pt[] }[] = (() => {
  const plain: Pt[] = [FROM];
  const rolling: Pt[] = [FROM];
  const adam: Pt[] = [FROM];
  let v = [0, 0];
  let m = [0, 0];
  let s = [0, 0];
  for (let t = 1; t <= STEPS; t++) {
    const g = slope(plain[t - 1]);
    plain.push([plain[t - 1][0] - 0.9 * g[0], plain[t - 1][1] - 0.9 * g[1]]);
    const h = slope(rolling[t - 1]);
    v = [0.8 * v[0] + h[0], 0.8 * v[1] + h[1]];
    rolling.push([rolling[t - 1][0] - 0.3 * v[0], rolling[t - 1][1] - 0.3 * v[1]]);
    const k = slope(adam[t - 1]);
    m = m.map((x, i) => 0.9 * x + 0.1 * k[i]);
    s = s.map((x, i) => 0.999 * x + 0.001 * k[i] ** 2);
    adam.push(adam[t - 1].map((x, i) => x - (0.4 * (m[i] / (1 - 0.9 ** t))) / (Math.sqrt(s[i] / (1 - 0.999 ** t)) + 1e-8)) as unknown as Pt);
  }
  return [
    { name: "Plain steps", tone: "f2", path: plain },
    { name: "Momentum", tone: "f1", path: rolling },
    { name: "Adam", tone: "f3", path: adam },
  ];
})();

export function ThreeWays() {
  const [at, setAt] = useState(6);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (at >= STEPS) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setAt((a) => a + 1), 90);
    return () => clearTimeout(t);
  }, [playing, at]);
  const first = [...WALKS].sort((a, b) => height(a.path[at]) - height(b.path[at]))[0];
  return (
    <Frame
      title="The same long valley, three ways down"
      controls={
        <>
          <Slider wide label="Steps taken" value={at} min={0} max={STEPS} onChange={(v) => { setPlaying(false); setAt(v); }} />
          <Row>
            <Btn size="sm" tone="ink" onClick={() => { if (at >= STEPS) setAt(0); setPlaying((p) => !p); }}>{playing ? "Pause" : "Play"}</Btn>
          </Row>
        </>
      }
      says={
        <>
          Error after {at} steps: {WALKS.map((w, i) => <span key={w.name}>{i ? ", " : ""}{w.name.toLowerCase().replace("adam", "Adam")} <B>{height(w.path[at]).toFixed(3)}</B></span>)}. {at ? `${first.name} ${first.name.endsWith("s") ? "are" : "is"} lowest right now.` : ""}
        </>
      }
    >
      <Plot x={[-8, 3.5]} y={[-2.6, 2.6]} equal origin grid={false} label="A long narrow valley from above, with three walks">
        {[0.05, 0.3, 0.9, 1.9, 3.3, 5.2].map((l) => <Line key={l} points={spread(0, 2 * Math.PI, 90).map((t) => [Math.sqrt(l / LONG) * Math.cos(t), Math.sqrt(l) * Math.sin(t)] as const)} tone="line-strong" width={1} />)}
        {WALKS.map((w) => (
          <g key={w.name}>
            <Line points={w.path.slice(0, at + 1)} tone={w.tone} width={2} />
            <Dot at={w.path[at]} tone={w.tone} r={6.5} title={w.name} />
          </g>
        ))}
        <Word at={FROM} dx={8} dy={-8}>start</Word>
        <Word at={[0, 0]} dx={6} dy={16}>bottom</Word>
      </Plot>
      <Key items={WALKS.map((w) => ({ name: w.name, tone: w.tone, mark: "line" as const }))} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const real = (x: number) => Math.sin(2.6 * x) + 0.4 * x;
const DATA = (() => {
  const r = seeded(2);
  const draw = (x: number): Pt => [x, real(x) + 0.28 * gauss(r)];
  return { seen: spread(-0.96, 0.96, 11).map((x) => draw(x + 0.05 * (2 * r() - 1))), fresh: range(200).map(() => draw(-0.96 + 1.92 * r())) };
})();
const POWER = 10;

function fitted(lambda: number): (x: number) => number {
  const F = DATA.seen.map(([x]) => range(POWER + 1).map((k) => x ** k));
  const A = range(POWER + 1).map((i) => range(POWER + 1).map((j) => sum(F.map((f) => f[i] * f[j])) + (i === j && i > 0 ? lambda : 0)));
  const w = solve(A, range(POWER + 1).map((i) => sum(F.map((f, n) => f[i] * DATA.seen[n][1]))));
  return (x) => sum(w.map((v, k) => v * x ** k));
}
const miss = (f: (x: number) => number, rows: Pt[]) => Math.sqrt(mean(rows.map(([x, y]) => (f(x) - y) ** 2)));

export function HoldBack() {
  const [e, setE] = useState(-9);
  const table = useMemo(() => range(45).map((i) => {
    const at = -9 + i * 0.25;
    const f = fitted(10 ** at);
    return { at, f, seen: miss(f, DATA.seen), fresh: miss(f, DATA.fresh) };
  }), []);
  const row = table.reduce((a, b) => (Math.abs(b.at - e) < Math.abs(a.at - e) ? b : a));
  const best = table.reduce((a, b) => (b.fresh < a.fresh ? b : a));
  return (
    <Frame
      title="Rein in a curve that tries too hard"
      controls={
        <>
          <Slider wide label="Penalty on large weights" value={e} min={-9} max={2} step={0.25} onChange={setE} show={() => (e <= -9 ? "almost none" : e >= 0 ? String(Number((10 ** e).toPrecision(2))) : `10^${fix(e, e % 1 ? 2 : 0)}`)} />
          <Row>
            <Btn size="sm" onClick={() => setE(best.at)}>Best for new points</Btn>
          </Row>
        </>
      }
      says={
        <>
          Typical miss on the points it learned from: {fix(row.seen)}. On 200 new points: <B>{fix(row.fresh)}</B>. {row.at < best.at - 1 ? "It has learned the noise by heart." : row.at > best.at + 1 ? "Held back so hard that it cannot follow the bend." : "About as good as it gets: the noise alone is 0.28."}
        </>
      }
    >
      <Plot x={[-1, 1]} y={[-2.4, 2.4]} label="Eleven points, the truth and a fitted curve">
        <Line points={spread(-1, 1, 120).map((x) => [x, real(x)] as const)} tone="fg-subtle" dash />
        <Line points={spread(-1, 1, 260).map((x) => [x, row.f(x)] as const)} tone="f1" width={2.5} />
        {DATA.seen.map((p, i) => <Dot key={i} at={p} tone="f2" r={5.5} />)}
      </Plot>
      <Key items={[{ name: "points it learned from", tone: "f2" }, { name: "the fitted curve", tone: "f1", mark: "line" }, { name: "the truth", tone: "fg-subtle", mark: "dash" }]} />
    </Frame>
  );
}
