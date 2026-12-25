"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Btn } from "@/components/workshop/ui";
import { cn } from "@/lib/utils";
import { clamp, gauss, mean, range, seeded, softmax, spread, sum } from "@/lib/bench/maths";
import { Area, B, Bars, Check, Dot, fix, Frame, ink, Key, Line, pct, Pick, Plot, Row, Slider, useWidth, Word, type Pt, type Tone } from "./kit";

/** A row of a list with a bar in it: name, bar, number. */
function BarRow({ name, share, tone = "f1", value, ghost }: { name: ReactNode; share: number; tone?: Tone; value: string; ghost?: number }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-3">
      <span className="truncate text-right font-semibold">{name}</span>
      <span className="relative h-5 rounded-[3px] bg-sunken">
        {ghost !== undefined && <span className="absolute inset-y-0 left-0 rounded-[3px]" style={{ width: `${100 * ghost}%`, background: "var(--line-strong)" }} />}
        <span className={cn("absolute left-0 rounded-[3px]", ghost !== undefined ? "inset-y-[5px]" : "inset-y-0")} style={{ width: `${100 * share}%`, background: ink(tone) }} />
      </span>
      <span className="text-right tabular-nums text-fg-muted">{value}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- */

const READ = `the baker bakes the bread before the bakery opens. the bread is baking while the baker is sleeping and the baker is dreaming of better bread. slowly the smell of baking bread fills the street and the people of the street begin waking. the baker opens the bakery and the people are waiting in the street. they were walking and talking and thinking of the bread they were smelling. the oldest baker in the street was the best baker, and the newest was the slowest. nobody was unkinder than the slowest and nobody was kinder than the oldest. the lowest price was for the oldest bread and the highest price was for the newest bread.`;
const PIECE = / ?\p{L}+| ?\p{N}| ?[^\s\p{L}\p{N}]|\s/gu;
const glue = (s: string[], a: string, b: string) => {
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === a && s[i + 1] === b) out.push(a + b), i++;
    else out.push(s[i]);
  }
  return out;
};
/** Learn merges from the text above, the way real tokenizers do from the web. */
function learnMerges(): [string, string][] {
  const count = new Map<string, number>();
  for (const w of READ.match(PIECE) ?? []) count.set(w, (count.get(w) ?? 0) + 1);
  let words = [...count].map(([w, n]) => ({ s: [...w], n }));
  const merges: [string, string][] = [];
  for (;;) {
    const pairs = new Map<string, number>();
    for (const { s, n } of words) for (let i = 0; i + 1 < s.length; i++) pairs.set(`${s[i]}\n${s[i + 1]}`, (pairs.get(`${s[i]}\n${s[i + 1]}`) ?? 0) + n);
    const best = [...pairs].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    if (!best || best[1] < 2) return merges;
    const [a, b] = best[0].split("\n") as [string, string];
    merges.push([a, b]);
    words = words.map(({ s, n }) => ({ s: glue(s, a, b), n }));
  }
}
const seen = (t: string) => t.replace(/ /g, "␣").replace(/\n/g, "↵");

