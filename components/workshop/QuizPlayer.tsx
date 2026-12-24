"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "@/components/icons";
import { recordAnswers, recordQuiz } from "@/lib/workshop/progress";
import type { QuizView } from "@/lib/workshop/types";
import { cn } from "@/lib/utils";
import { Btn } from "./ui";

export type PlayQuestion = QuizView["questions"][number] & { quiz: string };

type Phase = "start" | "asking" | "report";
type Mode = "practice" | "exam";

const shuffle = <T,>(xs: T[]) => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

/**
 * A quiz in two modes. Practice shows the answer after each question. Exam
 * hides answers until the end, runs a countdown (a minute a question) and
 * lets you move freely between questions.
 */
export function QuizPlayer({ id, title, questions, startMode = "practice" }: { /** Scores are kept under this id. Leave it out to keep none. */ id?: string; title: string; questions: PlayQuestion[]; startMode?: Mode }) {
  const [phase, setPhase] = useState<Phase>("start");
  const [mode, setMode] = useState<Mode>(startMode);
  const [mixed, setMixed] = useState(false);
  const [order, setOrder] = useState<PlayQuestion[]>(questions);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [locked, setLocked] = useState<Record<number, boolean>>({});
  const [startedAt, setStartedAt] = useState(0);
  const [left, setLeft] = useState(0);
  const [took, setTook] = useState(0);
  // The clock can hand the paper in between renders, so it reads the answers from here.
  const answers = useRef(picked);
  answers.current = picked;
  const sequence = useRef(order);
  sequence.current = order;

  const begin = (qs: PlayQuestion[] = questions) => {
    setOrder(mixed ? shuffle(qs) : qs);
    setAt(0);
    setPicked({});
    setLocked({});
    setStartedAt(Date.now());
    setLeft(qs.length * 60);
    setPhase("asking");
  };

  const finish = () => {
    const right: string[] = [];
    const wrong: string[] = [];
    sequence.current.forEach((q, k) => (answers.current[k] === q.answer ? right : wrong).push(`${q.quiz}:${q.id}`));
    recordAnswers(right, wrong);
    // Retrying only the misses is practice, not a new score for the whole quiz.
    if (id && sequence.current.length === questions.length) recordQuiz(id, right.length, questions.length, mode === "exam");
    setTook(Math.round((Date.now() - startedAt) / 1000));
    setPhase("report");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // The exam clock. Time running out hands the paper in.
  useEffect(() => {
    if (phase !== "asking" || mode !== "exam") return;
    if (left <= 0) {
      finish();
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode, left]);

  // Each new question takes the focus, so Enter never lands on an option or button of the last one.
  const question = useRef<HTMLDivElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (phase === "asking") question.current?.focus({ preventScroll: true });
  }, [phase, at]);

  const q = order[at];
  const choose = (k: number) => {
    if (mode === "practice" && locked[at]) return;
    setPicked((p) => ({ ...p, [at]: k }));
    if (mode === "practice") setLocked((l) => ({ ...l, [at]: true }));
  };
  const next = () => (at < order.length - 1 ? setAt(at + 1) : finish());

  useEffect(() => {
    if (phase !== "asking") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= q.options.length) {
        choose(n - 1);
        choices.current?.querySelectorAll<HTMLElement>("[role=radio]")[n - 1]?.focus({ preventScroll: true });
      }
      else if (e.key === "Enter" && picked[at] !== undefined) {
        // A focused button or link handles Enter itself, except an answer that is settled.
        const focused = (e.target as HTMLElement).closest("button, a");
        const settled = focused?.getAttribute("role") === "radio" && (mode === "practice" || focused.getAttribute("aria-checked") === "true");
        if (focused && !settled) return;
        e.preventDefault();
        next();
      }
      else if (e.key === "ArrowLeft" && mode === "exam" && at > 0) setAt(at - 1);
      else if (e.key === "ArrowRight" && mode === "exam" && at < order.length - 1) setAt(at + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const score = useMemo(() => order.reduce((n, x, k) => n + (picked[k] === x.answer ? 1 : 0), 0), [order, picked]);

  if (phase === "start") {
    return (
      <div className="max-w-2xl">
        <p className="text-lg text-fg-muted">
          {questions.length} questions. Choose how to take it:
        </p>
        <div role="radiogroup" aria-label="Mode" className="mt-6 grid gap-3 sm:grid-cols-2">
          {(
            [
              ["practice", "Practice", "See the answer and why after every question."],
              ["exam", "Timed exam", `${questions.length} minutes. Answers at the end. Move freely between questions.`],
            ] as const
          ).map(([m, name, about]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn("rounded-xl border p-5 text-left transition-colors", mode === m ? "border-fg bg-surface" : "border-line-strong hover:bg-surface")}
            >
              <span className="font-medium">{name}</span>
              <span className="mt-1 block text-[0.9rem] text-fg-muted">{about}</span>
            </button>
          ))}
        </div>
        <label className="mt-5 flex items-center gap-3 text-[0.95rem]">
          <input type="checkbox" checked={mixed} onChange={(e) => setMixed(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Shuffle the questions
        </label>
        <Btn tone="ink" className="mt-8" onClick={() => begin()}>
          Start
        </Btn>
      </div>
    );
  }

  if (phase === "report") {
    const byChapter = new Map<string, { title: string; href: string; right: number; of: number }>();
    order.forEach((x, k) => {
      const row = byChapter.get(x.seeHref) ?? { title: x.seeTitle, href: x.seeHref, right: 0, of: 0 };
      row.of++;
      if (picked[k] === x.answer) row.right++;
      byChapter.set(x.seeHref, row);
    });
    const misses = order.map((x, k) => ({ x, k })).filter(({ x, k }) => picked[k] !== x.answer);
    const pct = Math.round((100 * score) / order.length);
    return (
      <div>
        <p className="label text-fg-subtle">{mode === "exam" ? "Exam" : "Practice"} result</p>
        <p className="display mt-3 text-[clamp(3rem,8vw,6rem)]">
          {score} <span className="text-fg-subtle">/ {order.length}</span>
        </p>
        <p className="mt-2 text-lg text-fg-muted">
          {pct}% in {clock(took)}.{" "}
          {pct >= 90 ? "Excellent." : pct >= 70 ? "Solid. Read up on the chapters below to close the gaps." : "Worth another pass through the chapters below, then try again."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {misses.length > 0 && (
            <Btn tone="ink" onClick={() => begin(misses.map(({ x }) => x))}>
              Retry the {misses.length} you missed
            </Btn>
          )}
          <Btn onClick={() => setPhase("start")}>Take it again</Btn>
        </div>
        <h2 className="label mt-14 text-fg-subtle">By chapter</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {[...byChapter.values()].map((r) => (
            <li key={r.href} className="flex items-center justify-between gap-4 py-3">
              <Link href={r.href} className="hover:underline">
                {r.title}
              </Link>
              <span className={cn("tabular-nums", r.right === r.of ? "text-[#3f9a5b]" : "text-accent")}>
                {r.right} / {r.of}
              </span>
            </li>
          ))}
        </ul>
        {misses.length > 0 && (
          <>
            <h2 className="label mt-14 text-fg-subtle">What you missed</h2>
            <ol className="mt-4 space-y-6">
              {misses.map(({ x, k }) => (
                <li key={k} className="rounded-xl border border-line p-5">
                  <div className="prose prose-tight" dangerouslySetInnerHTML={{ __html: x.q }} />
                  <p className="mt-3 text-[0.92rem]">
                    <span className="text-accent">Your answer: </span>
                    <span dangerouslySetInnerHTML={{ __html: picked[k] === undefined ? "none" : x.options[picked[k]] }} />
                  </p>
                  <p className="mt-1 text-[0.92rem]">
                    <span className="text-[#3f9a5b]">Right answer: </span>
                    <span dangerouslySetInnerHTML={{ __html: x.options[x.answer] }} />
                  </p>
                  <div className="prose prose-tight mt-3 text-fg-muted" dangerouslySetInnerHTML={{ __html: x.explain }} />
                  <Link href={x.seeHref} className="mt-3 inline-flex items-center gap-1 text-[0.9rem] hover:underline">
                    {x.seeTitle} <ArrowUpRight className="size-3.5" />
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    );
  }

  const chosen = picked[at];
  const showAnswer = mode === "practice" && locked[at];
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4">
          <p className="label text-fg-subtle">
            {title} · Question {at + 1} of {order.length}
          </p>
          {mode === "exam" && (
            <p className={cn("label tabular-nums", left < 60 ? "text-accent" : "text-fg-subtle")} role="timer" aria-label="Time left">
              {clock(left)} left
            </p>
          )}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-sunken" aria-hidden>
          <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${(100 * (at + 1)) / order.length}%` }} />
        </div>
        <div ref={question} tabIndex={-1} className="prose prose-tight mt-8 text-[1.1rem] outline-none" dangerouslySetInnerHTML={{ __html: q.q }} />
        <div ref={choices} role="radiogroup" aria-label="Answers" className="mt-6 grid gap-3">
          {q.options.map((o, k) => {
            const right = showAnswer && k === q.answer;
            const wrong = showAnswer && k === chosen && k !== q.answer;
            return (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={chosen === k}
                onClick={() => choose(k)}
                className={cn(
                  "flex items-start gap-4 rounded-xl border p-4 text-left transition-colors",
                  right ? "border-[#3f9a5b] bg-[#3f9a5b]/10" : wrong ? "border-accent bg-accent/10" : chosen === k ? "border-fg bg-surface" : "border-line-strong hover:bg-surface",
                )}
              >
                <span className="label mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border border-line-strong">{k + 1}</span>
                <span className="min-w-0 [&_code]:text-[0.9em]" dangerouslySetInnerHTML={{ __html: o }} />
              </button>
            );
          })}
        </div>
        {showAnswer && (
          <div className="mt-6 rounded-xl border border-line bg-surface p-5" role="status">
            <p className={cn("font-medium", chosen === q.answer ? "text-[#3f9a5b]" : "text-accent")}>{chosen === q.answer ? "Right." : "Not quite."}</p>
            <div className="prose prose-tight mt-2" dangerouslySetInnerHTML={{ __html: q.explain }} />
            <Link href={q.seeHref} className="mt-3 inline-flex items-center gap-1 text-[0.9rem] hover:underline">
              Read more: {q.seeTitle} <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        )}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {mode === "exam" && (
            <Btn onClick={() => setAt(at - 1)} disabled={at === 0}>
              Previous
            </Btn>
          )}
          <Btn tone="ink" onClick={next} disabled={chosen === undefined && mode === "practice"}>
            {at < order.length - 1 ? "Next" : "Finish"}
          </Btn>
          {mode === "exam" && (
            <Btn tone="quiet" onClick={() => window.confirm(`Hand in now? ${order.length - Object.keys(picked).length} questions are unanswered.`) && finish()}>
              Hand in
            </Btn>
          )}
          <span className="text-[0.8rem] text-fg-subtle">Keys: 1–{q.options.length} to answer, Enter for next.</span>
        </div>
      </div>
      {mode === "exam" && (
        <aside aria-label="Questions" className="lg:pt-8">
          <p className="label text-fg-subtle">Jump to</p>
          <div className="mt-3 grid grid-cols-6 gap-1.5">
            {order.map((_, k) => (
              <button
                key={k}
                type="button"
                onClick={() => setAt(k)}
                aria-label={`Question ${k + 1}${picked[k] !== undefined ? ", answered" : ""}`}
                aria-current={k === at ? "step" : undefined}
                className={cn("grid h-8 place-items-center rounded-md border font-mono text-[0.75rem]", k === at ? "border-fg" : "border-line", picked[k] !== undefined ? "bg-ink text-on-ink" : "hover:bg-surface")}
              >
                {k + 1}
              </button>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
