"use client";

import Link from "next/link";
import { followPath, tickStep, useWorkshop, type WorkshopProgress } from "@/lib/workshop/progress";
import type { Path, PathStep } from "@/lib/workshop/paths";
import { cn } from "@/lib/utils";
import { CheckIcon } from "@/components/icons";
import { Btn, Meter } from "./ui";

const LABEL = { chapter: "Read", animation: "Watch", problem: "Solve", lab: "Build", quiz: "Quiz", interview: "Interview", board: "Sketch" } as const;

/** Whether a step is done, from saved progress, or ticked by hand where progress cannot tell. */
export function stepDone(path: string, k: number, s: PathStep, p: WorkshopProgress): boolean {
  if (p.ticks.includes(`${path}:${k}`)) return true;
  switch (s.kind) {
    case "chapter":
      return !!p.reads[s.ref];
    case "animation":
      return !!p.animations[s.ref]?.seen;
    case "problem":
      return !!p.problems[s.ref]?.solved;
    case "lab":
      return Object.values(p.labs[s.ref] ?? {}).reduce((n, c) => n + c.passed.length, 0) >= (s.total ?? Infinity);
    case "quiz": {
      const q = p.quizzes[s.ref];
      return !!q && q.best / q.of >= 0.7;
    }
    case "interview":
      return !!p.interviews[s.ref];
    default:
      return false;
  }
}

export function pathProgress(path: Path, p: WorkshopProgress) {
  let k = 0;
  let done = 0;
  for (const m of path.milestones) for (const s of m.steps) if (stepDone(path.id, k++, s, p)) done++;
  return { done, total: k };
}

export function PathBar({ path }: { path: Path }) {
  const p = useWorkshop();
  const { done, total } = pathProgress(path, p);
  return <Meter done={done} total={total} unit="steps" />;
}

export function PathView({ path }: { path: Path }) {
  const p = useWorkshop();
  const following = p.paths.includes(path.id);
  const { done, total } = pathProgress(path, p);
  let k = 0;
  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <ol className="space-y-12">
        {path.milestones.map((m, mi) => {
          const start = k;
          const rows = m.steps.map((s) => ({ s, k: k++ }));
          const mDone = rows.filter(({ s, k }) => stepDone(path.id, k, s, p)).length;
          return (
            <li key={mi}>
              <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
                <h2 className="display text-2xl">{m.title}</h2>
                <span className="tabular-nums text-fg-subtle" data-start={start}>
                  {mDone} of {rows.length}
                </span>
              </div>
              <ol className="divide-y divide-line">
                {rows.map(({ s, k }) => {
                  const isDone = stepDone(path.id, k, s, p);
                  const auto = s.kind !== "board";
                  return (
                    <li key={k} className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => tickStep(`${path.id}:${k}`, !p.ticks.includes(`${path.id}:${k}`))}
                        aria-pressed={isDone}
                        title={auto ? "Ticks itself when you finish it. Click to tick it by hand." : "Tick it when you have done it."}
                        aria-label={`${isDone ? "Done" : "Not done"}: ${s.title}`}
                        className={cn("relative grid size-6 shrink-0 place-items-center rounded-[5px] transition-colors after:absolute after:-inset-2.5", isDone ? "bg-good text-bg" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)] hover:shadow-[inset_0_0_0_1.5px_var(--fg)]")}
                      >
                        {isDone && <CheckIcon width={14} height={14} strokeWidth={3} />}
                      </button>
                      <span className="w-20 shrink-0 text-fg-subtle">{LABEL[s.kind]}</span>
                      <Link href={s.href} className="min-w-0 flex-1 py-3 font-semibold underline-offset-4 hover:underline">
                        {s.title}
                      </Link>
                      <span className="hidden text-fg-subtle sm:block">{s.detail}</span>
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
      <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+5rem)] lg:self-start">
        <div className="rounded-xl bg-surface p-6">
          <h2 className="head text-xl">Your progress</h2>
          <div className="mt-2">
            <PathBar path={path} />
          </div>
          <p className="mt-4 text-[0.9375rem] text-fg-muted">Steps tick themselves as you read to the end of a chapter, watch an animation to its last step, solve a problem, pass a lab&rsquo;s tasks, score 70% in a quiz or finish an interview. Tick a step by hand if you did it elsewhere.</p>
          <Btn className="mt-5 w-full" tone={following ? "line" : "ink"} onClick={() => followPath(path.id, !following)}>
            {following ? "Stop following" : "Follow this path"}
          </Btn>
          {done === total && total > 0 && (
            <Link href={`/me/certificate/#${path.id}`} className="btn-ink mt-3 w-full justify-center">
              Your certificate
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
