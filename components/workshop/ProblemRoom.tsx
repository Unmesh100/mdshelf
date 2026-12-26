"use client";

import { Gutter } from "@/components/Gutter";
import Link from "next/link";
import { CheckIcon } from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { classOf, CLASSES, measure, type Growth, type Point } from "@/lib/workshop/fit";
import { addSubmission, clearCode, loadCode, loadSubmissions, recordProblem, saveCode, useWorkshop, type Submission } from "@/lib/workshop/progress";
import { loadPackages, request, stop, warm, type CaseResult } from "@/lib/workshop/runner";
import type { Case, CodeLang, ProblemView, Verdict } from "@/lib/workshop/types";
import { REPO } from "@/lib/site";
import { cn } from "@/lib/utils";
import { AskAI } from "./AskAI";
import { CodeEditor } from "./CodeEditor";
import { LANG_NAMES } from "@/lib/workshop/langs";
import { Btn, Inline, Kbd, RuntimeBadge, show, sizeOf, Tabs, useModKey } from "./ui";

type Failing = { index: number; hidden: boolean; args: unknown[]; expected: unknown; got?: unknown; error?: string; stdout?: string[] };
type Outcome = { kind: Verdict; passed: number; total: number; ms: number; failing?: Failing; error?: string; /** Nothing was judged: the tests or the language could not be fetched. */ offline?: boolean };
type GrowthState = { points: Point[]; result?: Growth | null; note?: string; done: boolean };

const LANGS: CodeLang[] = ["python", "javascript"];
/** Python in the browser runs several times slower than JavaScript, so it gets longer limits. */
const PY_FACTOR = 6;
const VERDICT_TEXT: Record<Verdict, string> = { accepted: "Accepted", wrong: "Wrong answer", error: "Runtime error", slow: "Time limit exceeded" };

/** Something that goes with a problem: what it is, its name and where it is. */
export type RoomLink = { kind: string; title: string; href: string };

export type RoomResult = { verdict: Verdict; passed: number; total: number; lang: CodeLang; growth?: string; growthClass?: number; bestClass?: number; /** Set on the report that follows a finished growth measurement, whether or not it gave a clear reading. */ measured?: boolean };

/**
 * The room where a problem is solved. In a round (an interview or a duel) the
 * code is kept apart from ordinary practice, hints, the solution and past
 * submissions are hidden until it is over, and every verdict (then its growth
 * reading) is reported through onResult.
 */
