"use client";

import { useMemo, useRef, useState } from "react";
import { CheckIcon, CloseIcon, ReplayIcon } from "@/components/icons";
import { bookStyle } from "@/lib/format";
import { saveResult, useProgress } from "@/lib/lab/progress";
import { shuffled } from "@/lib/lab/shuffle";
import { rich } from "@/lib/lab/text";
import type { Quiz } from "@/lib/lab/types";
import { cn } from "@/lib/utils";
import { useKeys } from "../use-keys";
import { ExerciseHead, type NextExercise, NextLink, SeeStep, type StepLinks } from "./shared";

const LETTERS = "ABCD";

export function QuizGame({ exercise, links, next, accent }: { exercise: Quiz; links: StepLinks; next: NextExercise; accent: string }) {
  const [round, setRound] = useState(0);
  const questions = useMemo(
    () =>
      (round ? shuffled(exercise.questions, `${exercise.id}${round}`) : exercise.questions).map((q, i) => ({
        ...q,
        options: shuffled(q.options.map((text, k) => ({ text, right: k === q.answer })), `${exercise.id}${i}${round}`),
      })),
    [exercise, round],
  );
  const [picks, setPicks] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const saved = useProgress().practice[exercise.id];
  const top = useRef<HTMLDivElement>(null);

  const total = questions.length;
  const question = questions[at];
  const picked = picks[at];
  const right = (i: number) => questions[i].options[picks[i]]?.right;
  const score = picks.filter((_, i) => right(i)).length;

  const pick = (k: number) => {
    if (!question || picked !== undefined || k >= question.options.length) return;
    setPicks([...picks, k]);
  };
  const advance = () => {
    if (picked === undefined) return;
    if (at === total - 1) saveResult(exercise.id, { solved: score === total, score, of: total });
    setAt(at + 1);
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start" });
  };
  const retry = () => {
    setRound(round + 1);
    setPicks([]);
    setAt(0);
  };

  useKeys({
    ...Object.fromEntries([0, 1, 2, 3].flatMap((k) => [[LETTERS[k].toLowerCase(), () => pick(k)], [String(k + 1), () => pick(k)]])),
    ArrowRight: advance,
    Enter: advance,
  });

  return (
    <div ref={top} className="lab-tones mx-auto max-w-[52rem] scroll-mt-32 px-5 pb-24 pt-10 sm:px-8 sm:pt-14" style={bookStyle(accent)}>
      <ExerciseHead exercise={exercise} right={saved?.best !== undefined ? <span>Best {saved.best} of {saved.of}</span> : undefined} />

      <ol className="mt-8 flex gap-1.5" aria-hidden>
        {questions.map((_, i) => (
          <li key={i} className={cn("h-1.5 flex-1 rounded-[2px]", picks[i] === undefined ? "bg-line-strong" : right(i) ? "bg-[var(--lab-good)]" : "bg-[var(--lab-bad)]")} />
        ))}
      </ol>

      {question ? (
        <div key={`${round}-${at}`} className="lab-swap mt-10">
          <p className="font-semibold tabular-nums text-fg-subtle">
            Question {at + 1} of {total}
          </p>
          <h2 className="head mt-2 text-[clamp(1.6rem,3.6vw,2.3rem)] text-pretty">{rich(question.q)}</h2>
          <ol className="mt-7">
            {question.options.map((option, k) => {
              const state = picked === undefined ? "open" : option.right ? "right" : k === picked ? "wrong" : "rest";
              return (
                <li key={option.text} className="border-t border-line last:border-b">
                  <button
                    type="button"
                    onClick={() => pick(k)}
                    disabled={picked !== undefined}
                    className={cn("flex w-full items-start gap-4 px-1 py-4 text-left text-lg leading-snug", state === "open" && "row-link", state === "rest" && "text-fg-subtle")}
                  >
                    <span
                      className={cn(
                        "grid size-7 shrink-0 place-items-center rounded-[6px] text-[0.9375rem] font-semibold",
                        state === "right" ? "bg-good text-bg" : state === "wrong" ? "bg-bad text-bg" : "bg-sunken",
                      )}
                    >
                      {state === "right" ? <CheckIcon width={13} height={13} strokeWidth={3} /> : state === "wrong" ? <CloseIcon width={12} height={12} strokeWidth={3} /> : LETTERS[k]}
                    </span>
                    <span className="flex-1">{rich(option.text)}</span>
                    {state === "right" && <span className="sr-only">Correct answer</span>}
                    {state === "wrong" && <span className="sr-only">Your answer, not correct</span>}
                  </button>
                </li>
              );
            })}
          </ol>
          {picked !== undefined && (
            <div className="lab-swap mt-7" role="status">
              <p className="lab-prose max-w-2xl">
                <strong>{right(at) ? "Yes. " : "Not quite. "}</strong>
                {rich(question.why)}
              </p>
              <SeeStep link={links[question.see]} className="mt-6 max-w-2xl" />
              <button type="button" autoFocus onClick={advance} className="btn-ink mt-7">
                {at === total - 1 ? "See your score" : "Next question"}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="lab-swap mt-10">
          <p className="display text-[clamp(2.25rem,5vw,4rem)]">
            {score} of {total} right
          </p>
          <p className="lab-prose mt-3">{score === total ? "Full marks. This part of the course is yours." : score >= total / 2 ? "Good. The ones below are worth another look." : "Worth going back over this part of the course. Each miss links to the step that explains it."}</p>
          <ol className="mt-8 border-t border-line">
            {questions.map((q, i) => (
              <li key={q.q} className="flex items-start gap-4 border-b border-line py-4">
                <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] text-bg", right(i) ? "bg-[var(--lab-good)]" : "bg-[var(--lab-bad)]")}>
                  {right(i) ? <CheckIcon width={11} height={11} strokeWidth={3} /> : <CloseIcon width={10} height={10} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  {rich(q.q)}
                  {!right(i) && (
                    <a href={links[q.see]?.href} className="link mt-1 block w-fit text-fg-muted">
                      {links[q.see]?.lesson}: {links[q.see]?.step}
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={retry} className={"btn"}>
              <ReplayIcon width={14} height={14} /> Again
            </button>
            <div className="flex min-w-0 max-w-sm flex-1">
              <NextLink next={next} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
