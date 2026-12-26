"use client";

import { Gutter } from "@/components/Gutter";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AskAI } from "@/components/workshop/AskAI";
import { CodeEditor } from "@/components/workshop/CodeEditor";
import type { RoomLink } from "@/components/workshop/ProblemRoom";
import { Btn, Inline, Kbd, RuntimeBadge, Tabs, useModKey } from "@/components/workshop/ui";
import type { DataLab } from "@/lib/bench/content";
import { cn } from "@/lib/utils";
import { clearCode, loadCode, recordData, saveCode, useWorkshop } from "@/lib/workshop/progress";
import { loadPackages, request, stop } from "@/lib/workshop/runner";
import { Digit } from "./Digit";
import { Medal, MEDALS, showScore } from "./Medal";

export type DataView = Omit<DataLab, "body" | "why" | "tries" | "reads"> & {
  bodyHtml: string;
  whyHtml: string;
  preview: { columns: string[]; rows: string[][] };
  links: RoomLink[];
};

type Row = { fields?: Record<string, string | number>; pixels?: number[]; truth: string | number; guess: string | number };
type Marked = { score: number; rows: number; learned: number; seconds: number; mixed?: { truth: string; guess: string; times: number }[]; worst?: Row[] };
type Run = { kind: "practice" | "submit"; error?: string; stdout?: string[]; marked?: Marked; medal?: number };

const files = new Map<string, Promise<string>>();
function text(url: string): Promise<string> {
  const had = files.get(url);
  if (had) return had;
  const got = fetch(url).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.text();
  });
  files.set(url, got);
  got.catch(() => files.delete(url));
  return got;
}

/** Packages a program asks for, beyond the two that every lab loads. */
const packagesFor = (code: string) => ["numpy", "pandas", ...(/\bsklearn\b/.test(code) ? ["scikit-learn"] : []), ...(/\bscipy\b/.test(code) ? ["scipy"] : [])];
const LIMIT = 60000;