export function ProblemRoom({
  problem,
  chapter,
  links = [],
  round,
  over = false,
  onResult,
}: {
  problem: ProblemView;
  chapter?: { title: string; href: string };
  /** What goes with the problem, listed under its examples. */
  links?: RoomLink[];
  round?: "interview" | "duel" | "set";
  over?: boolean;
  onResult?: (r: RoomResult) => void;
}) {
  const mod = useModKey();
  const langs = problem.langs ?? LANGS;
  const [lang, setLang] = useState<CodeLang>(langs[0]);
  const [code, setCode] = useState<Record<CodeLang, string>>(problem.starter);
  const [left, setLeft] = useState<"problem" | "hints" | "solution" | "history" | "ai">("problem");
  const [bottom, setBottom] = useState<"examples" | "result" | "growth">("examples");
  const [busy, setBusy] = useState<null | "run" | "submit" | "growth">(null);
  const [run, setRun] = useState<{ results?: CaseResult[]; error?: string; lang: CodeLang } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [growth, setGrowth] = useState<GrowthState | null>(null);
  const [hints, setHints] = useState(0);
  const [reveal, setReveal] = useState(false);
  const [subs, setSubs] = useState<Submission[]>([]);
  const tests = useRef<Case[] | null>(null);
  const progress = useWorkshop();
  const solved = !!progress.problems[problem.id]?.solved;
  const scope = (l: CodeLang) => `${round ?? "problem"}:${problem.id}:${l}`;
  const limit = (ms: number) => (lang === "python" ? ms * PY_FACTOR : ms);

  // Saved work lives in this browser; read it after hydration so the server-built page matches.
  useEffect(() => {
    const saved = localStorage.getItem("workshop-lang");
    const l: CodeLang = langs.find((x) => x === saved) ?? langs[0];
    /* eslint-disable react-hooks/set-state-in-effect -- loading browser-only state once after hydration */
    setLang(l);
    setCode({ python: loadCode(scope("python")) ?? problem.starter.python, javascript: loadCode(scope("javascript")) ?? problem.starter.javascript });
    setSubs(loadSubmissions(problem.id));
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problem.id]);

  const chooseLang = (l: CodeLang) => {
    setLang(l);
    localStorage.setItem("workshop-lang", l);
    warm(l);
  };

  const edit = (text: string) => {
    setCode((c) => ({ ...c, [lang]: text }));
    saveCode(scope(lang), text);
  };

  const reset = () => {
    if (!window.confirm(`Replace your ${LANG_NAMES[lang]} code with the starting code?`)) return;
    clearCode(scope(lang));
    setCode((c) => ({ ...c, [lang]: problem.starter[lang] }));
  };

  const judge = async (cases: Case[], timeoutMs: number) => {
    if (lang === "python") {
      const loaded = await loadPackages(problem.packages);
      if (!loaded.ok) return loaded;
    }
    return request(lang, { kind: "judge", code: code[lang], entry: problem.entry[lang], cases, compare: problem.compare ?? "exact", inPlace: problem.inPlace, kinds: problem.kinds }, { timeoutMs });
  };

  async function onRun() {
    if (busy) return;
    setBusy("run");
    setBottom("examples");
    const r = await judge(problem.examples, limit(3000));
    setRun(r.ok ? { results: r.results, lang } : { error: r.timedOut ? "Stopped after a few seconds. Is there a loop that never ends?" : r.error, lang });
    setBusy(null);
  }

  async function onSubmit() {
    if (busy) return;
    setBusy("submit");
    setBottom("result");
    setGrowth(null);
    if (!tests.current) {
      try {
        const res = await fetch(problem.home?.tests ?? `/workshop/tests/${problem.id}.json`);
        if (!res.ok) throw new Error(String(res.status));
        tests.current = (await res.json()) as Case[];
      } catch {
        setOutcome({ kind: "error", passed: 0, total: 0, ms: 0, error: "The tests could not be fetched. Check your connection and submit again.", offline: true });
        setBusy(null);
        return;
      }
    }
    const cases = [...problem.examples, ...tests.current];
    const t0 = performance.now();
    const r = await judge(cases, limit(problem.limitMs ?? 4000));
    const wall = performance.now() - t0;
    // The code never ran, so this is no attempt.
    if (r.offline) {
      setOutcome({ kind: "error", passed: 0, total: 0, ms: 0, error: r.error, offline: true });
      setBusy(null);
      return;
    }
    let o: Outcome;
    if (r.timedOut) o = { kind: "slow", passed: 0, total: cases.length, ms: wall };
    else if (!r.ok || !r.results) o = { kind: "error", passed: 0, total: cases.length, ms: wall, error: r.error };
    else {
      const results = r.results;
      const passed = results.filter((x) => x.passed).length;
      const ms = results.reduce((a, x) => a + (x.ms ?? 0), 0);
      const i = results.findIndex((x) => !x.passed);
      if (i < 0) o = { kind: "accepted", passed, total: cases.length, ms };
      else {
        const x = results[i];
        o = {
          kind: x.error ? "error" : "wrong",
          passed,
          total: cases.length,
          ms,
          failing: { index: i, hidden: i >= problem.examples.length, args: cases[i].args, expected: cases[i].expected, got: x.got, error: x.error, stdout: x.stdout },
        };
      }
    }
    setOutcome(o);
    onResult?.({ verdict: o.kind, passed: o.passed, total: o.total, lang });
    recordProblem(problem.id, o.kind === "accepted", lang);
    setSubs(addSubmission(problem.id, { when: Date.now(), lang, verdict: o.kind, passed: o.passed, total: o.total, ms: Math.round(o.ms), code: code[lang] }));
    setBusy(null);
    if (o.kind === "accepted" && problem.growth) void onGrowth(true);
  }

  /**
   * Time the code at doubling sizes until a run takes long enough to measure,
   * then estimate its growth. After an accepted submission this runs on its own
   * and the verdict stays in view; the Result panel sums it up when done.
   */
  async function onGrowth(auto = false) {
    if (!problem.growth) return;
    setBusy("growth");
    if (!auto) setBottom("growth");
    const make = new Function(`return (${problem.growth});`)() as (n: number) => unknown[];
    const points: Point[] = [];
    let note: string | undefined;
    setGrowth({ points, done: false });
    const started = performance.now();
    for (let n = 256; n <= 1 << 21; n *= 2) {
      const r = await request(lang, { kind: "time", code: code[lang], entry: problem.entry[lang], inputs: [{ n, args: make(n) }], repeat: 3 }, { timeoutMs: 8000 });
      if (!r.ok || !r.points?.length) {
        note = r.timedOut ? `A single run at n = ${n.toLocaleString()} took more than 8 seconds, so the meter stopped there.` : r.error;
        break;
      }
      points.push(r.points[0]);
      setGrowth({ points: [...points], done: false });
      if (r.points[0].ms > 150 || performance.now() - started > 12000) break;
    }
    const result = measure(points);
    setGrowth({ points, result, note, done: true });
    onResult?.({ verdict: "accepted", passed: 1, total: 1, lang, growth: result?.cls.label, growthClass: result?.cls.id, bestClass: classOf(problem.best), measured: true });
    setBusy(null);
  }

  const onStop = () => {
    stop(lang);
    setBusy(null);
  };

  const loadSubmission = (s: Submission) => {
    const l = s.lang === "javascript" ? "javascript" : "python";
    setLang(l);
    setCode((c) => ({ ...c, [l]: s.code }));
    saveCode(scope(l), s.code);
  };

  return (
    <div className="relative grid border-b border-line lg:h-[calc(100dvh-var(--header-h)-3rem)] lg:grid-cols-[minmax(0,var(--left,41.667%))_minmax(0,1fr)]">
      {/* Left: the problem, hints, solution and past submissions. */}
      <section aria-label="Problem" className="flex min-h-0 min-w-0 flex-col border-line lg:border-r">
        <div className="border-b border-line px-5 sm:px-8">
          <Tabs
            label="About the problem"
            value={left}
            onChange={setLeft}
            tabs={
              round && !over
                ? [{ id: "problem", label: "Problem" }]
                : [
                    { id: "problem", label: "Problem" },
                    { id: "hints", label: hints ? `Hints (${hints} of ${problem.hints.length})` : "Hints" },
                    { id: "solution", label: "Solution" },
                    { id: "history", label: `Submissions${subs.length ? ` (${subs.length})` : ""}` },
                    { id: "ai", label: "Ask AI" },
                  ]
            }
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8">
          {left === "problem" && (
            <>
              <h1 className="display text-[clamp(1.875rem,2.8vw,2.5rem)]">{problem.title}</h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                <span className={cn("font-semibold", problem.difficulty === "Easy" ? "text-good" : problem.difficulty === "Medium" ? "text-warn" : "text-bad")}>{problem.difficulty}</span>
                {chapter && (
                  <Link href={chapter.href} className="link">
                    {chapter.title}
                  </Link>
                )}
                {solved && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-good">
                    <CheckIcon width={16} height={16} strokeWidth={2.5} /> Solved
                  </span>
                )}
              </p>
              <div className="prose prose-tight mt-6" dangerouslySetInnerHTML={{ __html: problem.statementHtml }} />
              <h2 className="head text-xl mt-10">Examples</h2>
              <ol className="mt-4 space-y-3">
                {problem.examples.map((c, i) => (
                  <li key={i} className="rounded-lg bg-surface p-4 font-mono text-[0.875rem] leading-relaxed">
                    <CaseArgs params={problem.params} args={c.args} />
                    <div className="mt-1">
                      <span className="text-fg-subtle">returns </span>
                      {show(c.expected)}
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-fg-subtle">
                Submit runs your code on the examples and {problem.testCount} hidden tests{problem.packages ? ". Small rounding differences are allowed." : ", some with very large inputs."}
              </p>
              {!round && links.length > 0 && (
                <dl className="mt-6 divide-y divide-line border-y border-line">
                  {links.map((l) => (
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
              <p className="mt-6">
                <a href={`${REPO.url}/issues/new?title=${encodeURIComponent(problem.title)}`} target="_blank" rel="noopener noreferrer" className="link text-fg-muted">
                  Ask about it or report a mistake on GitHub
                </a>
              </p>
            </>
          )}
          {left === "hints" && (
            <div>
              <p className="text-fg-muted">Take one hint at a time. Each one gives away a little more.</p>
              <ol className="mt-6 space-y-4">
                {problem.hints.slice(0, hints).map((h, i) => (
                  <li key={i} className="rounded-lg bg-surface p-4">
                    <span className="font-semibold">Hint {i + 1}</span>
                    <p className="mt-1"><Inline text={h} /></p>
                  </li>
                ))}
              </ol>
              {hints < problem.hints.length && (
                <Btn className="mt-6" onClick={() => setHints((n) => n + 1)}>
                  Show hint {hints + 1}
                </Btn>
              )}
            </div>
          )}
          {left === "solution" &&
            (reveal || solved ? (
              <div>
                <p className="font-semibold">Best known: {problem.best}</p>
                <div className="prose prose-tight mt-4" dangerouslySetInnerHTML={{ __html: problem.explanationHtml }} />
                <div className="mt-8 flex items-center justify-between gap-4">
                  <h2 className="head text-xl ">{LANG_NAMES[lang]} solution</h2>
                  <Btn
                    size="sm"
                    onClick={() => {
                      if (window.confirm("Put the solution in the editor? Your own code for this language will be replaced.")) edit(problem.solution[lang]);
                    }}
                  >
                    Copy into the editor
                  </Btn>
                </div>
                <CodeEditor className="mt-3 overflow-hidden rounded-lg" value={problem.solution[lang]} lang={lang} readOnly label={`${LANG_NAMES[lang]} solution`} />
              </div>
            ) : (
              <div className="max-w-md">
                <p className="text-fg-muted">
                  The explanation and a solution in {langs.map((l) => LANG_NAMES[l]).join(" and ")} are here. You will learn more if you try first, use the hints, and submit at least once.
                </p>
                <Btn className="mt-6" onClick={() => setReveal(true)}>
                  Show the solution
                </Btn>
              </div>
            ))}
          {left === "history" &&
            (subs.length ? (
              <ol className="divide-y divide-line">
                {subs.map((s, i) => (
                  <li key={s.when + ":" + i} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <span className={cn("font-medium", s.verdict === "accepted" ? "text-good" : "text-bad")}>{VERDICT_TEXT[s.verdict as Verdict] ?? s.verdict}</span>
                      <span className="ml-3 text-[0.875rem] text-fg-subtle">
                        {LANG_NAMES[s.lang as CodeLang] ?? s.lang}, {s.passed}/{s.total} passed, {new Date(s.when).toLocaleString()}
                      </span>
                    </div>
                    <Btn size="sm" tone="quiet" onClick={() => loadSubmission(s)}>
                      Load this code
                    </Btn>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-fg-muted">Your submissions to this problem will be listed here. They are kept in this browser only.</p>
            ))}
          {left === "ai" && (
            <AskAI
              title="Ask AI about this problem"
              startOpen
              system="You are a patient programming tutor helping a learner with one coding problem. Guide them toward the idea with questions and small hints before giving any full solution, unless they ask for the solution outright. When their code fails, point at the line and the input that breaks it. Keep replies short, use the learner's language, and never claim code passes tests you have not seen."
              context={() => {
                const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
                const result = outcome && !outcome.offline ? `Last submission: ${VERDICT_TEXT[outcome.kind]}, ${outcome.passed}/${outcome.total} tests${outcome.failing ? `; first failure: input ${show(outcome.failing.args, 400)}, expected ${show(outcome.failing.expected, 200)}, ${outcome.failing.error ? `error ${outcome.failing.error}` : `got ${show(outcome.failing.got, 200)}`}` : ""}` : "Not submitted yet.";
                return `Problem: ${problem.title}\n${text(problem.statementHtml)}\n\nThe learner's ${LANG_NAMES[lang]} code:\n${code[lang]}\n\n${result}`;
              }}
              starter="I'm stuck. Can you give me a hint without the full answer?"
            />
          )}
        </div>
      </section>
      <Gutter axis="x" resizes="prev" name="--left" unit="%" initial={41.667} min={24} max={70} id="problem" label="Resize the problem and the code" />

      {/* Right: the editor and its console. */}
      <section aria-label="Your code" className="flex min-h-0 min-w-0 flex-col border-t border-line lg:border-t-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5 sm:px-5">
          <div role="radiogroup" aria-label="Language" className="flex rounded-[2px] bg-sunken p-1" hidden={langs.length < 2}>
            {langs.map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={lang === l}
                onClick={() => chooseLang(l)}
                className={cn("rounded-[5px] px-3 py-1 text-[0.9375rem] font-semibold", lang === l ? "bg-bg text-fg shadow-[0_1px_2px_rgb(0_0_0/0.18)]" : "text-fg-muted hover:text-fg")}
              >
                {LANG_NAMES[l]}
              </button>
            ))}
          </div>
          <RuntimeBadge lang={lang} />
          <div className="ml-auto flex items-center gap-2">
            <Btn size="sm" tone="quiet" onClick={reset} disabled={!!busy}>
              Reset
            </Btn>
            {busy ? (
              <Btn size="sm" onClick={onStop}>
                Stop
              </Btn>
            ) : (
              <Btn size="sm" data-sound="run" onClick={onRun} title={`Run on the examples (${mod}+Enter)`}>
                Run
              </Btn>
            )}
            <Btn size="sm" tone="ink" onClick={onSubmit} disabled={!!busy} title={`Submit (${mod}+Shift+Enter)`}>
              {busy === "submit" ? "Judging…" : "Submit"}
            </Btn>
          </div>
        </div>
        <CodeEditor
          className="min-h-[22rem] flex-1 overflow-hidden lg:min-h-0"
          value={code[lang]}
          onChange={edit}
          lang={lang}
          onRun={onRun}
          onSubmit={onSubmit}
          label={`Your ${LANG_NAMES[lang]} code`}
        />
        <Gutter axis="y" resizes="next" name="--out" unit="px" initial={272} min={88} max={(total) => total - 180} id="problem-console" label="Resize the code and the console" />
        <div className="flex h-[var(--out,17rem)] shrink-0 flex-col border-t border-line bg-bg">
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 sm:px-5">
            <Tabs
              label="Console"
              value={bottom}
              onChange={setBottom}
              tabs={[
                { id: "examples", label: "Examples" },
                { id: "result", label: "Result" },
                ...(problem.growth ? [{ id: "growth" as const, label: "Growth" }] : []),
              ]}
            />
            <span className="hidden text-[0.875rem] text-fg-subtle xl:block">
              <Kbd>{mod}</Kbd> <Kbd>Enter</Kbd> run, <Kbd>{mod}</Kbd> <Kbd>Shift</Kbd> <Kbd>Enter</Kbd> submit
            </span>
          </div>
          <div data-console tabIndex={0} role="group" aria-label="Output" className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5" aria-live="polite">
            {bottom === "examples" && <RunPanel problem={problem} run={run} busy={busy === "run"} />}
            {bottom === "result" && <ResultPanel problem={problem} outcome={outcome} busy={busy === "submit"} growth={growth} onShowGrowth={() => setBottom("growth")} />}
            {bottom === "growth" && <GrowthPanel best={problem.best} growth={growth} busy={busy === "growth"} onMeasure={() => onGrowth()} lang={lang} />}
          </div>
        </div>
      </section>
    </div>
  );
}

function CaseArgs({ params, args }: { params: string[]; args: unknown[] }) {
  return (
    <div className="space-y-0.5">
      {args.map((a, i) => (
        <div key={i} className="break-all">
          <span className="text-fg-subtle">{params[i] ?? `arg${i + 1}`} = </span>
          {show(a, 240)}
        </div>
      ))}
    </div>
  );
}

function Stdout({ lines }: { lines?: string[] }) {
  if (!lines?.length) return null;
  return (
    <pre className="mt-2 max-h-32 overflow-auto rounded bg-sunken p-2 font-mono text-[0.8125rem] leading-snug text-fg-muted">
      {lines.slice(0, 50).join("\n")}
      {lines.length > 50 ? `\n… ${lines.length - 50} more lines` : ""}
    </pre>
  );
}

function RunPanel({ problem, run, busy }: { problem: ProblemView; run: { results?: CaseResult[]; error?: string } | null; busy: boolean }) {
  if (busy) return <p className="text-fg-muted">Running the examples…</p>;
  if (!run) return <p className="text-fg-muted">Run checks your code against the examples only. Print anything you like; it shows here.</p>;
  if (run.error) return <pre className="whitespace-pre-wrap font-mono text-[0.875rem] text-bad">{run.error}</pre>;
  const results = run.results ?? [];
  return (
    <ol className="space-y-3">
      {results.map((r, i) => (
        <li key={i} className="rounded-lg bg-surface p-3 font-mono text-[0.8125rem] leading-relaxed">
          <div className={cn("mb-1.5 font-sans text-[0.9375rem] font-semibold", r.passed ? "text-good" : "text-bad")}>
            Example {i + 1}: {r.passed ? "passed" : r.error ? "error" : "wrong"}
            {r.ms !== undefined && <span className="ml-2 text-fg-subtle">{r.ms.toFixed(1)} ms</span>}
          </div>
          <CaseArgs params={problem.params} args={problem.examples[i].args} />
          <div className="mt-1">
            <span className="text-fg-subtle">expected </span>
            {show(problem.examples[i].expected)}
          </div>
          {r.error ? <div className="mt-1 text-bad">{r.error}</div> : <div><span className="text-fg-subtle">got </span>{show(r.got)}</div>}
          <Stdout lines={r.stdout} />
        </li>
      ))}
    </ol>
  );
}

function ResultPanel({ problem, outcome, busy, growth, onShowGrowth }: { problem: ProblemView; outcome: Outcome | null; busy: boolean; growth: GrowthState | null; onShowGrowth: () => void }) {
  if (busy) return <p className="text-fg-muted">Judging on {problem.examples.length + problem.testCount} tests…</p>;
  if (!outcome) return <p className="text-fg-muted">Submit to run every test. The first one that fails is shown here.</p>;
  const f = outcome.failing;
  const big = f && JSON.stringify(f.args).length > 600;
  return (
    <div>
      <p className={cn("head text-xl", outcome.kind === "accepted" ? "text-good" : "text-bad")}>{outcome.offline ? "Not judged" : VERDICT_TEXT[outcome.kind]}</p>
      {outcome.total > 0 && (
        <p className="mt-1 text-[0.9375rem] text-fg-muted">
          {outcome.kind === "slow"
            ? `The tests did not finish in time. Your code may be too slow for the largest inputs, or stuck in a loop.`
            : `${outcome.passed} of ${outcome.total} tests passed${outcome.kind === "accepted" ? ` in ${Math.round(outcome.ms)} ms of running time.` : "."}`}
        </p>
      )}
      {outcome.error && <pre className="mt-3 whitespace-pre-wrap font-mono text-[0.875rem] text-bad">{outcome.error}</pre>}
      {f && (
        <div className="mt-4 rounded-lg bg-surface p-3 font-mono text-[0.8125rem] leading-relaxed">
          <div className="mb-1.5 font-sans text-[0.9375rem] font-semibold">{f.hidden ? `Hidden test ${f.index - problem.examples.length + 1}` : `Example ${f.index + 1}`}</div>
          {big ? (
            <div className="text-fg-muted">Input: {f.args.map((a, i) => `${problem.params[i] ?? "arg"} = ${sizeOf(a)}`).join(", ")}</div>
          ) : (
            <CaseArgs params={problem.params} args={f.args} />
          )}
          <div className="mt-1">
            <span className="text-fg-subtle">expected </span>
            {show(f.expected)}
          </div>
          {f.error ? <div className="mt-1 text-bad">{f.error}</div> : <div><span className="text-fg-subtle">got </span>{show(f.got)}</div>}
          <Stdout lines={f.stdout} />
        </div>
      )}
      {outcome.kind === "accepted" && problem.growth && growth && (
        <p className="mt-3 text-[0.9375rem] text-fg-muted">
          {!growth.done ? (
            "Measuring how your solution grows…"
          ) : growth.result ? (
            <>
              Growth: <span className="text-fg">{growth.result.cls.label}</span>
              {classOf(problem.best) >= 0 && growth.result.cls.id > classOf(problem.best) ? `, slower than the best known ${problem.best}.` : `, like the best known ${problem.best}.`}
            </>
          ) : (
            "The growth meter could not get a clear reading."
          )}{" "}
          <button type="button" className="link" onClick={onShowGrowth}>
            Details
          </button>
        </p>
      )}
    </div>
  );
}

function GrowthPanel({ best, growth, busy, onMeasure, lang }: { best: string; growth: GrowthState | null; busy: boolean; onMeasure: () => void; lang: CodeLang }) {
  if (!growth)
    return (
      <div>
        <p className="max-w-prose text-fg-muted">
          The meter times your code on inputs that double in size, and works out how fast the time grows. Accepted submissions are measured automatically.
        </p>
        <Btn className="mt-4" size="sm" onClick={onMeasure} disabled={busy}>
          Measure now
        </Btn>
      </div>
    );
  const r = growth.result;
  const bestClass = classOf(best);
  return (
    <div className="grid gap-5 md:grid-cols-[1fr_15rem]">
      <div>
        {!growth.done && <p className="text-fg-muted">Timing at n = {growth.points.at(-1)?.n.toLocaleString() ?? "256"}…</p>}
        {growth.done && r && (
          <>
            <p className="head text-xl">{r.cls.label}</p>
            <p className="mt-1 text-[0.9375rem] text-fg-muted">
              {r.used.length
                ? `Each time n doubled, the time grew about ${r.perDoubling.toFixed(1)}×, which fits ${r.cls.detail}.`
                : `Even the largest input ran in under a millisecond, which fits ${r.cls.detail}.`}
            </p>
            {bestClass >= 0 && (
              <p className={cn("mt-3 text-[0.9375rem]", r.cls.id > bestClass ? "text-bad" : "text-good")}>
                {r.cls.id > bestClass
                  ? `The best known solution is ${best} (${CLASSES[bestClass].label}). Yours grows faster, so very large inputs will be slow.`
                  : `The best known solution is ${best}, in the same class as yours.`}
              </p>
            )}
          </>
        )}
        {growth.done && !r && <p className="text-fg-muted">Not enough timings rose above the noise to say. Try again, or try the other language.</p>}
        {growth.note && <p className="mt-2 text-[0.875rem] text-fg-subtle">{growth.note}</p>}
        <p className="mt-3 text-[0.8125rem] text-fg-subtle">
          Browser timings are rough{lang === "python" ? ", and Python here runs inside WebAssembly" : ""}. The meter can tell linear from quadratic, but not O(n) from O(n log n).
        </p>
      </div>
      <GrowthChart points={growth.points} />
    </div>
  );
}

/** Time against n on log scales: a straight line whose slope is the growth exponent. */
function GrowthChart({ points }: { points: Point[] }) {
  const W = 240;
  const H = 150;
  const pad = 26;
  const pts = points.filter((p) => p.ms > 0);
  if (pts.length < 2) return <div className="hidden md:block" />;
  const lx = pts.map((p) => Math.log2(p.n));
  const ly = pts.map((p) => Math.log2(Math.max(p.ms, 0.01)));
  const [x0, x1] = [Math.min(...lx), Math.max(...lx)];
  const [y0, y1] = [Math.min(...ly), Math.max(...ly, Math.min(...ly) + 1)];
  const X = (v: number) => pad + ((v - x0) / Math.max(1e-9, x1 - x0)) * (W - pad - 8);
  const Y = (v: number) => H - pad - ((v - y0) / Math.max(1e-9, y1 - y0)) * (H - pad - 10);
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Running time against input size, both on log scales">
        <line x1={pad} y1={H - pad} x2={W - 8} y2={H - pad} stroke="var(--line-strong)" />
        <line x1={pad} y1={10} x2={pad} y2={H - pad} stroke="var(--line-strong)" />
        <polyline fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" points={pts.map((p, i) => `${X(lx[i])},${Y(ly[i])}`).join(" ")} />
        {pts.map((p, i) => (
          <circle key={p.n} cx={X(lx[i])} cy={Y(ly[i])} r={2.6} fill="var(--accent)">
            <title>{`n = ${p.n.toLocaleString()}: ${p.ms.toFixed(2)} ms`}</title>
          </circle>
        ))}
        <text x={W - 8} y={H - 8} textAnchor="end" fontSize={10} fill="var(--fg-subtle)">
          n (log)
        </text>
        <text x={4} y={12} fontSize={10} fill="var(--fg-subtle)">
          ms
        </text>
        <text x={pad} y={H - 8} fontSize={10} fill="var(--fg-subtle)">
          {pts[0].n.toLocaleString()}
        </text>
      </svg>
      <figcaption className="text-[0.8125rem] text-fg-subtle">
        {pts.length} sizes, {pts[0].n.toLocaleString()} to {pts.at(-1)!.n.toLocaleString()}; slowest {pts.at(-1)!.ms.toFixed(1)} ms
      </figcaption>
    </figure>
  );
}