export function TokenPieces() {
  const merges = useMemo(learnMerges, []);
  const [n, setN] = useState(20);
  const [text, setText] = useState("The baker was baking the newest bread, unkindest of all.");
  const tokens = (text.toLowerCase().match(PIECE) ?? []).flatMap((w) => merges.slice(0, n).reduce((s, [a, b]) => glue(s, a, b), [...w]));
  const last = merges[n - 1];
  return (
    <Frame
      title="Glue the commonest pairs together"
      controls={
        <>
          <label className="block sm:col-span-2">
            <span className="text-fg-muted">Your text</span>
            <input className="field mt-1.5 h-11 px-3.5" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} />
          </label>
          <Slider wide label="Pairs glued so far" value={n} min={0} max={merges.length} onChange={setN} />
        </>
      }
      says={
        <>
          {[...text].length} characters make <B>{tokens.length} tokens</B>. {last ? <>The last pair glued was “{seen(last[0])}” with “{seen(last[1])}”.</> : "With no pairs glued, every character is a token."}
        </>
      }
    >
      <div className="flex min-h-40 flex-wrap content-start gap-1 rounded-lg bg-bg p-4 font-mono text-[0.9375rem]" aria-label={`${tokens.length} tokens`}>
        {tokens.map((t, i) => (
          <span key={i} className={cn("rounded-[4px] border px-1.5 py-1 leading-none", t.length > 1 ? "border-transparent text-white" : "border-line-strong")} style={t.length > 1 ? { background: "#2f55e0" } : undefined}>
            {seen(t)}
          </span>
        ))}
      </div>
      <Key items={[{ name: "a glued piece", tone: "f1", mark: "box" }, { name: "a single character", tone: "line-strong", mark: "ring" }]} />
      <p className="mt-2 text-[0.9375rem] text-fg-muted">Learned here, from a story of about 115 words on a baker’s street. ␣ is a space.</p>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

// Each word offers a key and asks a query. The parts: article, person, thing, verb, state.
const OFFERS: Record<string, number[]> = { The: [2, 0, 0, 0, 0], chef: [0, 3, 0, 0, 0], tasted: [0, 0, 0, 3, 0], the: [2, 0, 0, 0, 0], soup: [0, 0, 3, 0, 0], because: [0, 0, 0, 0, 0.5], it: [0, 0, 1, 0, 0], they: [0, 1, 0, 0, 0], was: [0, 0, 0, 1, 0], were: [0, 0, 0, 1, 0], cold: [0, 0, 0, 0, 3], hungry: [0, 0, 0, 0, 3] };
const ASKS: Record<string, number[]> = { The: [0.6, 0.4, 0.4, 0, 0], chef: [0.8, 0.4, 0, 0.6, 0], tasted: [0, 1.2, 0.7, 0.2, 0], the: [0.4, 0, 0.7, 0.2, 0], soup: [0.6, 0, 0.4, 0.9, 0], because: [0, 0.2, 0.2, 0.9, 0.5], it: [0, 0.1, 1.5, 0, 0.1], they: [0, 1.5, 0.1, 0, 0.1], was: [0, 0.3, 0.9, 0, 0.5], were: [0, 0.9, 0.3, 0, 0.5], cold: [0, 0, 1.2, 0.3, 0.3], hungry: [0, 1.2, 0, 0.3, 0.3] };
const ENDS = { it: ["it", "was", "cold"], they: ["they", "were", "hungry"] } as const;

export function LookingBack() {
  const [end, setEnd] = useState<keyof typeof ENDS>("it");
  const [asker, setAsker] = useState(6);
  const [hide, setHide] = useState(true);
  const [whole, setWhole] = useState<"one" | "all">("one");
  const words = ["The", "chef", "tasted", "the", "soup", "because", ...ENDS[end]];
  const weights = words.map((q, i) => {
    const s = words.map((k, j) => (hide && j > i ? -Infinity : sum(ASKS[q].map((v, d) => v * OFFERS[k][d])) - 0.15 * Math.abs(i - j)));
    return softmax(s);
  });
  const w = weights[asker];
  const top = w.indexOf(Math.max(...w));
  return (
    <Frame
      title="Which words does a word look at?"
      controls={
        <>
          <Pick label="How the sentence ends" value={end} onChange={setEnd} options={[["it", "it was cold"], ["they", "they were hungry"]]} />
          <Pick label="Show" value={whole} onChange={setWhole} options={[["one", "One word"], ["all", "Every word"]]} />
          <Check label="Hide the words that come later" checked={hide} onChange={setHide} />
        </>
      }
      says={
        <>
          “{words[asker]}” takes <B>{pct(w[top])}</B> of what it needs from “{words[top]}”{top === asker ? ", which is itself" : ""}. {hide && asker < words.length - 1 ? `It cannot see the ${words.length - 1 - asker} word${words.length - 1 - asker > 1 ? "s" : ""} after it.` : ""} Each row adds up to 100%.
        </>
      }
    >
      {whole === "one" ? (
        <div className="space-y-1" role="group" aria-label="Choose the word that asks">
          {words.map((name, j) => (
            <button key={j} type="button" aria-pressed={j === asker} onClick={() => setAsker(j)} className={cn("block min-h-9 w-full rounded-[6px] py-1 text-left", j === asker ? "bg-bg shadow-[0_1px_2px_rgb(0_0_0/0.18)]" : "hover:bg-sunken")}>
              <BarRow name={name} share={w[j]} value={hide && j > asker ? "hidden" : pct(w[j])} />
            </button>
          ))}
        </div>
      ) : (
        <div className="grid gap-[2px] text-[0.8125rem]" style={{ gridTemplateColumns: `4.2rem repeat(${words.length}, minmax(0, 1fr))` }} role="img" aria-label="How much each word, by row, looks at each word, by column">
          <span />
          {words.map((n, j) => <span key={j} className="flex h-16 items-end justify-center pb-1 font-semibold [writing-mode:vertical-rl]" style={{ transform: "rotate(180deg)", alignItems: "center", justifyContent: "flex-start" }}>{n}</span>)}
          {words.map((q, i) => (
            <AskRow key={i} name={q}>
              {weights[i].map((v, j) => (
                <span key={j} title={`${q} looks at ${words[j]}: ${pct(v)}`} className="relative aspect-square rounded-[2px]" style={{ background: hide && j > i ? "transparent" : "var(--sunken)" }}>
                  <span className="absolute inset-0 rounded-[2px]" style={{ background: ink("f1"), opacity: v }} />
                </span>
              ))}
            </AskRow>
          ))}
        </div>
      )}
      <p className="mt-3 text-[0.9375rem] text-fg-muted">Press a word to let it ask. The numbers behind this figure were set by hand; a real model learns them.</p>
    </Frame>
  );
}
const AskRow = ({ name, children }: { name: string; children: ReactNode }) => (
  <>
    <span className="flex items-center justify-end truncate pr-1.5 font-semibold">{name}</span>
    {children}
  </>
);

/* ---------------------------------------------------------------- */

const SPEEDS = [1, 0.32, 0.1, 0.03];

export function TurningDials() {
  const [first, setFirst] = useState(3);
  const [gap, setGap] = useState(4);
  const [ref, w] = useWidth();
  const same = (d: number) => mean(SPEEDS.map((s) => Math.cos(s * d)));
  const cell = w / 4;
  const r = Math.min(58, cell / 2 - 7);
  const hand = (angle: number, at: number, tone: Tone, dash?: boolean) => (
    <line x1={at} y1={r + 4} x2={at + (r - 5) * Math.cos(angle)} y2={r + 4 - (r - 5) * Math.sin(angle)} stroke={ink(tone)} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={dash ? "1 7" : undefined} />
  );
  return (
    <Frame
      title="Two copies of a word, four dials each"
      controls={
        <>
          <Slider label="Where the first one stands" value={first} min={0} max={60} onChange={setFirst} />
          <Slider label="How far behind the second is" value={gap} min={0} max={40} onChange={setGap} />
        </>
      }
      says={
        <>
          Positions {first} and {first + gap}. The match between them is <B>{fix(same(gap))}</B>, and it depends on the gap of {gap} alone. Move the first slider: the dials turn, and the match stays.
        </>
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${2 * r + 28}`} role="img" aria-label="Four dials with two hands each">
          {SPEEDS.map((s, i) => {
            const at = cell * (i + 0.5);
            return (
              <g key={s}>
                <circle cx={at} cy={r + 4} r={r} fill="var(--bg)" stroke="var(--line-strong)" />
                {hand(s * first, at, "f1")}
                {hand(s * (first + gap), at, "f2", true)}
                <circle cx={at} cy={r + 4} r={4} fill="var(--fg)" />
                <text x={at} y={2 * r + 24} textAnchor="middle">{["fast", "slower", "slow", "very slow"][i]}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <Plot x={[0, 40]} y={[-1, 1.1]} yTicks={[-1, 0, 1]} xLabel="gap between the two words" label="How well the two match, by gap" aspect={0.3}>
        <Line points={spread(0, 40, 200).map((d) => [d, same(d)] as const)} tone="f3" />
        <Dot at={[gap, same(gap)]} tone="f3" r={7} />
      </Plot>
      <Key items={[{ name: "first copy", tone: "f1", mark: "line" }, { name: "second copy", tone: "f2", mark: "dash" }, { name: "how well they match", tone: "f3", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

export function KeepTheKeys() {
  const [step, setStep] = useState(10);
  const [cache, setCache] = useState<"no" | "yes">("no");
  const [long, setLong] = useState(8000);
  const [ref, w] = useWidth();
  const n = 16;
  const cell = Math.min(24, w / n);
  const work = cache === "yes" ? step : (step * (step + 1)) / 2;
  // 32 layers, 8 key-value heads of 128 numbers, keys and values, 2 bytes each.
  const bytes = 2 * 32 * 8 * 128 * 2 * long;
  return (
    <Frame
      title="Sixteen words, one at a time"
      controls={
        <>
          <Pick label="Keep keys and values?" value={cache} onChange={setCache} options={[["no", "Throw away"], ["yes", "Keep"]]} />
          <Slider label="Words written" value={step} min={1} max={n} onChange={setStep} />
          <Slider wide label="A real conversation, in tokens" value={long} min={1000} max={128000} step={1000} onChange={setLong} show={(v) => v.toLocaleString("en-GB")} />
        </>
      }
      says={
        <>
          Words put through the model so far: <B>{work}</B>{cache === "no" && step > 1 ? `, for ${step} words written` : ""}. For {long.toLocaleString("en-GB")} tokens, the saved keys and values fill {fix(bytes / 1e9, 1)} GB in a model with 32 layers and 8 key-value heads.
        </>
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${n * cell + 2}`} role="img" aria-label={`Row by row, the words worked on at each of ${step} steps`}>
          {range(step).map((t) =>
            range(t + 1).map((j) => {
              const fresh = j === t;
              const kept = cache === "yes" && !fresh;
              return <rect key={`${t}-${j}`} x={j * cell + 1} y={t * cell + 1} width={cell - 2} height={cell - 2} rx={3} fill={kept ? "none" : ink(fresh ? "f1" : "f2")} stroke={kept ? "var(--line-strong)" : "none"} strokeWidth={1.5} />;
            }),
          )}
        </svg>
      </div>
      <Key items={[{ name: "the new word", tone: "f1", mark: "box" }, { name: "worked out all over again", tone: "f2", mark: "box" }, { name: "read from the cache", tone: "line-strong", mark: "ring" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const NEXT: [string, number][] = [["good", 3.2], ["salty", 2.7], ["great", 2.4], ["burnt", 1.7], ["like", 1.3], ["strange", 0.8], ["purple", -1.2], ["Tuesday", -2.6]];

export function ChoosingWords() {
  const [heat, setHeat] = useState(1);
  const [k, setK] = useState(8);
  const [p, setP] = useState(1);
  const [counts, setCounts] = useState<number[] | null>(null);
  const plain = softmax(NEXT.map((x) => x[1]));
  const warm = heat === 0 ? NEXT.map((_, i) => Number(i === 0)) : softmax(NEXT.map((x) => x[1] / heat));
  let run = 0;
  const kept = warm.map((v, i) => {
    const ok = i < k && run < p - 1e-9;
    run += v;
    return ok ? v : 0;
  });
  const odds = kept.map((v) => v / sum(kept));
  const change = (f: (v: number) => void) => (v: number) => {
    f(v);
    setCounts(null);
  };
  const draw = () => {
    const c = NEXT.map(() => 0);
    for (let i = 0; i < 1000; i++) {
      let u = Math.random();
      const at = odds.findIndex((v) => (u -= v) < 0);
      c[at < 0 ? 0 : at]++;
    }
    setCounts(c);
  };
  const left = odds.filter((v) => v > 0).length;
  return (
    <Frame
      title="“The soup tastes …”"
      controls={
        <>
          <Slider wide label="Temperature" value={heat} min={0} max={3} step={0.1} onChange={change(setHeat)} show={(v) => v.toFixed(1)} />
          <Slider label="Keep only the best (top-k)" value={k} min={1} max={8} onChange={change(setK)} show={(v) => (v === 8 ? "all" : String(v))} />
          <Slider label="Keep this much chance (top-p)" value={p} min={0.1} max={1} step={0.05} onChange={change(setP)} show={(v) => pct(v)} />
          <Row>
            <Btn size="sm" tone="ink" onClick={draw}>Write it 1,000 times</Btn>
          </Row>
        </>
      }
      says={
        counts ? (
          <>In 1,000 tries the model wrote {counts.map((c, i) => [c, NEXT[i][0]] as const).filter(([c]) => c).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([c, n], i) => <span key={n}>{i ? ", " : ""}“{n}” <B>{c}</B></span>)}{counts.filter(Boolean).length > 4 ? " times, and other words now and then" : " times"}.</>
        ) : (
          <>
            {left === 1 ? "Only one word is left, so the answer is always the same." : `${left} words can still be picked.`} “{NEXT[0][0]}” has a chance of <B>{pct(odds[0])}</B>. Untouched, it would be {pct(plain[0])}.
          </>
        )
      }
    >
      <div className="space-y-1.5">
        {NEXT.map(([name], i) => <BarRow key={name} name={name} ghost={plain[i]} share={odds[i]} value={odds[i] ? pct(odds[i], odds[i] < 0.0995 ? 1 : 0) : "out"} />)}
      </div>
      <Key items={[{ name: "chance now", tone: "f1", mark: "box" }, { name: "chance before you touched anything", tone: "line-strong", mark: "box" }]} />
      <p className="mt-2 text-[0.9375rem] text-fg-muted">The scores were set by hand for this figure.</p>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const WEIGHTS = (() => {
  const r = seeded(21);
  return range(4000).map(() => 0.05 * gauss(r));
})();

export function FewerSteps() {
  const [bits, setBits] = useState(4);
  const [odd, setOdd] = useState(false);
  const all = odd ? [...WEIGHTS, 0.6] : WEIGHTS;
  const edge = Math.max(...all.map(Math.abs));
  const most = 2 ** (bits - 1) - 1;
  const scale = edge / most;
  const snap = (w: number) => clamp(Math.round(w / scale), -most, most) * scale;
  const err = Math.sqrt(mean(all.map((w) => (snap(w) - w) ** 2))) / 0.05;
  const used = new Set(all.map((w) => Math.round(w / scale))).size;
  const bins = 80;
  const width = 0.42 / bins;
  const at = range(bins).map((i) => -0.21 + (i + 0.5) * width);
  const heights = at.map((c) => WEIGHTS.filter((w) => Math.abs(w - c) <= width / 2).length);
  const top = Math.max(...heights) * 1.15;
  const steps = range(2 * most + 1).map((i) => (i - most) * scale).filter((s) => Math.abs(s) <= 0.21);
  return (
    <Frame
      title="Round every weight to the nearest step"
      controls={
        <>
          <Slider wide label="Bits for each weight" value={bits} min={2} max={8} onChange={setBits} />
          <Check label="Add one very large weight" checked={odd} onChange={setOdd} />
        </>
      }
      says={
        <>
          {2 * most + 1} steps, of which {used} are used. Rounding moves a weight by <B>{pct(err, err < 0.1 ? 1 : 0)}</B> of its usual size. Seven billion weights would take {fix((7e9 * bits) / 8e9, 1)} GB, down from 14 at 16 bits.
        </>
      }
    >
      <Plot x={[-0.21, 0.21]} y={[0, top]} yTicks={false} xTicks={[-0.2, -0.1, 0, 0.1, 0.2]} xLabel="weight" label="Four thousand weights and the steps they are rounded to" aspect={0.5} grid={false}>
        <Bars values={heights} at={at} width={width * 0.86} tone="line-strong" />
        {steps.map((s) => <Line key={s} points={[[s, 0], [s, bits > 6 ? top * 0.14 : top]]} tone="f1" width={bits > 5 ? 1 : 1.75} />)}
        {odd && <Word at={[0.21, top]} anchor="end" dx={-4} dy={16} strong>one weight at 0.6 →</Word>}
      </Plot>
      <Key items={[{ name: "4,000 weights, simulated", tone: "line-strong", mark: "box" }, { name: "the steps they may take", tone: "f1", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

export function PatchToScale() {
  const [size, setSize] = useState(12);
  const [r, setR] = useState(3);
  const d = 2 ** size;
  const rank = 2 ** r;
  const share = (2 * d * rank) / (d * d);
  const [ref, w] = useWidth();
  const side = Math.min(220, w * 0.46);
  const thin = Math.max(1.5, (side * rank) / d);
  const x0 = side + Math.max(22, w * 0.09);
  return (
    <Frame
      title="A big layer and its patch, drawn to scale"
      controls={
        <>
          <Slider label="Width of the layer" value={size} min={8} max={13} onChange={setSize} show={(v) => (2 ** v).toLocaleString("en-GB")} />
          <Slider label="Rank of the patch" value={r} min={0} max={8} onChange={setR} show={(v) => String(2 ** v)} />
        </>
      }
      says={
        <>
          The layer holds {(d * d).toLocaleString("en-GB")} numbers and the patch {(2 * d * rank).toLocaleString("en-GB")}. You train <B>{pct(share, share < 0.1 ? 2 : 0)}</B> as many. {share >= 1 ? "At this rank the patch is no saving at all." : ""}
        </>
      }
    >
      <div ref={ref} className="py-2">
        <svg width="100%" viewBox={`0 0 ${w} ${side + 24}`} role="img" aria-label={`A square of ${d} by ${d}, a strip of ${d} by ${rank} and a strip of ${rank} by ${d}`}>
          <rect x={0} y={0} width={side} height={side} fill="var(--line-strong)" rx={3} />
          <text x={side / 2} y={side + 18} textAnchor="middle">frozen</text>
          <text x={(side + x0) / 2} y={side / 2 + 6} textAnchor="middle" style={{ fontSize: 20 }}>+</text>
          <rect x={x0} y={0} width={thin} height={side} fill={ink("f1")} rx={Math.min(3, thin / 2)} />
          <text x={x0} y={side + 18}>up</text>
          <rect x={x0 + thin + 10} y={0} width={Math.min(side, w - x0 - thin - 12)} height={thin} fill={ink("f1")} rx={Math.min(3, thin / 2)} />
          {thin < side - 22 && <text x={x0 + thin + 12} y={thin + 18}>down</text>}
        </svg>
      </div>
      <Key items={[{ name: "the layer, left alone", tone: "line-strong", mark: "box" }, { name: "the patch, in two thin parts", tone: "f1", mark: "box" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const EXPERTS = 8;
const TOKENS = 24;
const TASTE = (() => {
  const r = seeded(12);
  return range(TOKENS).map(() => range(EXPERTS).map(() => gauss(r)));
})();

export function SendToExperts() {
  const [k, setK] = useState(2);
  const [lean, setLean] = useState(0);
  const [ref, w] = useWidth();
  // A lopsided router likes the first experts, whatever the token says.
  const picks = TASTE.map((s) => s.map((v, e) => [v + lean * (3.5 - e) * 0.5, e] as const).sort((a, b) => b[0] - a[0]).slice(0, k).map((x) => x[1]));
  const load = range(EXPERTS).map((e) => picks.filter((p) => p.includes(e)).length);
  const fair = (TOKENS * k) / EXPERTS;
  const cell = w / TOKENS;
  const h = 22;
  const idle = load.filter((l) => !l).length;
  return (
    <Frame
      title="Twenty-four tokens, eight experts"
      controls={
        <>
          <Slider label="Experts for each token" value={k} min={1} max={4} onChange={setK} />
          <Slider label="Router plays favourites" value={lean} min={0} max={3} step={0.25} onChange={setLean} show={(v) => (v === 0 ? "not at all" : v < 1 ? "a little" : v < 2 ? "a lot" : "shamelessly")} />
        </>
      }
      says={
        <>
          Each token uses {k} of the {EXPERTS} experts, so <B>{pct(k / EXPERTS, k % 2 ? 1 : 0)}</B> of the experts’ weights do work for it. The busiest expert has {Math.max(...load)} tokens, and an even share would be {fix(fair, fair % 1 ? 1 : 0)}. {idle ? `${idle} ${idle === 1 ? "has" : "have"} nothing to do.` : ""}
        </>
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${EXPERTS * h + 20}`} role="img" aria-label={`Tokens for each expert: ${load.join(", ")}`}>
          {range(EXPERTS).map((e) => <rect key={e} x={0} y={e * h + 1} width={w} height={h - 2} rx={3} fill="var(--sunken)" />)}
          {picks.map((p, t) => p.map((e) => <circle key={`${t}-${e}`} cx={(t + 0.5) * cell} cy={(e + 0.5) * h} r={Math.min(7, cell * 0.36)} fill={ink("f1")}><title>{`Token ${t + 1} goes to expert ${e + 1}`}</title></circle>))}
          <text x={0} y={EXPERTS * h + 16}>Each row is an expert, each column a token.</text>
        </svg>
      </div>
      <Plot x={[-0.6, EXPERTS - 0.4]} y={[0, Math.max(fair * 1.6, ...load) * 1.08]} xTicks={range(EXPERTS)} xShow={(v) => `${v + 1}`} xLabel="expert" yLabel="tokens" grid={false} label="Tokens sent to each expert" aspect={0.28}>
        <Bars values={load} width={0.62} tone="f1" titles={load.map((l, e) => `Expert ${e + 1}: ${l} tokens`)} />
        <Line points={[[-0.6, fair], [EXPERTS - 0.4, fair]]} tone="fg" dash width={1.5} />
      </Plot>
      <Key items={[{ name: "tokens sent", tone: "f1", mark: "box" }, { name: "an even share", tone: "fg", mark: "dash" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

export function DraftAndCheck() {
  const [k, setK] = useState(4);
  const [agree, setAgree] = useState(80);
  const [cost, setCost] = useState(10);
  const p = agree / 100;
  const made = (n: number) => (p === 1 ? n + 1 : (1 - p ** (n + 1)) / (1 - p));
  const speed = (n: number) => made(n) / (1 + (n * cost) / 100);
  const best = range(13).reduce((a, b) => (speed(b) > speed(a) + 1e-9 ? b : a));
  const rounds = useMemo(() => {
    const r = seeded(40);
    return range(5).map(() => range(12).map(() => r()));
  }, []);
  const chip = "grid h-7 min-w-0 place-items-center rounded-[4px] text-[0.8125rem] font-semibold";
  return (
    <Frame
      title="A small model drafts, a large one checks"
      controls={
        <>
          <Slider label="Words drafted per round" value={k} min={0} max={12} onChange={setK} />
          <Slider label="How often the two agree" value={agree} min={0} max={100} step={5} onChange={setAgree} show={(v) => `${v}%`} />
          <Slider wide label="Cost of a small step, against a large one" value={cost} min={1} max={60} onChange={setCost} show={(v) => `${v}%`} />
        </>
      }
      says={
        <>
          Each run of the large model yields {fix(made(k), 1)} words on average, and the whole is <B>{fix(speed(k), 1)} times</B> as fast as working alone. {speed(k) < 1 ? "That is slower than not drafting at all." : best === k ? "This is the best length here." : `Drafting ${best} would give ${fix(speed(best), 1)}.`}
        </>
      }
    >
      <div className="space-y-1.5" role="img" aria-label="Five sample rounds">
        {rounds.map((row, i) => {
          const wrong = row.slice(0, k).findIndex((u) => u >= p);
          const ok = wrong < 0 ? k : wrong;
          return (
            <div key={i} className="grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1">
              {range(13).map((j) =>
                j < ok ? <span key={j} className={chip} style={{ background: "#2f55e0", color: "#fff" }}>✓</span>
                  : j === ok ? <span key={j} className={chip} style={{ background: "var(--fg)", color: "var(--bg)" }}>+</span>
                    : j < k + 1 ? <span key={j} className={cn(chip, "border-2 text-fg-muted")} style={{ borderColor: ink("f2") }}>×</span>
                      : <span key={j} className={chip} />,
              )}
            </div>
          );
        })}
      </div>
      <Key items={[{ name: "drafted and accepted", tone: "f1", mark: "box" }, { name: "written by the large model", tone: "fg", mark: "box" }, { name: "thrown away", tone: "f2", mark: "ring" }]} />
      <Plot x={[0, 12]} y={[0, Math.max(2, ...range(13).map(speed)) * 1.1]} xTicks={[0, 2, 4, 6, 8, 10, 12]} xLabel="words drafted per round" yLabel="times as fast" label="Speed for each draft length" aspect={0.32}>
        <Line points={[[0, 1], [12, 1]]} tone="fg-subtle" dash width={1.5} />
        <Line points={range(13).map((n) => [n, speed(n)] as Pt)} tone="f3" />
        <Dot at={[k, speed(k)]} tone="f3" r={7} />
      </Plot>
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

export function PreferThisOne() {
  const [good, setGood] = useState(0);
  const [bad, setBad] = useState(0);
  const [beta, setBeta] = useState(0.1);
  const margin = beta * (good - bad);
  const loss = (m: number) => Math.log1p(Math.exp(-m));
  const push = 1 / (1 + Math.exp(margin));
  return (
    <Frame
      title="Move one answer up and the other down"
      controls={
        <>
          <Slider label="Change in the better answer" value={good} min={-20} max={20} onChange={setGood} show={(v) => fix(v, 0)} />
          <Slider label="Change in the worse answer" value={bad} min={-20} max={20} onChange={setBad} show={(v) => fix(v, 0)} />
          <Slider wide label="How strongly to care (beta)" value={beta} min={0.05} max={0.5} step={0.05} onChange={setBeta} show={(v) => v.toFixed(2)} />
        </>
      }
      says={
        <>
          The margin is {fix(margin, 1)}{margin === 0 ? ", so the model has no new preference" : margin > 0 ? " in favour of the better answer" : ", so the model now leans to the worse answer"}. Loss <B>{fix(loss(margin))}</B>, and the push for more is at {pct(push)} of full strength. {good < 0 && bad < good ? "Notice: both answers became less likely, and the loss still fell." : ""}
        </>
      }
    >
      <Plot x={[-6, 6]} y={[0, 6.4]} xTicks={[-6, -4, -2, 0, 2, 4, 6]} xLabel="margin in favour of the better answer" label="The loss for each margin" aspect={0.5}>
        <Area points={spread(-6, 6, 100).map((m) => [m, loss(m)] as const)} tone="f1" opacity={0.1} />
        <Line points={spread(-6, 6, 100).map((m) => [m, loss(m)] as const)} tone="f1" />
        <Line points={[[clamp(margin, -6, 6) - 1.6, loss(clamp(margin, -6, 6)) + 1.6 * push], [clamp(margin, -6, 6) + 1.6, loss(clamp(margin, -6, 6)) - 1.6 * push]]} tone="f2" width={2.5} />
        <Dot at={[clamp(margin, -6, 6), loss(clamp(margin, -6, 6))]} tone="f1" r={7} />
        <Word at={[-4.6, 6.4]} dy={26}>worse answer preferred</Word>
        <Word at={[6, 6.4]} dx={-8} dy={26} anchor="end">better answer preferred</Word>
      </Plot>
      <Key items={[{ name: "loss", tone: "f1", mark: "line" }, { name: "push: how steep it is here", tone: "f2", mark: "line" }]} />
    </Frame>
  );
}

/* ---------------------------------------------------------------- */

const QUEUE = (() => {
  const r = seeded(6);
  return range(14).map(() => r());
})();

export function FullSeats() {
  const [how, setHow] = useState<"wait" | "fill">("wait");
  const [seats, setSeats] = useState(4);
  const [vary, setVary] = useState(80);
  const jobs = QUEUE.map((u) => Math.max(1, Math.round(10 * (1 + (vary / 100) * (2 * u - 1)))));
  const plan = (mode: "wait" | "fill") => {
    const free = Array<number>(seats).fill(0);
    return jobs.map((len, i) => {
      if (mode === "wait" && i % seats === 0) free.fill(Math.max(...free));
      const seat = mode === "wait" ? i % seats : free.indexOf(Math.min(...free));
      const start = free[seat];
      free[seat] += len;
      return { i, seat, start, end: start + len };
    });
  };
  const now = plan(how);
  const ends = (["wait", "fill"] as const).map((m) => Math.max(...plan(m).map((j) => j.end)));
  const total = Math.max(...now.map((j) => j.end));
  const [ref, w] = useWidth();
  const h = 30;
  const per = w / ends[0];
  return (
    <Frame
      title="Fourteen requests share a few seats"
      controls={
        <>
          <Pick wide label="When a request is done" value={how} onChange={setHow} options={[["wait", "Wait for the whole group"], ["fill", "Fill the seat at once"]]} />
          <Slider label="Seats" value={seats} min={1} max={8} onChange={setSeats} />
          <Slider label="How much the lengths differ" value={vary} min={0} max={90} step={10} onChange={setVary} show={(v) => `${v}%`} />
        </>
      }
      says={
        <>
          All done after <B>{total} steps</B>. The seats were busy {pct(sum(jobs) / (total * seats))} of the time, and a request waited {fix(mean(now.map((j) => j.start)), 1)} steps on average before it began. {ends[0] === ends[1] ? "Both ways take equally long here." : how === "wait" ? `Filling seats at once would take ${ends[1]}.` : `Waiting for the group took ${ends[0]}.`}
        </>
      }
    >
      <div ref={ref}>
        <svg width="100%" viewBox={`0 0 ${w} ${seats * h + 22}`} role="img" aria-label={`Which request sits in which of ${seats} seats, over ${total} steps`}>
          {range(seats).map((s) => <rect key={s} x={0} y={s * h + 2} width={total * per} height={h - 4} rx={4} fill="none" stroke="var(--line-strong)" strokeDasharray="3 4" />)}
          {now.map((j) => (
            <g key={j.i}>
              <rect x={j.start * per + 1} y={j.seat * h + 2} width={(j.end - j.start) * per - 2} height={h - 4} rx={4} fill={ink("f1")}><title>{`Request ${j.i + 1}: ${j.end - j.start} words, from step ${j.start}`}</title></rect>
              {(j.end - j.start) * per > 24 && <text x={(j.start * per + j.end * per) / 2} y={j.seat * h + h / 2 + 4.5} textAnchor="middle" style={{ fill: "#fff", fontWeight: 600 }}>{j.i + 1}</text>}
            </g>
          ))}
          <text x={0} y={seats * h + 18}>time →</text>
        </svg>
      </div>
      <Key items={[{ name: "a request being answered", tone: "f1", mark: "box" }, { name: "an empty seat", tone: "line-strong", mark: "ring" }]} />
    </Frame>
  );
}
