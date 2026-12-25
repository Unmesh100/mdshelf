"use client";

import { useMemo, useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { gauss, mean, normalCdf, normalPdf, normalQuantile, range, seeded, spread, sum } from "@/lib/bench/maths";
import { Area, B, Dot, fix, Frame, Key, Line, pct, Pick, Plot, Row, Slider, Word } from "./kit";

/* ---------------------------------------------------------------- */

const LEVELS = [["80", "80%"], ["95", "95%"], ["99", "99%"]] as const;

export function ForeverInside() {
  const [n, setN] = useState(25);
  const [level, setLevel] = useState<"80" | "95" | "99">("95");
  const [draws, setDraws] = useState(1);
  const half = (normalQuantile(0.5 + Number(level) / 200) * 10) / Math.sqrt(n);
  const { shown, hits, total } = useMemo(() => {
    const r = seeded(97);
    let hits = 0;
    let shown: number[] = [];
    // An average of n draws can be drawn in one go: it is a bell √n times as narrow.
    for (let d = 0; d < draws; d++) {
      shown = range(40).map(() => 50 + (10 * gauss(r)) / Math.sqrt(n));
      hits += shown.filter((m) => Math.abs(m - 50) <= half).length;
    }
    return { shown, hits, total: 40 * draws };
  }, [n, draws, half]);
  const out = shown.filter((m) => Math.abs(m - 50) > half).length;
  return (
    <Frame
      title="Forty surveys of the same town"
      controls={
        <>
          <Slider label="People in each survey" value={n} min={4} max={200} onChange={setN} />
          <Pick label="Confidence" value={level} onChange={setLevel} options={LEVELS} />
          <Row>
            <Btn size="sm" tone="ink" onClick={() => setDraws((d) => d + 1)}>Forty more</Btn>
            <Btn size="sm" onClick={() => setDraws((d) => d + 100)}>Four thousand more</Btn>
          </Row>
        </>
      }
      says={
        <>
          {out === 0 ? "All of these ranges hold" : `${out} of these ranges ${out === 1 ? "misses" : "miss"}`} the true average of 50. Over all {total.toLocaleString("en-GB")} surveys, <B>{pct(hits / total, 1)}</B> caught it. Each range is {fix(2 * half, 1)} wide.
        </>
      }
    >
      <Plot x={[35, 65]} y={[40.5, -0.5]} yTicks={false} xLabel="average age found" label="Forty ranges and the true average" aspect={0.78}>
        <Line points={[[50, -0.5], [50, 40.5]]} tone="fg" width={1.5} />
        {shown.map((m, i) => {
          const miss = Math.abs(m - 50) > half;
          return (
            <g key={i}>
              <Line points={[[m - half, i], [m + half, i]]} tone={miss ? "f2" : "f1"} width={miss ? 4 : 2} />
              <Dot at={[m, i]} tone={miss ? "f2" : "f1"} r={miss ? 4.5 : 3} />
            </g>
          );
        })}
      </Plot>
      <Key items={[{ name: "range that holds the truth", tone: "f1", mark: "line" }, { name: "range that misses it", tone: "f2", mark: "line" }, { name: "the truth, 50", tone: "fg", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

export function TwoMistakes() {
  const [effect, setEffect] = useState(0.4);
  const [n, setN] = useState(50);
  const [alpha, setAlpha] = useState(5);
  const shift = effect * Math.sqrt(n / 2);
  const line = normalQuantile(1 - alpha / 100);
  const power = 1 - normalCdf(line - shift);
  const xs = spread(-4, 9, 400);
  const need = effect ? Math.ceil(2 * ((line + normalQuantile(0.8)) / effect) ** 2) : Infinity;
  return (
    <Frame
      title="Move the line, or gather more people"
      controls={
        <>
          <Slider label="False alarms you accept" value={alpha} min={0.5} max={30} step={0.5} onChange={setAlpha} show={(v) => `${v}%`} />
          <Slider label="People in each group" value={n} min={5} max={400} step={5} onChange={setN} />
          <Slider wide label="Size of the real difference, in standard deviations" value={effect} min={0} max={1} step={0.05} onChange={setEffect} show={(v) => v.toFixed(2)} />
        </>
      }
      says={
        effect === 0 ? (
          <>There is no difference to find, so every “yes” is a false alarm. You get one <B>{alpha}%</B> of the time.</>
        ) : (
          <>
            You would find this difference <B>{pct(power)}</B> of the time and miss it {pct(1 - power)}. For an 80% chance you need {need.toLocaleString("en-GB")} people in each group.
          </>
        )
      }
    >
      <Plot x={[-4, 9]} y={[0, 0.46]} yTicks={false} xTicks={false} grid={false} label="Two bell curves and a line between them" aspect={0.48}>
        <Area points={xs.filter((x) => x >= line).map((x) => [x, normalPdf(x)] as const)} tone="f2" opacity={0.55} />
        <Area points={xs.filter((x) => x <= line).map((x) => [x, normalPdf(x, shift)] as const)} tone="f1" opacity={0.35} />
        <Line points={xs.map((x) => [x, normalPdf(x)] as const)} tone="f2" />
        <Line points={xs.map((x) => [x, normalPdf(x, shift)] as const)} tone="f1" />
        <Line points={[[line, 0], [line, 0.44]]} tone="fg" width={2} />
        <Word at={[line, 0.44]} dx={8} dy={12} strong>say yes</Word>
        <Word at={[line, 0.44]} dx={-8} dy={12} anchor="end" strong>say no</Word>
      </Plot>
      <Key items={[{ name: "results if nothing is going on", tone: "f2", mark: "line" }, { name: "results if the difference is real", tone: "f1", mark: "line" }, { name: "false alarms", tone: "f2", mark: "box" }, { name: "misses", tone: "f1", mark: "box" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const LOOKS = [1, 2, 3, 5, 10, 20, 50, 100];

export function PeekingCost() {
  const [k, setK] = useState(0);
  const looks = LOOKS[k];
  // 2,000 experiments in which nothing is going on, each watched at 100 moments.
  const runs = useMemo(() => {
    const r = seeded(2024);
    return range(2000).map(() => {
      let t = 0;
      return range(100).map((i) => (t += gauss(r)) / Math.sqrt(i + 1));
    });
  }, []);
  const times = range(looks).map((i) => Math.round((100 * (i + 1)) / looks) - 1);
  const stop = (z: number[]) => times.find((t) => Math.abs(z[t]) > 1.96);
  const fooled = runs.filter((z) => stop(z) !== undefined).length / runs.length;
  return (
    <Frame
      title="Two identical buttons, tested again and again"
      controls={<Slider wide label="Times you check for a winner" value={k} min={0} max={LOOKS.length - 1} onChange={setK} show={() => (looks === 1 ? "once, at the end" : String(looks))} />}
      says={
        <>
          The buttons are the same, yet <B>{pct(fooled, 1)}</B> of the experiments would have declared a winner. {looks === 1 ? "That is the 5% you signed up for." : "You signed up for 5%."}
        </>
      }
    >
      <Plot x={[1, 100]} y={[-4, 4]} yLabel="how surprising" xLabel="share of the visitors so far" xTicks={[25, 50, 75, 100]} xShow={(v) => `${v}%`} label="Thirty of the experiments over time" aspect={0.56}>
        {looks <= 20 && times.map((t) => <Line key={t} points={[[t + 1, -4], [t + 1, 4]]} tone="line-strong" width={1} />)}
        {runs.slice(0, 30).map((z, i) => {
          const s = stop(z);
          return (
            <g key={i}>
              <Line points={(s === undefined ? z : z.slice(0, s + 1)).map((v, t) => [t + 1, v] as const)} tone={s === undefined ? "fg-subtle" : "f2"} width={s === undefined ? 1 : 2} opacity={s === undefined ? 0.45 : 1} />
              {s !== undefined && <Dot at={[s + 1, z[s]]} tone="f2" r={5} />}
            </g>
          );
        })}
        <Line points={[[1, 1.96], [100, 1.96]]} tone="fg" dash width={1.75} />
        <Line points={[[1, -1.96], [100, -1.96]]} tone="fg" dash width={1.75} />
      </Plot>
      <Key items={[{ name: "stopped, with a false winner", tone: "f2", mark: "line" }, { name: "no winner, as it should be", tone: "fg-subtle", mark: "line" }, { name: "the line for “significant”", tone: "fg", mark: "dash" }]} />
      <p className="mt-2 text-[0.9375rem] text-fg-muted">Simulated: 30 of 2,000 experiments are drawn, and the share counts all of them.</p>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const SEEN = [3.1, 4.0, 4.4, 5.2, 5.6, 5.9, 6.3, 7.4, 8.2];

export function LikelyStory() {
  const [m, setM] = useState(3.5);
  const [s, setS] = useState(1);
  const [bm, bs] = [mean(SEEN), Math.sqrt(mean(SEEN.map((x) => (x - mean(SEEN)) ** 2)))];
  const score = (a: number, b: number) => sum(SEEN.map((x) => Math.log(normalPdf(x, a, b))));
  const [mine, best] = [score(m, s), score(bm, bs)];
  const times = Math.exp(best - mine);
  return (
    <Frame
      title="Which bell curve would have made these points?"
      controls={
        <>
          <Slider label="Middle" value={m} min={1} max={10} step={0.05} onChange={setM} show={(v) => fix(v)} />
          <Slider label="Spread" value={s} min={0.3} max={4} step={0.05} onChange={setS} show={(v) => fix(v)} />
          <Row>
            <Btn size="sm" onClick={() => { setM(Number(bm.toFixed(2))); setS(Number(bs.toFixed(2))); }}>Show the most likely</Btn>
          </Row>
        </>
      }
      says={
        <>
          Log-likelihood <B>{fix(mine)}</B>. {times < 1.005 ? `Nothing beats this: the middle is the average, ${fix(bm)}, and the spread is that of the points.` : `The best curve reaches ${fix(best)}, which makes the points ${times > 1e6 ? "over a million" : times >= 10 ? Math.round(times).toLocaleString("en-GB") : fix(times, 1)} times as likely as yours does.`}
        </>
      }
    >
      <Plot x={[0, 11]} y={[0, Math.max(0.5, normalPdf(0, 0, s) * 1.1)]} yTicks={false} label="Nine points under a bell curve" aspect={0.5}>
        <Area points={spread(0, 11, 300).map((x) => [x, normalPdf(x, m, s)] as const)} tone="f1" opacity={0.12} />
        <Line points={spread(0, 11, 300).map((x) => [x, normalPdf(x, m, s)] as const)} tone="f1" />
        {SEEN.map((x) => <Line key={x} points={[[x, 0], [x, normalPdf(x, m, s)]]} tone="f2" width={2.5} />)}
        {SEEN.map((x) => <Dot key={x} at={[x, 0]} tone="fg" r={5} title={`${x}`} />)}
      </Plot>
      <Key items={[{ name: "the points you saw", tone: "fg" }, { name: "your curve", tone: "f1", mark: "line" }, { name: "how likely it makes each point", tone: "f2", mark: "line" }]} />
    </Frame>
  );
}
