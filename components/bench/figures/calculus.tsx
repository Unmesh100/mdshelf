"use client";

import { useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { range, spread, sum } from "@/lib/bench/maths";
import { Arrow, B, Dot, fix, Frame, Handle, ink, Key, Line, Pick, Plot, Row, Slider, useWidth, Word, type Pt } from "./kit";

/* ---------------------------------------------------------------- */

const curve = (x: number) => 0.12 * x ** 3 - 0.9 * x ** 2 + 1.4 * x + 3;
const curveSlope = (x: number) => 0.36 * x ** 2 - 1.8 * x + 1.4;

export function SlopeAtPoint() {
  const [x, setX] = useState(1.8);
  const [g, setG] = useState(0);
  const gap = 10 ** (0.4 - g);
  const slope = (curve(x + gap) - curve(x)) / gap;
  const line = (t: number) => curve(x) + slope * (t - x);
  return (
    <Frame
      title="Slide the point, then close the gap"
      controls={<Slider wide label="Gap between the two points" value={g} min={0} max={3.4} step={0.05} onChange={setG} show={() => (gap < 0.1 ? gap.toFixed(3) : gap.toFixed(2))} />}
      says={
        <>
          Between the two points the curve rises {fix(slope)} for every step across. The slope at the point itself is <B>{fix(curveSlope(x))}</B>, so the gap still costs you {fix(Math.abs(slope - curveSlope(x)), 3)}.
        </>
      }
    >
      <Plot x={[-1, 7]} y={[-2.5, 5]} label="A curve and a line through two of its points">
        <Line points={spread(-1, 7, 140).map((t) => [t, curve(t)] as const)} tone="fg-muted" />
        <Line points={[[-1, line(-1)], [7, line(7)]]} tone="f1" width={2.5} />
        <Dot at={[x + gap, curve(x + gap)]} tone="f2" r={6} />
        <Handle at={[x, curve(x)]} lock="y" step={0.05} onMove={(v) => setX(Math.min(5.8, v))} label="Point on the curve" />
      </Plot>
      <Key items={[{ name: "the point", tone: "f1" }, { name: "its neighbour, one gap away", tone: "f2" }, { name: "the line through both", tone: "f1", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

// A bowl that is longer one way than the other, turned a little.
const T = 0.45;
const [P, Q] = [0.35, 1.6];
const bowl = ([x, y]: Pt) => {
  const [a, b] = [x * Math.cos(T) + y * Math.sin(T), -x * Math.sin(T) + y * Math.cos(T)];
  return 0.5 * (P * a * a + Q * b * b);
};
const downhill = ([x, y]: Pt): Pt => {
  const [a, b] = [x * Math.cos(T) + y * Math.sin(T), -x * Math.sin(T) + y * Math.cos(T)];
  return [P * a * Math.cos(T) - Q * b * Math.sin(T), P * a * Math.sin(T) + Q * b * Math.cos(T)];
};
const ring = (level: number): Pt[] =>
  spread(0, 2 * Math.PI, 80).map((t) => {
    const [a, b] = [Math.sqrt((2 * level) / P) * Math.cos(t), Math.sqrt((2 * level) / Q) * Math.sin(t)];
    return [a * Math.cos(T) - b * Math.sin(T), a * Math.sin(T) + b * Math.cos(T)] as const;
  });

export function WayDown() {
  const [path, setPath] = useState<Pt[]>([[-3.4, 1.4]]);
  const [size, setSize] = useState(0.4);
  const here = path.at(-1)!;
  const g = downhill(here);
  const step = (n: number) =>
    setPath((p) => {
      const out = [...p];
      for (let i = 0; i < n; i++) {
        const at = out.at(-1)!;
        const d = downhill(at);
        out.push([at[0] - size * d[0], at[1] - size * d[1]]);
      }
      return out.slice(-60);
    });
  const steep = Math.hypot(...g);
  return (
    <Frame
      title="Drag the point, or walk downhill"
      controls={
        <>
          <Slider label="Step size" value={size} min={0.05} max={1.3} step={0.05} onChange={setSize} show={(v) => v.toFixed(2)} />
          <Row>
            <Btn size="sm" tone="ink" onClick={() => step(1)}>Take a step</Btn>
            <Btn size="sm" onClick={() => step(10)}>Take ten</Btn>
            <Btn size="sm" tone="quiet" onClick={() => setPath([[-3.4, 1.4]])}>Start again</Btn>
          </Row>
        </>
      }
      says={
        <>
          Height <B>{bowl(here).toFixed(3)}</B>, slope {fix(steep)}{path.length > 1 ? `, after ${path.length - 1} step${path.length > 2 ? "s" : ""}` : ""}.{" "}
          {steep < 0.02 ? "The arrow has all but gone: you are at the bottom." : steep > 20 ? "The steps are too long, and each one lands higher up the other side." : "The arrow crosses the nearest ring at a right angle. It points down, but not straight at the bottom."}
        </>
      }
    >
      <Plot x={[-4.6, 4.6]} y={[-3, 3]} equal origin grid={false} label="A valley seen from above, with rings of equal height">
        {[0.06, 0.25, 0.6, 1.15, 1.9, 2.9, 4.2, 5.8, 7.8].map((l) => <Line key={l} points={ring(l)} tone="line-strong" width={1.25} />)}
        <Dot at={[0, 0]} tone="fg-subtle" r={3} />
        <Line points={path} tone="f2" width={1.75} />
        {path.slice(0, -1).map((p, i) => <Dot key={i} at={p} tone="f2" r={3} />)}
        {steep > 0.02 && steep < 20 && <Arrow from={here} to={[here[0] - 0.9 * g[0], here[1] - 0.9 * g[1]]} tone="f1" />}
        <Handle at={here} onMove={(x, y) => setPath([[x, y]])} label="Where you stand" />
        <Word at={[0, 0]} dx={8} dy={16}>bottom</Word>
      </Plot>
      <Key items={[{ name: "steepest way down", tone: "f1", mark: "line" }, { name: "steps so far", tone: "f2", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

export function BlameGraph() {
  const [w, setW] = useState(1.5);
  const [b, setB] = useState(0.5);
  const [back, setBack] = useState(0);
  const [ref, width] = useWidth();
  const [x, t] = [2, 5];
  const p = w * x;
  const y = p + b;
  const e = y - t;
  const loss = e * e;
  // Each gradient is the one to its right times the slope of the step between them.
  const gE = 2 * e;
  const nodes = [
    { id: "w", name: "w", at: [0, 0], value: w, grad: gE * x, when: 4 },
    { id: "x", name: "x", at: [0, 1], value: x, grad: gE * w, when: 4 },
    { id: "p", name: "w × x", at: [1, 0.5], value: p, grad: gE, when: 3 },
    { id: "b", name: "b", at: [1, 1.5], value: b, grad: gE, when: 3 },
    { id: "y", name: "guess", at: [2, 1], value: y, grad: gE, when: 2 },
    { id: "e", name: "miss", at: [3, 1], value: e, grad: gE, when: 1 },
    { id: "L", name: "loss", at: [4, 1], value: loss, grad: 1, when: 0 },
  ];
  const links = [["w", "p"], ["x", "p"], ["p", "y"], ["b", "y"], ["y", "e"], ["e", "L"]];
  const H = 260;
  const box = Math.min(84, width / 5.6);
  const X = (c: number) => box / 2 + 2 + (c / 4) * (width - box - 4);
  const Y = (r: number) => 42 + (r / 1.5) * (H - 90);
  const find = (id: string) => nodes.find((n) => n.id === id)!;
  const story = [
    <>The loss is <B>{fix(loss)}</B>. Now ask: if a number changed a little, how much would the loss change? Start at the end and work back.</>,
    <>Squaring has a slope of 2 × miss, so nudging the miss by a little changes the loss by <B>{fix(gE)}</B> times as much.</>,
    <>The guess and the miss move together, one for one, so the blame passes through unchanged: <B>{fix(gE)}</B>.</>,
    <>A sum hands the same blame to both of its parts. So b already has its answer: <B>{fix(gE)}</B>.</>,
    <>A product multiplies the blame by the <i>other</i> number. For w that is {fix(gE)} × {x} = <B>{fix(gE * x)}</B>. {e < 0 ? "It is negative: making w bigger makes the loss smaller." : e > 0 ? "It is positive: making w smaller makes the loss smaller." : "The guess is exact, so nothing is to blame."}</>,
  ];
  const learn = () => {
    setW((v) => Number((v - 0.05 * gE * x).toFixed(4)));
    setB((v) => Number((v - 0.05 * gE).toFixed(4)));
  };
  return (
    <Frame
      title="Pass the blame back, one step at a time"
      controls={
        <>
          <Slider label="w" value={w} min={-1} max={4} step={0.1} onChange={setW} show={(v) => fix(v)} />
          <Slider label="b" value={b} min={-3} max={3} step={0.1} onChange={setB} show={(v) => fix(v)} />
          <Row>
            <Btn size="sm" tone="ink" onClick={() => setBack((v) => (v + 1) % 5)}>{back < 4 ? "Back one step" : "Start over"}</Btn>
            <Btn size="sm" onClick={learn} disabled={back < 4}>Learn from it</Btn>
          </Row>
        </>
      }
      says={story[back]}
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`From inputs to loss. ${nodes.map((n) => `${n.name} is ${fix(n.value)}${back >= n.when ? `, blame ${fix(n.grad)}` : ""}`).join("; ")}`}>
          {links.map(([a, c]) => {
            const [m, n] = [find(a), find(c)];
            const lit = back >= m.when && back > 0;
            return <line key={a + c} x1={X(m.at[0]) + box / 2} y1={Y(m.at[1])} x2={X(n.at[0]) - box / 2} y2={Y(n.at[1])} stroke={lit ? ink("f2") : "var(--line-strong)"} strokeWidth={lit ? 3 : 1.5} />;
          })}
          {nodes.map((n) => (
            <g key={n.id} transform={`translate(${X(n.at[0])} ${Y(n.at[1])})`}>
              <rect x={-box / 2} y={-25} width={box} height={50} rx={8} fill="var(--bg)" stroke="var(--line-strong)" />
              <text textAnchor="middle" y={-7}>{n.name}</text>
              <text textAnchor="middle" y={14} className="strong" style={{ fontSize: 16 }}>{fix(n.value)}</text>
              {back >= n.when && <text textAnchor="middle" y={44} style={{ fill: ink("f2"), fontWeight: 640, fontSize: 14 }}>{fix(n.grad)}</text>}
            </g>
          ))}
        </svg>
      </div>
      <Key items={[{ name: "value, worked out from left to right", tone: "fg", mark: "box" }, { name: "blame, worked out from right to left", tone: "f2", mark: "line" }]} />
      <p className="mt-2 text-[0.9375rem] text-fg-muted">The right answer is {t}. The miss is the guess minus {t}.</p>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const CURVES = {
  sin: { name: "sin x", f: Math.sin, d: (n: number, a: number) => [Math.sin(a), Math.cos(a), -Math.sin(a), -Math.cos(a)][n % 4], y: [-2.5, 2.5] },
  exp: { name: "eˣ", f: Math.exp, d: (_n: number, a: number) => Math.exp(a), y: [-2, 12] },
  bell: { name: "1 / (1 + x²)", f: (x: number) => 1 / (1 + x * x), d: null, y: [-1, 2] },
} as const;
/** Coefficients of 1/(1+x²) around a point: divide the power series one term at a time. */
const bellTerms = (a: number, n: number) => {
  const c = [1 / (1 + a * a)];
  for (let k = 1; k <= n; k++) c.push(-(2 * a * c[k - 1] + (k > 1 ? c[k - 2] : 0)) / (1 + a * a));
  return c;
};

export function CopyTheCurve() {
  const [which, setWhich] = useState<keyof typeof CURVES>("sin");
  const [n, setN] = useState(1);
  const [a, setA] = useState(0);
  const c = CURVES[which];
  const fact = (k: number) => range(k).reduce((f, i) => f * (i + 1), 1);
  const terms = c.d ? range(n + 1).map((k) => c.d!(k, a) / fact(k)) : bellTerms(a, n);
  const copy = (x: number) => sum(terms.map((t, k) => t * (x - a) ** k));
  // How far from the point the copy stays within 0.1 of the curve, on its worse side.
  const good = [1, -1].map((s) => {
    let d = 0;
    while (d < 6 && Math.abs(copy(a + s * d) - c.f(a + s * d)) < 0.1) d += 0.02;
    return d;
  });
  const reach = Math.min(...good);
  return (
    <Frame
      title="Add terms, and see how far the copy holds"
      controls={
        <>
          <Pick wide label="Curve" value={which} onChange={setWhich} options={(Object.keys(CURVES) as (keyof typeof CURVES)[]).map((k) => [k, CURVES[k].name] as const)} />
          <Slider label="Highest power" value={n} min={0} max={15} onChange={setN} />
        </>
      }
      says={
        <>
          {n === 0 ? "A flat line at the right height" : n === 1 ? "A straight line with the right height and slope" : `A copy that matches ${n} derivatives`} stays within 0.1 of the curve up to <B>{reach >= 6 ? "6 or more" : fix(reach, 1)}</B> away from the point.{" "}
          {which === "bell" && a === 0 && n > 6 ? "More terms do not get past 1 here, however many you add." : ""}
        </>
      }
    >
      <Plot x={[-6, 6]} y={c.y} label={`${c.name} and its copy`}>
        <Line points={spread(-6, 6, 240).map((x) => [x, c.f(x)] as const)} tone="fg-muted" width={5} opacity={0.35} />
        <Line points={spread(-6, 6, 400).map((x) => [x, Math.max(-60, Math.min(60, copy(x)))] as const)} tone="f1" width={2.5} />
        <Handle at={[a, c.f(a)]} lock="y" onMove={(x) => setA(Math.max(-3, Math.min(which === "exp" ? 2.2 : 3, x)))} label="Point the copy is made at" />
      </Plot>
      <Key items={[{ name: "the curve", tone: "fg-muted", mark: "line" }, { name: "the copy", tone: "f1", mark: "line" }]} />
    </Frame>
  );
}
