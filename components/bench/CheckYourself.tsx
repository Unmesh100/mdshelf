"use client";

import { useState } from "react";
import { recordLesson, useWorkshop } from "@/lib/workshop/progress";
import { cn } from "@/lib/utils";

export type CheckQuestion = { id: string; q: string; options: string[]; answer: number; explain: string };

/** The questions at the end of a lesson. Each one answers back at once, and the first try is what counts. */
export function CheckYourself({ lesson, questions }: { lesson: string; questions: CheckQuestion[] }) {
  const [picked, setPicked] = useState<Record<string, number>>({});
  const before = useWorkshop().lessons[lesson];
  const done = questions.every((q) => picked[q.id] !== undefined);
  const right = questions.filter((q) => picked[q.id] === q.answer).length;
  const choose = (q: CheckQuestion, k: number) => {
    if (picked[q.id] !== undefined) return;
    const next = { ...picked, [q.id]: k };
    setPicked(next);
    if (questions.every((x) => next[x.id] !== undefined)) recordLesson(lesson, questions.filter((x) => next[x.id] === x.answer).length, questions.length);
  };
  return (
    <div>
      <ol className="space-y-10">
        {questions.map((q, n) => {
          const mine = picked[q.id];
          return (
            <li key={q.id}>
              <div className="flex gap-3 text-lg font-semibold">
                <span className="tabular-nums text-fg-subtle">{n + 1}</span>
                <span dangerouslySetInnerHTML={{ __html: q.q }} />
              </div>
              <div role="radiogroup" aria-label={`Answers to question ${n + 1}`} className="mt-3 grid gap-2">
                {q.options.map((o, k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={mine === k}
                    aria-disabled={mine !== undefined}
                    onClick={() => choose(q, k)}
                    className={cn(
                      "rounded-lg px-4 py-3 text-left",
                      mine === undefined
                        ? "shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-surface"
                        : k === q.answer
                          ? "bg-good/12 shadow-[inset_0_0_0_2px_var(--good)]"
                          : k === mine
                            ? "bg-bad/10 shadow-[inset_0_0_0_2px_var(--bad)]"
                            : "text-fg-subtle shadow-[inset_0_0_0_1px_var(--line)]",
                    )}
                  >
                    <span dangerouslySetInnerHTML={{ __html: o }} />
                  </button>
                ))}
              </div>
              <div role="status">
                {mine !== undefined && (
                  <p className="mt-3">
                    <b className={cn("font-semibold", mine === q.answer ? "text-good" : "text-bad")}>{mine === q.answer ? "Right." : "Not quite."}</b> <span dangerouslySetInnerHTML={{ __html: q.explain }} />
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {(done || before) && (
        <p className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-5">
          <span className="font-semibold">{done ? `${right} of ${questions.length} right.` : `You had ${before.right} of ${before.of} right last time.`}</span>
          {done && (
            <button type="button" className="link" onClick={() => setPicked({})}>
              Answer them again
            </button>
          )}
        </p>
      )}
    </div>
  );
}
