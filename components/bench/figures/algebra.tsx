"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { big, gauss, mean, range, seeded, spread, sum, svd } from "@/lib/bench/maths";
import { Arrow, B, Bars, Dot, fix, Frame, Handle, ink, Key, Line, pct, Pick, Plot, Row, Slider, useScale, Word, type Pt } from "./kit";

/* ---------------------------------------------------------------- */

export function DotProduct() {
  const [a, setA] = useState<Pt>([2, 3]);
  const [b, setB] = useState<Pt>([4, 1]);
  const dot = a[0] * b[0] + a[1] * b[1];
  const [la, lb] = [Math.hypot(...a), Math.hypot(...b)];
  const cos = la && lb ? dot / (la * lb) : 0;
  const shadow: Pt = lb ? [(b[0] * dot) / (lb * lb), (b[1] * dot) / (lb * lb)] : [0, 0];
  return (
    <Frame
      title="Drag the tips of the arrows"
      says={
        !la || !lb ? (
          "One arrow has no length, so there is no angle to speak of and the dot product is 0."
        ) : (
          <>
            <B>
              {fix(a[0], 1)} × {fix(b[0], 1)} + {fix(a[1], 1)} × {fix(b[1], 1)} = {fix(dot, 2)}
            </B>
            . The angle is {fix((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI, 0)}°, and the cosine is {fix(cos)}.{" "}
            {Math.abs(cos) < 0.02 ? "At a right angle, neither says anything about the other." : cos > 0 ? "They lean the same way." : "They pull against each other."}
          </>
        )
      }
    >
      <Plot x={[-5, 5]} y={[-4, 4]} equal origin label="Two arrows from the same point">
        <Line points={[a, shadow]} tone="fg-subtle" dash width={1.5} />
        <Line points={[[0, 0], shadow]} tone="f1" width={9} opacity={0.3} />
        <Arrow to={b} tone="f2" />
        <Arrow to={a} tone="f1" />
        <Handle at={a} onMove={(x, y) => setA([x, y])} label="Tip of a" />
        <Handle at={b} onMove={(x, y) => setB([x, y])} label="Tip of b" tone="f2" />
        <Word at={a} dx={14} dy={-10} strong>a</Word>
        <Word at={b} dx={14} dy={-10} strong>b</Word>
      </Plot>
      <Key items={[{ name: "a", tone: "f1", mark: "line" }, { name: "b", tone: "f2", mark: "line" }, { name: "the shadow a casts on b", tone: "fg-subtle", mark: "dash" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const MOVES = {
  stay: ["Stay", [1, 0], [0, 1]],
  turn: ["Turn", [0.8, 0.6], [-0.6, 0.8]],
  stretch: ["Stretch", [2, 0], [0, 0.5]],
  slant: ["Slant", [1, 0], [1, 1]],
  flip: ["Flip", [-1, 0], [0, 1]],
  flatten: ["Flatten", [1.2, 0.6], [0.6, 0.3]],
} as const;
// The outline of a flag, which shows at once whether it has been turned over.
const FLAG: Pt[] = [[0, 0], [0, 1], [0.7, 0.8], [0.12, 0.6], [0.12, 0]];

export function MatrixGrid() {
  const [i, setI] = useState<Pt>([1, 0]);
  const [j, setJ] = useState<Pt>([0, 1]);
  const go = ([x, y]: Pt): Pt => [x * i[0] + y * j[0], x * i[1] + y * j[1]];
  const det = i[0] * j[1] - i[1] * j[0];
  const preset = (Object.keys(MOVES) as (keyof typeof MOVES)[]).find((k) => MOVES[k][1].every((v, n) => v === i[n]) && MOVES[k][2].every((v, n) => v === j[n]));
  return (
    <Frame
      title="Drag the two arrows, and the whole grid follows"
      controls={<Pick wide label="Or start from" value={preset ?? ("" as "stay")} options={(Object.keys(MOVES) as (keyof typeof MOVES)[]).map((k) => [k, MOVES[k][0]] as const)} onChange={(k) => { setI(MOVES[k][1]); setJ(MOVES[k][2]); }} />}
      says={
        <>
          The matrix is{" "}
          <B>
            [[{fix(i[0], 1)}, {fix(j[0], 1)}], [{fix(i[1], 1)}, {fix(j[1], 1)}]]
          </B>
          : where the two arrows land, side by side. Its determinant is {fix(det)}, so areas{" "}
          {Math.abs(det) < 0.005 ? "are squashed to nothing, and no matrix can undo that." : `become ${fix(Math.abs(det))} times as big${det < 0 ? ", and the picture is turned over." : "."}`}
        </>
      }
    >
      <Plot x={[-3.5, 3.5]} y={[-2.6, 2.6]} equal origin grid={false} label="A grid moved by a matrix">
        {range(17).map((k) => (
          <Line key={`v${k}`} points={[go([k - 8, -9]), go([k - 8, 9])]} tone="f1" width={1} opacity={0.35} />
        ))}
        {range(17).map((k) => (
          <Line key={`h${k}`} points={[go([-9, k - 8]), go([9, k - 8])]} tone="f1" width={1} opacity={0.35} />
        ))}
        <Shape points={([[0, 0], [1, 0], [1, 1], [0, 1]] as Pt[]).map(go)} fill="f3" opacity={0.2} />
        <Shape points={FLAG.map(go)} fill="fg" opacity={0.75} />
        <Arrow to={i} tone="f2" />
        <Arrow to={j} tone="f1" />
        <Handle at={i} onMove={(x, y) => setI([x, y])} label="Where the first arrow lands" tone="f2" />
        <Handle at={j} onMove={(x, y) => setJ([x, y])} label="Where the second arrow lands" tone="f1" />
      </Plot>
      <Key items={[{ name: "first arrow (first column)", tone: "f2", mark: "line" }, { name: "second arrow (second column)", tone: "f1", mark: "line" }, { name: "a square that had area 1", tone: "f3", mark: "box" }]} />
    </Frame>
  );
}

function Shape({ points, fill, opacity }: { points: Pt[]; fill: "f3" | "fg"; opacity: number }) {
  const { X, Y, clip } = useScale();
  return <polygon clipPath={clip} points={points.map(([a, b]) => `${X(a)},${Y(b)}`).join(" ")} fill={ink(fill)} opacity={opacity} />;
}

/* ---------------------------------------------------------------- */

const EIGEN = {
  two: { name: "Two directions", m: [[2, 1], [1, 2]] },
  slant: { name: "Only one", m: [[1, 1], [0, 1]] },
  none: { name: "None", m: [[0.7, -0.9], [0.9, 0.7]] },
} as const;

export function EigenArrows() {
  const [which, setWhich] = useState<keyof typeof EIGEN>("two");
  const [angle, setAngle] = useState(100);
  const m = EIGEN[which].m;
  const v: Pt = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const w: Pt = [m[0][0] * v[0] + m[0][1] * v[1], m[1][0] * v[0] + m[1][1] * v[1]];
  const turn = (Math.atan2(v[0] * w[1] - v[1] * w[0], v[0] * w[0] + v[1] * w[1]) * 180) / Math.PI;
  const still = Math.abs(turn) < 0.6;
  const times = Math.hypot(...w);
  return (
    <Frame
      title="Turn the arrow until the matrix no longer turns it"
      controls={
        <>
          <Pick wide label="Matrix" value={which} onChange={setWhich} options={(Object.keys(EIGEN) as (keyof typeof EIGEN)[]).map((k) => [k, EIGEN[k].name] as const)} />
          <Slider label="Direction of the arrow" value={angle} min={0} max={360} onChange={setAngle} show={(x) => `${Math.round(x)}°`} />
          <Row>
            <Btn size="sm" onClick={() => setAngle(((Math.atan2(w[1], w[0]) * 180) / Math.PI + 360) % 360)}>
              Follow the result
            </Btn>
          </Row>
        </>
      }
      says={
        still ? (
          <>
            <B>Still on its own line.</B> The matrix only makes this arrow {fix(times)} times as long: that is an eigenvector, and {fix(times)} is its eigenvalue.
          </>
        ) : (
          <>
            The matrix turns this arrow by {fix(Math.abs(turn), 0)}° and makes it {fix(times)} times as long. {which === "none" ? "This one turns everything, so no arrow keeps its line." : "Press “Follow the result” a few times and watch where it settles."}
          </>
        )
      }
    >
      <Plot x={[-3.6, 3.6]} y={[-3.1, 3.1]} equal origin label="An arrow before and after a matrix">
        <Line points={spread(0, 2 * Math.PI, 90).map((t) => [Math.cos(t), Math.sin(t)] as const)} tone="fg-subtle" width={1} />
        <Line points={spread(0, 2 * Math.PI, 90).map((t) => [m[0][0] * Math.cos(t) + m[0][1] * Math.sin(t), m[1][0] * Math.cos(t) + m[1][1] * Math.sin(t)] as const)} tone="f2" width={1.25} opacity={0.6} />
        {still && <Line points={[[-5 * v[0], -5 * v[1]], [5 * v[0], 5 * v[1]]]} tone="f3" width={2} dash />}
        <Arrow to={w} tone="f2" width={3} />
        <Arrow to={v} tone="f1" width={4.5} />
        <Word at={w} dx={10} dy={-8} strong>after</Word>
        <Word at={v} dx={-10} dy={18} anchor="end" strong>before</Word>
      </Plot>
      <Key items={[{ name: "the arrow, one long", tone: "f1", mark: "line" }, { name: "what the matrix makes of it", tone: "f2", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const START: Pt[] = [[1, 2.1], [2, 2.4], [3, 3.9], [4, 3.6], [5, 5.6], [6, 5.2], [7, 7]];

function fit(points: Pt[]) {
  const mx = mean(points.map((p) => p[0]));
  const my = mean(points.map((p) => p[1]));
  const sxx = sum(points.map((p) => (p[0] - mx) ** 2));
  const slope = sxx ? sum(points.map((p) => (p[0] - mx) * (p[1] - my))) / sxx : 0;
  return { slope, start: my - slope * mx };
}

export function ClosestLine() {
  const [points, setPoints] = useState(START);
  const [ends, setEnds] = useState<[number, number]>([4, 5]);
  const mine = { slope: (ends[1] - ends[0]) / 8, start: ends[0] };
  const best = fit(points);
  const cost = (l: { slope: number; start: number }) => sum(points.map((p) => (p[1] - l.start - l.slope * p[0]) ** 2));
  const [c, b] = [cost(mine), cost(best)];
  return (
    <Frame
      title="Make the squares as small as you can"
      controls={
        <Row>
          <Btn size="sm" onClick={() => setEnds([best.start, best.start + 8 * best.slope])}>Show the best line</Btn>
          <Btn size="sm" tone="quiet" onClick={() => { setPoints(START); setEnds([4, 5]); }}>Start again</Btn>
        </Row>
      }
      says={
        <>
          The squares of your line add up to <B>{fix(c)}</B>. {c - b < 0.005 ? "No straight line does better." : `The best line gets ${fix(b)}.`} Now drag one point far away and ask for the best line again.
        </>
      }
    >
      <Plot x={[0, 8]} y={[0, 8]} equal label="Points, a line, and the square of each miss">
        <Misses points={points} line={mine} />
        <Line points={[[0, mine.start], [8, mine.start + 8 * mine.slope]]} tone="f1" width={3} />
        {points.map((p, i) => (
          <Handle key={i} at={p} onMove={(x, y) => setPoints((q) => q.map((o, k) => (k === i ? [x, y] : o)))} label={`Point ${i + 1}`} tone="fg" r={5.5} />
        ))}
        <Handle at={[0, ends[0]]} lock="x" onMove={(_, y) => setEnds((e) => [y, e[1]])} label="Left end of the line" />
        <Handle at={[8, ends[1]]} lock="x" onMove={(_, y) => setEnds((e) => [e[0], y])} label="Right end of the line" />
      </Plot>
      <Key items={[{ name: "points, which you can move", tone: "fg" }, { name: "your line, held at both ends", tone: "f1", mark: "line" }, { name: "each miss, squared", tone: "f2", mark: "box" }]} />
    </Frame>
  );
}

function Misses({ points, line }: { points: Pt[]; line: { slope: number; start: number } }) {
  const { X, Y, clip } = useScale();
  return points.map((p, i) => {
    const y = line.start + line.slope * p[0];
    const side = Math.abs(Y(p[1]) - Y(y));
    const right = p[1] > y === line.slope >= 0 ? -side : 0;
    return <rect key={i} clipPath={clip} x={X(p[0]) + right} y={Math.min(Y(p[1]), Y(y))} width={side} height={side} fill="var(--f2)" fillOpacity={0.18} stroke="var(--f2)" strokeWidth={1.25} />;
  });
}

/* ---------------------------------------------------------------- */

const CLOUD: Pt[] = (() => {
  const r = seeded(11);
  const t = 0.55;
  const raw = range(46).map(() => [2 * gauss(r), 0.62 * gauss(r)]);
  const [mx, my] = [mean(raw.map((p) => p[0])), mean(raw.map((p) => p[1]))];
  return raw.map(([a, b]) => [(a - mx) * Math.cos(t) - (b - my) * Math.sin(t), (a - mx) * Math.sin(t) + (b - my) * Math.cos(t)] as const);
})();

export function LongestShadow() {
  const [angle, setAngle] = useState(120);
  const at = (deg: number) => {
    const u: Pt = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    const along = CLOUD.map((p) => p[0] * u[0] + p[1] * u[1]);
    return { u, along, share: sum(along.map((x) => x * x)) / sum(CLOUD.map((p) => p[0] ** 2 + p[1] ** 2)) };
  };
  const { u, along, share } = at(angle);
  const best = range(180).reduce((a, b) => (at(b).share > at(a).share ? b : a), 0);
  return (
    <Frame
      title="Turn the line and watch the shadows on it"
      controls={
        <>
          <Slider label="Direction of the line" value={angle} min={0} max={180} onChange={setAngle} show={(x) => `${x}°`} />
          <Row>
            <Btn size="sm" onClick={() => setAngle(best)}>Find the longest shadow</Btn>
          </Row>
        </>
      }
      says={
        <>
          The shadows keep <B>{pct(share)}</B> of the spread in the cloud, and {pct(1 - share)} is lost. {angle === best ? "No other line keeps more: this is the first principal component. The second is at a right angle to it." : ""}
        </>
      }
    >
      <Plot x={[-5.5, 5.5]} y={[-3.8, 3.8]} equal origin label="A cloud of points and their shadows on a line">
        <Line points={[[-9 * u[0], -9 * u[1]], [9 * u[0], 9 * u[1]]]} tone="f1" width={1.5} />
        {CLOUD.map((p, i) => <Line key={i} points={[p, [along[i] * u[0], along[i] * u[1]]]} tone="fg-subtle" width={1} opacity={0.4} />)}
        {CLOUD.map((p, i) => <Dot key={i} at={p} tone="fg-muted" r={4} />)}
        {CLOUD.map((_, i) => <Dot key={i} at={[along[i] * u[0], along[i] * u[1]]} tone="f1" r={4.5} />)}
      </Plot>
      <Key items={[{ name: "points", tone: "fg-muted" }, { name: "their shadows", tone: "f1" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const SIDE = 40;
/** A small landscape made from formulas: a sun, two hills, a lake and a fence. */
const SCENE = range(SIDE).map((r) =>
  range(SIDE).map((c) => {
    const [x, y] = [c / (SIDE - 1), r / (SIDE - 1)];
    if (Math.hypot(x - 0.72, y - 0.24) < 0.13) return 1;
    const far = 0.5 - 0.16 * Math.sin(3.4 * x + 0.5);
    const near = 0.68 + 0.1 * Math.cos(5 * x);
    if (y > near) return y > 0.8 && c % 5 < 2 ? 0.95 : 0.18;
    if (y > far) return 0.42;
    return 0.78 - 0.25 * y;
  }),
);

export function LayersPicture() {
  const [k, setK] = useState(3);
  const parts = useMemo(() => svd(SCENE), []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const kept = sum(parts.s.slice(0, k).map((s) => s * s)) / sum(parts.s.map((s) => s * s));
  const numbers = k * (2 * SIDE + 1);
  useEffect(() => {
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    const img = g.createImageData(SIDE, SIDE);
    for (let r = 0; r < SIDE; r++)
      for (let c = 0; c < SIDE; c++) {
        let v = 0;
        for (let n = 0; n < k; n++) v += parts.s[n] * parts.u[n][r] * parts.v[n][c];
        const p = 4 * (r * SIDE + c);
        img.data[p] = img.data[p + 1] = img.data[p + 2] = Math.max(0, Math.min(255, 255 * v));
        img.data[p + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }, [k, parts]);
  return (
    <Frame
      title="Add layers until you can see the picture"
      controls={<Slider wide label="Layers used" value={k} min={1} max={20} onChange={setK} show={(v) => `${v} of ${SIDE}`} />}
      says={
        <>
          {k === 1 ? "One layer is" : `${k} layers are`} <B>{big(numbers)} numbers</B> instead of {big(SIDE * SIDE)}, and {numbers < SIDE * SIDE ? "" : "no longer a saving. They "}hold {pct(kept, 2)} of the picture’s strength.
        </>
      }
    >
      <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <canvas ref={canvas} width={SIDE} height={SIDE} role="img" aria-label={`A small landscape drawn with ${k} layers`} className="aspect-square w-full rounded-lg [image-rendering:pixelated]" />
        <div>
          <Plot x={[0.4, 12.6]} y={[0, parts.s[1] * 1.15]} aspect={0.8} label="Strength of each layer" xLabel="layer" yTicks={false} xTicks={[2, 4, 6, 8, 10, 12]} grid={false}>
            <Bars values={parts.s.slice(0, 12).map((s) => Math.min(s, parts.s[1] * 1.15))} at={range(12).map((i) => i + 1)} tones={range(12).map((i) => (i < k ? "f1" : "line-strong"))} titles={parts.s.slice(0, 12).map((s, i) => `Layer ${i + 1}: ${fix(s)}`)} />
          </Plot>
          <p className="text-[0.9375rem] text-fg-muted">How strong each layer is. The first is {fix(parts.s[0], 0)}, far off this scale.</p>
        </div>
      </div>
    </Frame>
  );
}
