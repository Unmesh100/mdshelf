"use client";

import { useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { clamp, entropy, range, sum } from "@/lib/bench/maths";
import { B, Bars, Dot, fix, Frame, Handle, Key, Line, pct, Plot, Row, Slider, useScale, Word, type Pt, type Tone } from "./kit";

/* ---------------------------------------------------------------- */

const SIGNALS = ["Sun", "Cloud", "Rain", "Snow"];

export function SurpriseBars() {
  const [w, setW] = useState([8, 4, 2, 2]);
  const total = sum(w) || 1;
  const p = w.map((x) => x / total);
  const h = entropy(p);
  const bits = (x: number) => (x > 0 ? `${fix(-Math.log2(x), 1)} bits` : "never");
  return (
    <Frame
      title="Change the weather, and count the surprise"
      controls={
        <>
          {SIGNALS.map((s, i) => (
            <Slider key={s} label={s} value={w[i]} min={0} max={16} onChange={(v) => setW((o) => o.map((x, k) => (k === i ? v : x)))} show={() => pct(p[i], Number.isInteger(+(p[i] * 100).toFixed(6)) ? 0 : 1)} />
          ))}
          <Row>
            <Btn size="sm" onClick={() => setW([4, 4, 4, 4])}>All alike</Btn>
            <Btn size="sm" onClick={() => setW([8, 4, 2, 2])}>Halves</Btn>
            <Btn size="sm" onClick={() => setW([16, 0, 0, 0])}>Always sun</Btn>
          </Row>
        </>
      }
      says={
        sum(w) === 0 ? "Give at least one kind of weather a chance." : (
          <>
            Entropy <B>{fix(h)} bits</B>: that is the surprise you get per day, on average. {h > 1.995 ? "Four equal chances are the most uncertain sky there can be." : h < 0.005 ? "You always know what is coming, so a forecast tells you nothing." : `The most it could be with four kinds is 2.`}
          </>
        )
      }
    >
      <Plot x={[-0.6, 3.6]} y={[0, 1.12]} yTicks={[0, 0.25, 0.5, 0.75, 1]} yShow={(v) => pct(v)} xTicks={range(4)} xShow={(v) => SIGNALS[v]} grid={false} label="The chance of each kind of weather" aspect={0.5}>
        <Bars values={sum(w) ? p : [0, 0, 0, 0]} width={0.6} tone="f1" titles={p.map((x, i) => `${SIGNALS[i]}: ${pct(x)}, ${bits(x)}`)} />
        {sum(w) > 0 && p.map((x, i) => <Word key={i} at={[i, x]} dy={-8} anchor="middle" strong>{bits(x)}</Word>)}
      </Plot>
      <p className="mt-1 text-[0.9375rem] text-fg-muted">Above each bar: how surprised you are when it happens.</p>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const TRUTH = [0.4, 0.3, 0.15, 0.1, 0.05];
const CAKES = ["Apple", "Carrot", "Lemon", "Plum", "Fig"];

export function WrongMap() {
  const [q, setQ] = useState([0.05, 0.1, 0.2, 0.25, 0.4]);
  const set = (i: number, v: number) =>
    setQ((o) => {
      const to = clamp(v, 0.01, 0.9);
      const rest = sum(o) - o[i];
      return o.map((x, k) => (k === i ? to : (x * (1 - to)) / rest));
    });
  const cross = (a: number[], b: number[]) => sum(a.map((x, i) => -x * Math.log2(b[i])));
  const [h, c] = [entropy(TRUTH), cross(TRUTH, q)];
  const back = cross(q, TRUTH) - entropy(q);
  return (
    <Frame
      title="Drag your guesses towards the truth"
      controls={
        <Row>
          <Btn size="sm" onClick={() => setQ(TRUTH)}>Guess perfectly</Btn>
          <Btn size="sm" onClick={() => setQ([0.2, 0.2, 0.2, 0.2, 0.2])}>Guess evenly</Btn>
          <Btn size="sm" tone="quiet" onClick={() => setQ([0.05, 0.1, 0.2, 0.25, 0.4])}>Start again</Btn>
        </Row>
      }
      says={
        <>
          Your guesses cost {fix(c)} bits per order, and the truth itself needs {fix(h)}. The difference, <B>{fix(Math.max(0, c - h))} bits</B>, is the KL divergence. Swap the roles of truth and guess and it is {fix(Math.max(0, back))}.
        </>
      }
    >
      <Plot x={[-0.6, 4.6]} y={[0, 0.7]} yShow={(v) => pct(v)} xTicks={range(5)} xShow={(v) => CAKES[v]} grid={false} label="How often each cake is ordered, and your guesses" aspect={0.55}>
        <Bars values={TRUTH} width={0.62} tone="line-strong" titles={TRUTH.map((x, i) => `${CAKES[i]}: really ${pct(x)}`)} />
        {q.map((v, i) => <Line key={i} points={[[i - 0.36, v], [i + 0.36, v]]} tone="f1" width={3} />)}
        {q.map((v, i) => <Handle key={i} at={[i, v]} lock="x" step={0.01} onMove={(_, y) => set(i, y)} label={`Your guess for ${CAKES[i]}`} />)}
      </Plot>
      <Key items={[{ name: "how often it is really ordered", tone: "line-strong", mark: "box" }, { name: "your guess", tone: "f1", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

// Hours since the last visit, and whether the customer came back.
const VISITS: [number, 0 | 1][] = [[0.5, 1], [1.1, 1], [1.6, 1], [2, 0], [2.4, 1], [2.9, 1], [3.3, 1], [3.8, 1], [4.2, 0], [4.6, 1], [5.1, 0], [5.5, 1], [5.9, 0], [6.4, 0], [6.8, 0], [7.2, 1], [7.7, 0], [8.1, 0], [8.6, 0], [9.2, 0]];
const doubt = (rows: [number, 0 | 1][]) => {
  const p = sum(rows.map((r) => r[1])) / Math.max(1, rows.length);
  return entropy([p, 1 - p]);
};
const gainAt = (t: number) => {
  const [l, r] = [VISITS.filter((v) => v[0] <= t), VISITS.filter((v) => v[0] > t)];
  return doubt(VISITS) - (l.length * doubt(l) + r.length * doubt(r)) / VISITS.length;
};

export function BestQuestion() {
  const [t, setT] = useState(8);
  const [l, r] = [VISITS.filter((v) => v[0] <= t), VISITS.filter((v) => v[0] > t)];
  const yes = (rows: typeof VISITS) => sum(rows.map((v) => v[1]));
  const cuts = VISITS.slice(1).map((v, i) => (v[0] + VISITS[i][0]) / 2);
  const best = cuts.reduce((a, b) => (gainAt(b) > gainAt(a) ? b : a));
  const steps: Pt[] = cuts.flatMap((c, i) => {
    const [a, b] = [VISITS[i][0], VISITS[i + 1][0]];
    return [[a, gainAt(c)], [b, gainAt(c)]] as Pt[];
  });
  return (
    <Frame
      title="Slide the question along"
      controls={
        <Row>
          <Btn size="sm" onClick={() => setT(Number(best.toFixed(2)))}>Find the best question</Btn>
        </Row>
      }
      says={
        <>
          “Was the last visit at most {fix(t, 1)} days ago?” On the left {yes(l)} of {l.length} came back, on the right {yes(r)} of {r.length}. The answer is worth <B>{fix(gainAt(t))} bits</B>, out of the {fix(doubt(VISITS))} you started with.
        </>
      }
    >
      <Plot x={[0, 10]} y={[-0.6, 1.7]} yTicks={[0, 1]} yShow={(v) => (v ? "yes" : "no")} xTicks={false} grid={false} label="Customers by days since their last visit" aspect={0.32}>
        <Side t={t} share={[yes(l) / Math.max(1, l.length), yes(r) / Math.max(1, r.length)]} />
        {VISITS.map(([x, y]) => <Dot key={x} at={[x, y]} tone={y ? "f1" : "f2"} ring={!y} r={6} title={`${x} days: ${y ? "came back" : "did not come back"}`} />)}
        <Line points={[[t, -0.6], [t, 1.7]]} tone="fg" width={2} />
        <Handle at={[t, 1.45]} lock="y" step={0.05} onMove={(x) => setT(clamp(x, 0.6, 9.1))} label="Where the question cuts" tone="fg" />
      </Plot>
      <Plot x={[0, 10]} y={[0, 0.5]} yTicks={[0, 0.25, 0.5]} xLabel="days since the last visit" label="What each cut is worth" aspect={0.28}>
        <Line points={steps} tone="f3" />
        <Dot at={[t, gainAt(t)]} tone="f3" r={6} />
        <Word at={[0, 0.5]} dx={6} dy={16}>bits gained by cutting here</Word>
      </Plot>
      <Key items={[{ name: "came back", tone: "f1" }, { name: "did not", tone: "f2", mark: "ring" }, { name: "worth of each cut", tone: "f3", mark: "line" }]} />
    </Frame>
  );
}

function Side({ t, share }: { t: number; share: [number, number] }) {
  const { X, top, bottom, left, right } = useScale();
  const tone = (s: number): Tone => (s >= 0.5 ? "f1" : "f2");
  return (
    <g opacity={0.12}>
      <rect x={left} y={top} width={X(t) - left} height={bottom - top} fill={`var(--${tone(share[0])})`} />
      <rect x={X(t)} y={top} width={right - X(t)} height={bottom - top} fill={`var(--${tone(share[1])})`} />
    </g>
  );
}
