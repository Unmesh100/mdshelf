"use client";

import { useEffect, useRef, useState } from "react";
import { ReplayIcon } from "@/components/icons";
import { bookStyle } from "@/lib/format";
import { drills } from "@/lib/lab/content/drills";
import { type Judgement, judge, parseEstimate, short } from "@/lib/lab/numbers";
import { saveResult, useProgress } from "@/lib/lab/progress";
import { rich } from "@/lib/lab/text";
import type { Drill, DrillQuestion } from "@/lib/lab/types";
import { cn } from "@/lib/utils";
import { ExerciseHead, type NextExercise, NextLink, SeeStep, type StepLinks } from "./shared";

type Answer = { guess: number; verdict: Judgement };
const TONE = { "spot-on": "text-[var(--lab-good)]", close: "text-[var(--lab-warn)]", off: "text-[var(--lab-bad)]" };

/** The drill is looked up here rather than passed in: its questions come from a function. */
export function DrillGame({ id, links, next, accent }: { id: string; links: StepLinks; next: NextExercise; accent: string }) {
  const drill = drills.find((d) => d.id === id) as Drill;
  const [questions, setQuestions] = useState<DrillQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [at, setAt] = useState(0);
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const best = useProgress().practice[id];

  // Numbers are random, so they are only drawn in the browser.
  useEffect(() => setQuestions(drill.round()), [drill]);

  const question = questions?.[at];
  const answer = answers[at];
  const over = !!questions && at >= questions.length;
  const score = answers.filter((a) => a.verdict.level !== "off").length;

  useEffect(() => {
    if (answer) forward.current?.focus({ preventScroll: true });
    else if (at > 0) input.current?.focus({ preventScroll: true });
  }, [at, answer]);

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question || answer) return;
    const guess = parseEstimate(text);
    setBad(guess === null);
    if (guess !== null) setAnswers([...answers, { guess, verdict: judge(guess, question.answer, question.within) }]);
  };
  const advance = () => {
    if (!questions) return;
    if (at === questions.length - 1) saveResult(id, { solved: score === questions.length, score, of: questions.length });
    setAt(at + 1);
    setText("");
    setBad(false);
  };
  const restart = () => {
    setQuestions(drill.round());
    setAnswers([]);
    setAt(0);
    setText("");
  };

  return (
    <div className="lab-tones mx-auto grid max-w-[78rem] gap-x-16 gap-y-12 px-5 pb-24 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[1fr_20rem]" style={bookStyle(accent)}>
      <div className="min-w-0">
        <ExerciseHead exercise={drill} right={best?.best !== undefined ? <span>Best {best.best} of {best.of}</span> : undefined} />
        <p className="lab-prose mt-4 max-w-xl">{drill.blurb}</p>

        <ol className="mt-8 flex gap-1.5" aria-hidden>
          {(questions ?? Array.from({ length: 5 })).map((_, i) => (
            <li key={i} className={cn("h-1.5 flex-1 rounded-[2px]", !answers[i] ? "bg-line-strong" : answers[i].verdict.level === "off" ? "bg-[var(--lab-bad)]" : "bg-[var(--lab-good)]")} />
          ))}
        </ol>

        {!questions ? (
          <div className="h-80" />
        ) : over ? (
          <div className="lab-swap mt-10">
            <p className="display text-[clamp(2.25rem,5vw,4rem)]">
              {score} of {questions.length} in range
            </p>
            <p className="lab-prose mt-3">{score === questions.length ? "Every one within range. That is all an estimate has to do." : score >= 3 ? "Most of them within range. Look at the ones that slipped, then try fresh numbers." : "The method matters more than the numbers. Read the workings below and go again."}</p>
            <ol className="mt-8 border-t border-line">
              {questions.map((q, i) => (
                <li key={q.text} className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[1fr_auto]">
                  <span className="leading-snug">{rich(q.text)}</span>
                  <span className={cn("font-semibold sm:text-right", TONE[answers[i].verdict.level])}>{answers[i].verdict.text}</span>
                  <span className="text-fg-subtle">
                    You said {short(answers[i].guess)}. About {short(q.answer)} {q.unit}.
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={restart} className={"btn"}>
                <ReplayIcon width={14} height={14} /> New numbers
              </button>
              <div className="flex min-w-0 max-w-sm flex-1">
                <NextLink next={next} />
              </div>
            </div>
            <SeeStep link={links[drill.see]} className="mt-8 max-w-xl" />
          </div>
        ) : (
          question && (
            <div key={at} className="lab-swap mt-10">
              <p className="font-semibold tabular-nums text-fg-subtle">
                Question {at + 1} of {questions.length}
              </p>
              <p className="head mt-2 max-w-2xl text-[clamp(1.6rem,3.4vw,2.2rem)] text-pretty">{rich(question.text)}</p>
              <form onSubmit={check} className="mt-8 flex max-w-xl flex-wrap items-center gap-3">
                <label className={cn("flex h-14 min-w-0 flex-1 items-center gap-3 rounded-[7px] px-4", bad ? "shadow-[inset_0_0_0_2px_var(--bad)]" : "shadow-[inset_0_0_0_1px_var(--line-strong)] focus-within:shadow-[inset_0_0_0_2px_var(--accent)]")}>
                  <span className="sr-only">Your estimate in {question.unit}</span>
                  <input
                    ref={input}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setBad(false);
                    }}
                    readOnly={!!answer}
                    placeholder="2.3k"
                    autoComplete="off"
                    enterKeyHint="done"
                    aria-invalid={bad}
                    className="min-w-0 flex-1 head bg-transparent text-xl tabular-nums outline-none placeholder:font-normal placeholder:text-fg-subtle focus-visible:outline-none"
                  />
                  <span className="shrink-0 text-fg-subtle">{question.unit}</span>
                </label>
                {!answer && (
                  <button type="submit" className="btn-ink h-14">
                    Check
                  </button>
                )}
              </form>
              <p className={cn("mt-3", bad ? "text-bad" : "text-fg-subtle")} role={bad ? "alert" : undefined}>
                {bad ? "Type a number, like 2300, 2.3k or 1.5M." : "Round hard. 2300, 2.3k and 1.5M all work."}
              </p>
              {answer && (
                <div className="lab-swap mt-8 max-w-2xl border-t border-line pt-6" role="status">
                  <p className={cn("head text-[1.4375rem]", TONE[answer.verdict.level])}>{answer.verdict.text}</p>
                  <p className="mt-3 text-fg-muted">
                    About{" "}
                    <strong className="font-semibold text-fg">
                      {short(question.answer)} {question.unit}
                    </strong>
                    .
                  </p>
                  <ol className="mt-4 space-y-1.5 rounded-lg bg-surface p-4 font-mono text-[0.875rem] leading-relaxed text-fg-muted">
                    {question.working.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                  <button ref={forward} type="button" onClick={advance} className="btn-ink mt-7">
                    {at === questions.length - 1 ? "See your score" : "Next question"}
                  </button>
                </div>
              )}
            </div>
          )
        )}
      </div>

      <aside className="lg:pt-10">
        <h2 className="head text-xl">Handy numbers</h2>
        <ul className="mt-3 border-t border-line">
          {drill.handy.map((h) => (
            <li key={h} className="border-b border-line py-2.5 leading-snug text-fg-muted">
              {rich(h)}
            </li>
          ))}
        </ul>
        <div className="mt-6 rounded-lg bg-surface p-4">
          <p className="font-semibold">Rule of thumb</p>
          <p className="lab-prose mt-1">{rich(drill.rule)}</p>
        </div>
      </aside>
    </div>
  );
}