export function DataRoom({ lab }: { lab: DataView }) {
  const mod = useModKey();
  const scope = `data:${lab.id}`;
  const higher = lab.metric === "accuracy";
  const [code, setCode] = useState(lab.starter);
  const [left, setLeft] = useState<"task" | "look" | "hints" | "way" | "ai">("task");
  const [busy, setBusy] = useState<null | "practice" | "submit">(null);
  const [run, setRun] = useState<Run | null>(null);
  const [hints, setHints] = useState(0);
  const [reveal, setReveal] = useState(false);
  const best = useWorkshop().data[lab.id];
  const turn = useRef(0);

  // Saved work lives in this browser; read it after hydration so the server-built page matches.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading browser-only state once after hydration
    setCode(loadCode(scope) ?? lab.starter);
  }, [scope, lab.starter]);

  const edit = (t: string) => {
    setCode(t);
    saveCode(scope, t);
  };
  const reset = () => {
    if (!window.confirm("Replace your code with the starting code?")) return;
    clearCode(scope);
    setCode(lab.starter);
  };
  const medalFor = (score: number) => lab.medals.filter((m) => (higher ? score >= m : score <= m)).length;

  async function go(kind: Run["kind"]) {
    if (busy) return;
    const mine = ++turn.current;
    setBusy(kind);
    setRun(null);
    const finish = (r: Omit<Run, "kind">) => {
      if (mine !== turn.current) return;
      setRun({ kind, ...r });
      setBusy(null);
    };
    let args: unknown[];
    let program: string;
    try {
      const [p, train, hidden] = await Promise.all([text("/bench/data.py"), text(`/bench/data/${lab.id}.csv`), kind === "submit" ? text(`/bench/data/${lab.id}-hidden.csv`) : null]);
      program = p;
      args = [code, train, hidden, lab.target, lab.metric, lab.holdout];
    } catch {
      return finish({ error: "Could not fetch the data. Check your connection and try again." });
    }
    const loaded = await loadPackages(packagesFor(code));
    if (!loaded.ok) return finish({ error: "The Python packages could not load. Check your connection and try again." });
    const r = await request("python", { kind: "call", code: program, entry: "score", args }, { timeoutMs: LIMIT });
    const value = r.value as (Marked & { error?: string }) | undefined;
    if (r.timedOut) return finish({ error: "Stopped after a minute. Try fewer trees, fewer columns or a smaller model." });
    if (!r.ok || !value) return finish({ error: r.error ?? "The run failed.", stdout: r.stdout });
    if (value.error) return finish({ error: value.error, stdout: r.stdout });
    const medal = medalFor(value.score);
    if (kind === "submit") recordData(lab.id, value.score, medal, higher);
    finish({ marked: value, stdout: r.stdout, medal });
  }

  const onStop = () => {
    turn.current++;
    stop("python");
    setBusy(null);
  };

  return (
    <div className="relative grid border-b border-line lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:grid-cols-[minmax(0,var(--left,41.667%))_minmax(0,1fr)]">
      <section aria-label="The task" className="flex min-h-0 min-w-0 flex-col border-line lg:border-r">
        <div className="border-b border-line px-5 sm:px-8">
          <Tabs
            label="About this lab"
            value={left}
            onChange={setLeft}
            tabs={[
              { id: "task", label: "Task" },
              { id: "look", label: "First rows" },
              { id: "hints", label: hints ? `Hints (${hints} of ${lab.hints.length})` : "Hints" },
              { id: "way", label: "One way" },
              { id: "ai", label: "Ask AI" },
            ]}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8">
          {left === "task" && (
            <>
              <h1 className="display text-[clamp(1.875rem,2.8vw,2.5rem)]">{lab.title}</h1>
              <ul className="mt-5 grid grid-cols-3 divide-x divide-line rounded-lg bg-surface" aria-label="Medals">
                {lab.medals.map((m, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-3 py-3 sm:px-4">
                    <Medal level={i + 1} />
                    <span>
                      <span className="block font-semibold">{MEDALS[i + 1]}</span>
                      <span className="block text-[0.9375rem] tabular-nums text-fg-muted">
                        {higher ? "from" : "up to"} {showScore(lab.metric, m)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              {best && (
                <p className="mt-4">
                  Your best so far: <b className="font-semibold">{showScore(lab.metric, best.best)}</b>, {MEDALS[best.medal].toLowerCase()}, in {best.tries} {best.tries === 1 ? "try" : "tries"}.
                </p>
              )}
              <div className="prose prose-tight mt-6" dangerouslySetInnerHTML={{ __html: lab.bodyHtml }} />
              <p className="mt-6 text-fg-subtle">
                Submit scores your code on rows that are not in <code className="code-inline">train</code>. This site has no server, so those rows are downloaded to your browser, and nothing stops you from looking. You would only fool yourself.
              </p>
              {lab.links.length > 0 && (
                <dl className="mt-6 divide-y divide-line border-y border-line">
                  {lab.links.map((l) => (
                    <div key={l.href} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 py-2.5">
                      <dt className="text-fg-subtle">{l.kind}</dt>
                      <dd>
                        <Link href={l.href} className="link">
                          {l.title}
                        </Link>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              <p className="mt-6 text-[0.9375rem] text-fg-muted">
                Data: {lab.credit.text}.{" "}
                <a href={lab.credit.source} target="_blank" rel="noopener noreferrer" className="link">
                  Source
                </a>
                ,{" "}
                <a href={lab.credit.licenceUrl} target="_blank" rel="noopener noreferrer" className="link">
                  {lab.credit.licence}
                </a>
                . {lab.credit.changed}
              </p>
            </>
          )}
          {left === "look" && <Preview lab={lab} />}
          {left === "hints" && (
            <div>
              <p className="text-fg-muted">Take one hint at a time. Each one gives away a little more.</p>
              <ol className="mt-6 space-y-4">
                {lab.hints.slice(0, hints).map((h, i) => (
                  <li key={i} className="rounded-lg bg-surface p-4">
                    <span className="font-semibold">Hint {i + 1}</span>
                    <p className="mt-1">
                      <Inline text={h} />
                    </p>
                  </li>
                ))}
              </ol>
              {hints < lab.hints.length && (
                <Btn className="mt-6" onClick={() => setHints((n) => n + 1)}>
                  Show hint {hints + 1}
                </Btn>
              )}
            </div>
          )}
          {left === "way" &&
            (reveal || best?.medal === 3 ? (
              <div>
                <h2 className="head text-xl">One way to a gold medal</h2>
                <div className="prose prose-tight mt-4" dangerouslySetInnerHTML={{ __html: lab.whyHtml }} />
                <div className="mt-8 flex justify-end">
                  <Btn
                    size="sm"
                    onClick={() => {
                      if (window.confirm("Put this code in the editor? Your own code will be replaced.")) edit(lab.solution);
                    }}
                  >
                    Copy into the editor
                  </Btn>
                </div>
                <CodeEditor className="mt-3 overflow-hidden rounded-lg" value={lab.solution} lang="python" readOnly label="One way, in Python" />
              </div>
            ) : (
              <div className="max-w-md">
                <p className="text-fg-muted">A program that earns gold is here, with the reasons behind it. Go for a bronze medal of your own first. It takes less than you think.</p>
                <Btn className="mt-6" onClick={() => setReveal(true)}>
                  Show it anyway
                </Btn>
              </div>
            ))}
          {left === "ai" && (
            <AskAI
              title="Ask AI about this data"
              startOpen
              system="You are a patient machine learning tutor helping a learner with one small prediction task in Python. Guide them with questions and small hints before giving a full solution, unless they ask for it outright. Prefer simple models and honest checks over tricks, and warn them when a step would leak answers. Keep replies short and never claim a score you have not seen."
              context={() =>
                `Task: ${lab.title}\n${lab.bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}\n\nThe learner's code:\n${code}\n\n${run?.marked ? `Last ${run.kind} run scored ${showScore(lab.metric, run.marked.score)} (${lab.metric}).` : run?.error ? `Last run failed: ${run.error}` : "Not run yet."}`
              }
              starter="What should I try next to improve my score?"
            />
          )}
        </div>
      </section>
      <Gutter axis="x" resizes="prev" name="--left" unit="%" initial={41.667} min={24} max={70} id="data" label="Resize the task and the code" />

      <section aria-label="Your code" className="flex min-h-0 min-w-0 flex-col border-t border-line lg:border-t-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 sm:px-5">
          <RuntimeBadge lang="python" />
          <div className="ml-auto flex items-center gap-2">
            <Btn size="sm" tone="quiet" onClick={reset} disabled={!!busy}>
              Reset
            </Btn>
            {busy ? (
              <Btn size="sm" onClick={onStop}>
                Stop
              </Btn>
            ) : (
              <Btn size="sm" onClick={() => go("practice")} title={`Practise on rows held back from the training data (${mod}+Enter)`}>
                Practise
              </Btn>
            )}
            <Btn size="sm" tone="ink" onClick={() => go("submit")} disabled={!!busy} title={`Submit (${mod}+Shift+Enter)`}>
              {busy === "submit" ? "Scoring…" : "Submit"}
            </Btn>
          </div>
        </div>
        <CodeEditor className="min-h-[22rem] flex-1 overflow-hidden lg:min-h-0" value={code} onChange={edit} lang="python" onRun={() => go("practice")} onSubmit={() => go("submit")} label="Your Python code" />
        <Gutter axis="y" resizes="next" name="--out" unit="px" initial={304} min={88} max={(total) => total - 180} id="data-console" label="Resize the code and the results" />
        <div className="flex h-[var(--out,19rem)] shrink-0 flex-col border-t border-line bg-bg">
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5 sm:px-5">
            <h2 className="head text-lg">{run ? (run.kind === "practice" ? "Practice" : "Hidden rows") : busy === "submit" ? "Hidden rows" : "Practice"}</h2>
            <span className="hidden text-[0.875rem] text-fg-subtle xl:block">
              <Kbd>{mod}</Kbd> <Kbd>Enter</Kbd> practise, <Kbd>{mod}</Kbd> <Kbd>Shift</Kbd> <Kbd>Enter</Kbd> submit
            </span>
          </div>
          <div data-console tabIndex={0} role="group" aria-label="Output" aria-live="polite" className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            <Output lab={lab} run={run} busy={busy} />
          </div>
        </div>
      </section>
    </div>
  );
}

function Output({ lab, run, busy }: { lab: DataView; run: Run | null; busy: Run["kind"] | null }) {
  if (busy) return <p className="text-fg-muted">{busy === "practice" ? "Learning from three quarters of the rows, then trying the rest…" : "Learning from all the rows, then scoring on the hidden ones…"} The first run also loads pandas.</p>;
  if (!run)
    return (
      <p className="max-w-[42rem] text-fg-muted">
        <b className="font-semibold text-fg">Practise</b> holds back some of the rows you know, scores your code on them and shows where it goes wrong. <b className="font-semibold text-fg">Submit</b> scores it once on the hidden rows. The starting code runs as it is.
      </p>
    );
  const m = run.marked;
  const next = m && lab.medals[run.medal ?? 0];
  return (
    <>
      {run.error && <pre className="whitespace-pre-wrap font-mono text-[0.875rem] text-bad">{run.error}</pre>}
      {m && (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {run.kind === "submit" && <Medal level={run.medal ?? 0} className="size-10" />}
            <p className="display text-[2.25rem] tabular-nums">{showScore(lab.metric, m.score)}</p>
            <p className="text-fg-muted">
              {lab.metric === "accuracy" ? "right" : lab.unit ? `${lab.unit} off, typically` : "RMSLE"}, on {m.rows.toLocaleString("en-GB")} rows after learning from {m.learned.toLocaleString("en-GB")}, in {m.seconds.toFixed(1)} s
            </p>
          </div>
          <p className="mt-2">
            {run.kind === "submit" ? (
              <b className="font-semibold">{run.medal === 3 ? "Gold. " : run.medal ? `${MEDALS[run.medal]}. ` : "No medal yet. "}</b>
            ) : null}
            {next !== undefined ? `${MEDALS[(run.medal ?? 0) + 1]} needs ${showScore(lab.metric, next)}${lab.metric === "accuracy" ? " or more" : " or less"}.` : run.kind === "practice" ? "That would be gold, if it holds on the hidden rows." : "There is nothing above this one."}
          </p>
          {!!m.mixed?.length && (
            <p className="mt-3 text-fg-muted">
              Mixed up most often: {m.mixed.map((x, i) => <span key={i}>{i ? ", " : ""}<b className="font-semibold text-fg">{x.truth}</b> taken for {x.guess} ({x.times}×)</span>)}.
            </p>
          )}
          {!!m.worst?.length && (
            <div className="mt-4">
              <h3 className="head">{lab.metric === "accuracy" ? "Some it got wrong" : "Its worst misses"}</h3>
              <ul className={cn("mt-2 gap-3", m.worst[0].pixels ? "grid max-w-lg grid-cols-4" : "space-y-2")}>
                {m.worst.map((w, i) => (
                  <li key={i} className={w.pixels ? "" : "rounded-lg bg-surface p-3"}>
                    {w.pixels && <Digit pixels={w.pixels} label={`A handwritten ${w.truth}`} />}
                    <p className={cn("text-[0.9375rem]", w.pixels && "mt-1")}>
                      <b className="font-semibold">{tidy(w.truth)}</b>, guessed {tidy(w.guess)}
                    </p>
                    {w.fields && <p className="mt-0.5 text-[0.9375rem] text-fg-muted">{Object.entries(w.fields).map(([k, v]) => (k === "sentence" ? v : `${k} ${v === "" ? "?" : v}`)).join(", ")}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {!!run.stdout?.length && (
        <pre className="mt-4 max-h-48 overflow-auto rounded bg-sunken p-3 font-mono text-[0.8125rem] leading-snug text-fg-muted">
          {run.stdout.slice(0, 80).join("\n")}
          {run.stdout.length > 80 ? `\n… ${run.stdout.length - 80} more lines` : ""}
        </pre>
      )}
    </>
  );
}

const tidy = (v: string | number) => (typeof v === "number" ? String(Number(v.toFixed(1))) : v);

function Preview({ lab }: { lab: DataView }) {
  const { columns, rows } = lab.preview;
  if (columns.length > 20)
    return (
      <>
        <p className="text-fg-muted">The first {rows.length} pictures, with the digit that belongs to each.</p>
        <ul className="mt-5 grid grid-cols-4 gap-4 sm:grid-cols-5">
          {rows.map((r, i) => (
            <li key={i}>
              <Digit pixels={r.slice(0, 64).map(Number)} label={`A handwritten ${r[64]}`} />
              <p className="mt-1 text-center font-semibold tabular-nums">{r[64]}</p>
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <>
      <p className="text-fg-muted">
        The first {rows.length} rows of <code className="code-inline">train</code>. To see more, print it: <code className="code-inline">print(train.describe())</code>.
      </p>
      <div className="mt-5 overflow-x-auto" tabIndex={0} role="group" aria-label="The first rows">
        <table className="w-full border-collapse text-[0.9375rem] tabular-nums">
          <thead>
            <tr className="border-b border-line-strong text-left">
              {columns.map((c) => (
                <th key={c} className={cn("whitespace-nowrap py-2 pr-5 font-semibold", c === lab.target && "text-accent")}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line align-top">
                {r.map((v, k) => (
                  <td key={k} className={cn("py-2 pr-5", v.length < 24 && "whitespace-nowrap", !v && "text-fg-subtle")}>
                    {v || "empty"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
