"use client";

import { useState } from "react";
import { Btn } from "@/components/workshop/ui";
import { range, sum } from "@/lib/bench/maths";
import { B, Bars, fix, Frame, ink, Key, Line, pct, Plot, Row, Slider, useWidth } from "./kit";

/* ---------------------------------------------------------------- */

const PEOPLE = ["Ada", "Ben", "Cleo", "Dev", "Esi", "Finn", "Gus", "Hana", "Ivo"];
const SPOT = [[0.08, 0.3], [0.1, 0.78], [0.29, 0.52], [0.45, 0.2], [0.52, 0.62], [0.68, 0.38], [0.7, 0.86], [0.92, 0.22], [0.92, 0.66]];
const FRIENDS = [[0, 1], [0, 2], [1, 2], [2, 3], [2, 4], [4, 5], [3, 5], [4, 6], [5, 7], [5, 8], [7, 8]];
const near = PEOPLE.map((_, i) => [i, ...FRIENDS.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : []))]);

export function PassItOn() {
  const [values, setValues] = useState<number[]>(PEOPLE.map((_, i) => Number(i === 0)));
  const [rounds, setRounds] = useState(0);
  const [ref, w] = useWidth();
  const H = Math.min(360, Math.max(240, w * 0.58));
  const r = w < 420 ? 21 : 27;
  const at = (i: number) => [r + 2 + SPOT[i][0] * (w - 2 * r - 4), r + 2 + SPOT[i][1] * (H - 2 * r - 4)];
  const pass = (n: number) => {
    setValues((v) => range(n).reduce((x) => near.map((ns) => sum(ns.map((k) => x[k])) / ns.length), v));
    setRounds((k) => k + n);
  };
  const tell = (i: number) => {
    setValues(PEOPLE.map((_, k) => Number(k === i)));
    setRounds(0);
  };
  const reached = values.filter((v) => v > 0).length;
  const gap = Math.max(...values) - Math.min(...values);
  return (
    <Frame
      title="Everyone averages with their friends"
      controls={
        <Row>
          <Btn size="sm" tone="ink" onClick={() => pass(1)}>One round</Btn>
          <Btn size="sm" onClick={() => pass(10)}>Ten rounds</Btn>
          <Btn size="sm" tone="quiet" onClick={() => tell(0)}>Start again</Btn>
        </Row>
      }
      says={
        rounds === 0 ? (
          <>One person knows something, and nobody else does. Press a name to start with someone else.</>
        ) : (
          <>
            After {rounds} round{rounds > 1 ? "s" : ""} the news has reached <B>{reached} of {PEOPLE.length}</B>. {gap < 0.05 ? "By now everyone holds nearly the same number, so you can no longer tell them apart." : `The largest and smallest are ${fix(gap)} apart.`}
          </>
        )
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${H}`} role="group" aria-label="Nine people and their friendships">
          {FRIENDS.map(([a, b]) => <line key={`${a}-${b}`} x1={at(a)[0]} y1={at(a)[1]} x2={at(b)[0]} y2={at(b)[1]} stroke="var(--line-strong)" strokeWidth={2} />)}
          {PEOPLE.map((name, i) => {
            const strong = values[i] > 0.55;
            return (
              <g key={name} role="button" tabIndex={0} aria-label={`${name}: ${fix(values[i])}. Start the news here`} className="cursor-pointer" onClick={() => tell(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tell(i); } }}>
                <circle cx={at(i)[0]} cy={at(i)[1]} r={r} fill="var(--bg)" stroke="var(--line-strong)" />
                <circle cx={at(i)[0]} cy={at(i)[1]} r={r} fill={ink("f1")} opacity={Math.min(1, values[i] ** 0.7)} />
                <text x={at(i)[0]} y={at(i)[1] - 2} textAnchor="middle" style={{ fill: strong ? "#fff" : "var(--fg)", fontWeight: 600 }}>{name}</text>
                <text x={at(i)[0]} y={at(i)[1] + 13} textAnchor="middle" style={{ fill: strong ? "#fff" : "var(--fg-muted)", fontSize: 12 }}>{fix(values[i])}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const PAGES = ["Home", "News", "Shop", "Help", "Blog", "Old"];
const PLACE = [[0.5, 0.12], [0.1, 0.36], [0.9, 0.36], [0.76, 0.88], [0.24, 0.88], [0.5, 0.55]];
/** Which pages each page links to. "Old" leads out, and nothing leads to it. */
const LINKS = [[1, 2], [0, 4], [0, 3], [0], [0, 1, 3], [0, 4]];

export function WanderingReader() {
  const [bored, setBored] = useState(0.15);
  const [visits, setVisits] = useState<number[]>([1, 0, 0, 0, 0, 0]);
  const [here, setHere] = useState(0);
  const [ref, w] = useWidth();
  const n = PAGES.length;
  let rank = Array<number>(n).fill(1 / n);
  for (let i = 0; i < 300; i++) rank = range(n).map((j) => bored / n + (1 - bored) * sum(LINKS.map((to, k) => (to.includes(j) ? rank[k] / to.length : 0))));
  const walk = (steps: number) => {
    let at = here;
    const seen = [...visits];
    for (let i = 0; i < steps; i++) {
      at = Math.random() < bored ? Math.floor(Math.random() * n) : LINKS[at][Math.floor(Math.random() * LINKS[at].length)];
      seen[at]++;
    }
    setHere(at);
    setVisits(seen);
  };
  const reset = () => {
    setVisits([1, 0, 0, 0, 0, 0]);
    setHere(0);
  };
  const total = sum(visits);
  const H = 250;
  const r = (i: number) => 17 + 34 * Math.sqrt(rank[i]);
  const at = (i: number) => [44 + PLACE[i][0] * (w - 88), 38 + PLACE[i][1] * (H - 76)];
  const off = Math.max(...visits.map((v, i) => Math.abs(v / total - rank[i])));
  return (
    <Frame
      title="Send a reader clicking around at random"
      controls={
        <>
          <Slider wide label="Chance of getting bored and opening any page" value={bored} min={0} max={1} step={0.05} onChange={(v) => { setBored(v); reset(); }} show={(v) => pct(v)} />
          <Row>
            <Btn size="sm" tone="ink" onClick={() => walk(1)}>One click</Btn>
            <Btn size="sm" onClick={() => walk(1000)}>A thousand clicks</Btn>
            <Btn size="sm" tone="quiet" onClick={reset}>Start again</Btn>
          </Row>
        </>
      }
      says={
        <>
          After {(total - 1).toLocaleString("en-GB")} clicks the reader is on <B>{PAGES[here]}</B>. {total > 500 ? `The shares are within ${pct(off, 1)} of what the matrix predicts.` : "Send a thousand clicks and compare the bars with the lines."}
        </>
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`Six pages and the links between them. The reader is on ${PAGES[here]}`}>
          <defs>
            <marker id="link-tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="var(--fg-subtle)" /></marker>
          </defs>
          {LINKS.flatMap((to, a) =>
            to.map((b) => {
              const [[x0, y0], [x1, y1]] = [at(a), at(b)];
              const d = Math.hypot(x1 - x0, y1 - y0);
              const [ux, uy] = [(x1 - x0) / d, (y1 - y0) / d];
              // A link that also goes back is set a little to one side, so both can be seen.
              const s = LINKS[b].includes(a) ? 5 : 0;
              return <line key={`${a}-${b}`} x1={x0 + ux * r(a) - uy * s} y1={y0 + uy * r(a) + ux * s} x2={x1 - ux * (r(b) + 3) - uy * s} y2={y1 - uy * (r(b) + 3) + ux * s} stroke="var(--fg-subtle)" strokeWidth={1.5} markerEnd="url(#link-tip)" />;
            }),
          )}
          {PAGES.map((p, i) => (
            <g key={p}>
              <circle cx={at(i)[0]} cy={at(i)[1]} r={r(i)} fill={i === here ? ink("f2") : "var(--bg)"} stroke={i === here ? ink("f2") : "var(--line-strong)"} strokeWidth={2} />
              <text x={at(i)[0]} y={at(i)[1] + 4.5} textAnchor="middle" style={{ fill: i === here ? "#fff" : "var(--fg)", fontWeight: 600 }}>{p}</text>
            </g>
          ))}
        </svg>
      </div>
      <Plot x={[-0.6, n - 0.4]} y={[0, Math.max(0.45, ...rank, ...visits.map((v) => v / total)) * 1.05]} xTicks={range(n)} xShow={(v) => PAGES[v]} yShow={(v) => pct(v)} grid={false} label="Share of visits to each page" aspect={0.3}>
        <Bars values={visits.map((v) => v / total)} width={0.6} tone="f1" titles={visits.map((v, i) => `${PAGES[i]}: ${pct(v / total, 1)} of visits, ${pct(rank[i], 1)} predicted`)} />
        {rank.map((v, i) => <Level key={i} i={i} v={v} />)}
      </Plot>
      <Key items={[{ name: "share of visits so far", tone: "f1", mark: "box" }, { name: "what the matrix predicts", tone: "fg", mark: "line" }, { name: "where the reader is", tone: "f2" }]} />
    </Frame>
  );
}

const Level = ({ i, v }: { i: number; v: number }) => <Line points={[[i - 0.38, v], [i + 0.38, v]]} tone="fg" width={3} />;
