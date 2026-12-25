"use client";

import { useMemo, useState } from "react";
import { gauss, normalPdf, range, seeded, spread, sum } from "@/lib/bench/maths";
import { Area, B, Bars, fix, Frame, ink, Key, Line, pct, Pick, Plot, Slider, useWidth, Word, type Pt, type Tone } from "./kit";

/* ---------------------------------------------------------------- */

export function ThousandPeople() {
  const [ill, setIll] = useState(1);
  const [catches, setCatches] = useState(90);
  const [alarms, setAlarms] = useState(9);
  const [ref, w] = useWidth();
  const sick = Math.round(10 * ill);
  const caught = Math.round((sick * catches) / 100);
  const scared = Math.round(((1000 - sick) * alarms) / 100);
  const flagged = caught + scared;
  const cols = w < 420 ? 40 : 50;
  const cell = w / cols;
  const kind = (i: number) => (i < caught ? "caught" : i < sick ? "missed" : i < sick + scared ? "scared" : "fine");
  return (
    <Frame
      title="A thousand people take a test"
      controls={
        <>
          <Slider label="How many have the illness" value={ill} min={0.1} max={30} step={0.1} onChange={setIll} show={(v) => `${v.toFixed(1)}%`} />
          <Slider label="Ill people the test catches" value={catches} min={0} max={100} onChange={setCatches} show={(v) => `${v}%`} />
          <Slider wide label="Healthy people it flags by mistake" value={alarms} min={0} max={30} onChange={setAlarms} show={(v) => `${v}%`} />
        </>
      }
      says={
        flagged ? (
          <>
            The test flags {flagged} people, and {caught} of them {caught === 1 ? "is" : "are"} ill. So a flagged person is ill with a chance of <B>{pct(caught / flagged)}</B>. Before the test it was {ill.toFixed(1)}%.
          </>
        ) : (
          "The test flags nobody, so it tells you nothing."
        )
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${(1000 / cols) * cell}`} role="img" aria-label={`${caught} ill and flagged, ${sick - caught} ill and missed, ${scared} healthy but flagged, ${1000 - sick - scared} healthy and clear`}>
          {range(1000).map((i) => {
            const k = kind(i);
            const [x, y, r] = [((i % cols) + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell, cell * 0.36];
            return k === "missed" || k === "scared" ? (
              <circle key={i} cx={x} cy={y} r={r * 0.85} fill="none" stroke={ink(k === "missed" ? "f2" : "f1")} strokeWidth={r * 0.45} />
            ) : (
              <circle key={i} cx={x} cy={y} r={r} fill={k === "caught" ? ink("f2") : "var(--line-strong)"} />
            );
          })}
        </svg>
      </div>
      <Key items={[{ name: `ill, flagged (${caught})`, tone: "f2" }, { name: `ill, missed (${sick - caught})`, tone: "f2", mark: "ring" }, { name: `healthy, flagged (${scared})`, tone: "f1", mark: "ring" }, { name: `healthy, clear (${1000 - sick - scared})`, tone: "line-strong" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const SHAPES = { flips: "Coin flips", arrivals: "Arrivals", bell: "Bell", waiting: "Waiting" } as const;
type ShapeId = keyof typeof SHAPES;

export function FourShapes() {
  const [which, setWhich] = useState<ShapeId>("flips");
  const [n, setN] = useState(10);
  const [p, setP] = useState(0.5);
  const [rate, setRate] = useState(4);
  const [middle, setMiddle] = useState(20);
  const [wide, setWide] = useState(5);
  const [wait, setWait] = useState(8);
  const logFact = (k: number) => sum(range(k).map((i) => Math.log(i + 1)));
  const whole = which === "flips" || which === "arrivals";
  const chance = (x: number) =>
    which === "flips"
      ? x > n ? 0 : p === 0 || p === 1 ? Number(x === n * p) : Math.exp(logFact(n) - logFact(x) - logFact(n - x) + x * Math.log(p) + (n - x) * Math.log(1 - p))
      : which === "arrivals"
        ? Math.exp(x * Math.log(rate) - rate - logFact(x))
        : which === "bell"
          ? normalPdf(x, middle, wide)
          : x < 0 ? 0 : Math.exp(-x / wait) / wait;
  const average = { flips: n * p, arrivals: rate, bell: middle, waiting: wait }[which];
  const sd = { flips: Math.sqrt(n * p * (1 - p)), arrivals: Math.sqrt(rate), bell: wide, waiting: wait }[which];
  const xs = whole ? range(41) : spread(0, 40, 321);
  const ys = xs.map(chance);
  const top = Math.max(...ys) * 1.12 || 1;
  const near = (x: number) => Math.abs(x - average) <= sd + 1e-9;
  const inside = whole ? sum(ys.filter((_, i) => near(xs[i]))) : which === "bell" ? 0.6827 : 1 - Math.exp(-2);
  return (
    <Frame
      title="Four shapes that cover most of what you will meet"
      controls={
        <>
          <Pick wide label="Shape" value={which} onChange={setWhich} options={(Object.keys(SHAPES) as ShapeId[]).map((k) => [k, SHAPES[k]] as const)} />
          {which === "flips" && <Slider label="Number of flips" value={n} min={1} max={40} onChange={setN} />}
          {which === "flips" && <Slider label="Chance of heads" value={p} min={0} max={1} step={0.05} onChange={setP} show={(v) => pct(v)} />}
          {which === "arrivals" && <Slider label="Arrivals per hour, on average" value={rate} min={0.5} max={25} step={0.5} onChange={setRate} />}
          {which === "bell" && <Slider label="Middle" value={middle} min={5} max={35} onChange={setMiddle} />}
          {which === "bell" && <Slider label="Spread" value={wide} min={1} max={10} step={0.5} onChange={setWide} />}
          {which === "waiting" && <Slider label="Minutes between buses, on average" value={wait} min={1} max={20} onChange={setWait} />}
        </>
      }
      says={
        <>
          {which === "flips" ? `How many heads in ${n} flips? ` : which === "arrivals" ? "How many customers in the next hour? " : which === "bell" ? "A value pushed about by many small causes. " : "How long until the next bus, if buses keep no timetable? "}
          Average <B>{fix(average, 1)}</B>, standard deviation {fix(sd, 1)}. {pct(inside)} of the chance lies within one standard deviation of the average.
        </>
      }
    >
      <Plot x={[-0.6, 40.6]} y={[0, top]} yTicks={false} xTicks={[0, 5, 10, 15, 20, 25, 30, 35, 40]} label={SHAPES[which]} aspect={0.5}>
        {whole ? (
          <Bars values={ys} tones={xs.map((x): Tone => (near(x) ? "f1" : "line-strong"))} titles={xs.map((x) => `${x}: ${pct(chance(x), 1)}`)} width={0.8} />
        ) : (
          <>
            <Area points={xs.map((x, i) => [x, ys[i]] as const).filter(([x]) => near(x))} tone="f1" opacity={0.4} />
            <Line points={xs.map((x, i) => [x, ys[i]] as const)} tone="f1" />
          </>
        )}
        <Line points={[[average, 0], [average, top]]} tone="f2" dash width={2} />
        <Word at={[average, top]} dx={8} dy={14}>average</Word>
      </Plot>
      <Key items={[{ name: "within one standard deviation", tone: "f1", mark: "box" }, { name: "average", tone: "f2", mark: "dash" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const SOURCES = {
  flat: { name: "Flat", draw: (r: () => number) => r(), x: [0, 1], m: 0.5, s: Math.sqrt(1 / 12) },
  humps: { name: "Two humps", draw: (r: () => number) => (r() < 0.7 ? 0.2 : 0.8) + 0.05 * gauss(r), x: [0, 1], m: 0.38, s: Math.sqrt(0.36 * 0.21 + 0.0025) },
  tail: { name: "Long tail", draw: (r: () => number) => -0.25 * Math.log(1 - r()), x: [0, 1.5], m: 0.25, s: 0.25 },
} as const;
const AVERAGES = 6000;

export function AveragesPileUp() {
  const [which, setWhich] = useState<keyof typeof SOURCES>("tail");
  const [n, setN] = useState(1);
  const s = SOURCES[which];
  const bins = 60;
  const heights = useMemo(() => {
    const r = seeded(5);
    const out = Array<number>(bins).fill(0);
    const w = s.x[1] / bins;
    for (let i = 0; i < AVERAGES; i++) {
      let t = 0;
      for (let k = 0; k < n; k++) t += s.draw(r);
      const b = Math.floor(t / n / w);
      if (b >= 0 && b < bins) out[b] += 1 / (AVERAGES * w);
    }
    return out;
  }, [n, s]);
  const w = s.x[1] / bins;
  const sd = s.s / Math.sqrt(n);
  const top = Math.max(...heights, normalPdf(0, 0, sd)) * 1.08;
  return (
    <Frame
      title="Average a few draws, thousands of times over"
      controls={
        <>
          <Pick wide label="Where each number comes from" value={which} onChange={setWhich} options={(Object.keys(SOURCES) as (keyof typeof SOURCES)[]).map((k) => [k, SOURCES[k].name] as const)} />
          <Slider wide label="Numbers in each average" value={n} min={1} max={50} onChange={setN} />
        </>
      }
      says={
        <>
          {n === 1 ? "One number at a time, so this is the source itself. " : `Each bar counts averages of ${n} numbers. `}
          The averages have a standard deviation of <B>{fix(sd, 3)}</B>, which is {fix(s.s, 3)} ÷ √{n}. {n >= 30 ? "The source no longer shows." : ""}
        </>
      }
    >
      <Plot x={s.x} y={[0, top]} yTicks={false} label="How often each average came up" xLabel="average" aspect={0.5}>
        <Bars values={heights} at={range(bins).map((i) => (i + 0.5) * w)} width={w * 0.86} tone="f1" />
        <Line points={spread(s.x[0], s.x[1], 300).map((x) => [x, normalPdf(x, s.m, sd)] as const)} tone="f2" />
      </Plot>
      <Key items={[{ name: `${AVERAGES.toLocaleString("en-GB")} averages`, tone: "f1", mark: "box" }, { name: "the bell curve that theory promises", tone: "f2", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const SKY = ["Sun", "Cloud", "Rain"] as const;
const TONES: Tone[] = ["f2", "f3", "f1"];
const MIX = [[0.6, 0.3, 0.1], [0.3, 0.4, 0.3], [0.2, 0.4, 0.4]];

export function WeatherHops() {
  const [start, setStart] = useState<(typeof SKY)[number]>("Sun");
  const [same, setSame] = useState(0.4);
  const P = MIX.map((row, i) => row.map((v, j) => (1 - same) * v + (i === j ? same : 0)));
  const next = (p: number[]) => range(3).map((j) => sum(p.map((v, i) => v * P[i][j])));
  const days = 20;
  const path = [SKY.map((x) => Number(x === start))];
  for (let d = 0; d < days; d++) path.push(next(path[d]));
  let rest = [1, 0, 0];
  for (let i = 0; i < 4000; i++) rest = next(rest);
  const settled = path.findIndex((p) => p.every((v, i) => Math.abs(v - rest[i]) < 0.02));
  return (
    <Frame
      title="What will the sky be, days from now?"
      controls={
        <>
          <Pick wide label="Today" value={start} onChange={setStart} options={SKY.map((s) => [s, s] as const)} />
          <Slider wide label="Chance that the weather simply stays" value={same} min={0} max={0.95} step={0.05} onChange={setSame} show={(v) => pct(v)} />
        </>
      }
      says={
        <>
          In the long run: sun {pct(rest[0])}, cloud {pct(rest[1])}, rain {pct(rest[2])}. {settled < 0 ? "It takes more than 20 days to get there." : <>Today’s weather is forgotten after about <B>{settled} days</B>.</>}
        </>
      }
    >
      <Plot x={[0, days + 2.6]} y={[0, 1]} yShow={(v) => pct(v)} xLabel="days from now" xTicks={[0, 5, 10, 15, 20]} label="The chance of each kind of weather, day by day" aspect={0.55}>
        {SKY.map((s, i) => (
          <g key={s}>
            <Line points={[[0, rest[i]], [days, rest[i]]]} tone={TONES[i]} dash width={1.25} opacity={0.7} />
            <Line points={path.map((p, d) => [d, p[i]] as Pt)} tone={TONES[i]} width={2.5} />
          </g>
        ))}
        {SKY.map((s, i) => <Word key={s} at={[days, path[days][i]]} dx={8} dy={i === 0 ? -2 : i === 2 ? 12 : 4} strong>{s}</Word>)}
      </Plot>
      <Key items={[...SKY.map((s, i) => ({ name: s, tone: TONES[i], mark: "line" as const })), { name: "the long run", tone: "fg-subtle", mark: "dash" as const }]} />
    </Frame>
  );
}

