"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { CheckIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import { QuizPlayer, type PlayQuestion } from "./QuizPlayer";
import { Btn } from "./ui";

type Q = PlayQuestion & { book: string };

/** A choice that is on: a heavier outline, so the one solid button on the page is the one that starts. */
const PICKED = "!shadow-[inset_0_0_0_2px_var(--fg)]";

/** Builds a mock exam from chosen books, or a review of past mistakes, then plays it. */
export function QuizPicker({ questions, books, kind }: { questions: Q[]; books: { slug: string; short: string }[]; kind: "mock" | "review" }) {
  const [chosen, setChosen] = useState<string[]>(books.map((b) => b.slug));
  const [count, setCount] = useState(20);
  const [paper, setPaper] = useState<Q[] | null>(null);
  const [round, setRound] = useState(0);
  const pool = useMemo(() => questions.filter((q) => chosen.includes(q.book)), [questions, chosen]);
  // Saved mistakes exist only in the browser; the server-built page shows nothing until they load.
  const saved = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem("workshop-mistakes") ?? "[]",
    () => null,
  );

  if (kind === "review" && !paper) {
    if (saved === null) return null;
    let wrong = new Set<string>();
    try {
      wrong = new Set(JSON.parse(saved) as string[]);
    } catch {
      // Damaged storage: treat as no mistakes.
    }
    const due = questions.filter((q) => wrong.has(`${q.quiz}:${q.id}`));
    return due.length ? (
      <div>
        <p className="text-lg text-fg-muted">
          {due.length} question{due.length === 1 ? "" : "s"} you answered wrongly and have not yet got right. Answer one rightly and it leaves this list.
        </p>
        <Btn tone="ink" className="mt-6" onClick={() => setPaper(due)}>
          Review them
        </Btn>
      </div>
    ) : (
      <p className="text-lg text-fg-muted">Nothing to review. Questions you get wrong in any quiz will collect here.</p>
    );
  }

  if (paper) return <QuizPlayer key={round} id={kind === "mock" ? "mock-exam" : undefined} title={kind === "mock" ? "Mock exam" : "Review"} questions={paper} startMode={kind === "mock" ? "exam" : "practice"} />;

  const draw = () => {
    // A fair draw: shuffle the pool and keep the first `count`.
    const xs = [...pool];
    for (let i = xs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [xs[i], xs[j]] = [xs[j], xs[i]];
    }
    setPaper(xs.slice(0, Math.min(count, xs.length)));
    setRound((r) => r + 1);
  };

  return (
    <div className="max-w-2xl">
      <fieldset>
        <legend className="head text-xl">Books</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {books.map((b) => {
            const on = chosen.includes(b.slug);
            return (
              <button
                key={b.slug}
                type="button"
                aria-pressed={on}
                onClick={() => setChosen((c) => (on ? c.filter((x) => x !== b.slug) : [...c, b.slug]))}
                className={cn("btn", on && PICKED)}
              >
                {on && <CheckIcon width={16} height={16} strokeWidth={2.5} />}
                {b.short}
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="mt-8">
        <legend className="head text-xl">Questions</legend>
        <div className="mt-3 flex gap-2">
          {[10, 20, 30, 40].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={count === n}
              onClick={() => setCount(n)}
              className={cn("btn min-w-14", count === n && PICKED)}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="mt-8 text-lg text-fg-muted">
        {Math.min(count, pool.length)} questions drawn from {pool.length}, one minute each, answers at the end.
      </p>
      <Btn tone="ink" className="mt-5" onClick={draw} disabled={!pool.length}>
        Start the exam
      </Btn>
    </div>
  );
}
