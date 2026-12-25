"use client";

import Link from "next/link";
import { bookStyle } from "@/lib/format";
import type { Outline } from "@/lib/lab/catalog";
import { useProgress } from "@/lib/lab/progress";
import { LessonDot } from "./CourseOutline";

/** "Start" for newcomers, "Continue" for everyone else. */
export function Resume({ outline }: { outline: Outline }) {
  const { lessons } = useProgress();
  const all = outline.flatMap((m) => m.lessons);
  const recent = Object.entries(lessons)
    .sort((a, b) => b[1].when - a[1].when)
    .map(([id, p]) => ({ lesson: all.find((l) => l.id === id), p }))
    .filter((r) => r.lesson);
  const latest = recent[0];
  const open = recent.find((r) => !r.p.done);
  // Pick up an unfinished lesson; failing that, the first one not read yet.
  const unread = all.find((l) => !lessons[l.id]?.done);
  const target = open?.lesson ?? unread ?? all[0];
  const step = open?.lesson ? open.p.at : 1;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <Link href={`/lab/learn/${target.id}/${step > 1 ? `#step-${step}` : ""}`} className="btn-ink">
        {open ? "Continue" : latest ? "Next lesson" : "Start the first lesson"}
      </Link>
      {latest && (
        <p className="text-[0.9375rem] leading-snug text-fg-muted">
          <span className="text-fg">{target.title}</span>
          <br />
          {open ? `Step ${step} of ${target.steps}` : `${target.steps} steps, ${target.minutes} min`}
        </p>
      )}
    </div>
  );
}

export function Course({ outline }: { outline: Outline }) {
  const { lessons: progress } = useProgress();
  return (
    <ol className="space-y-14 sm:space-y-20">
      {outline.map((module) => {
        const done = module.lessons.filter((l) => progress[l.id]?.done).length;
        return (
          <li key={module.id} id={module.id} style={bookStyle(module.accent)} className="grid gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
            <div className="lg:sticky lg:top-36 lg:self-start">
              <h3 className="display text-[clamp(1.5rem,2.4vw,2rem)]">{module.title}</h3>
              <p className="mt-3 max-w-[24rem] text-fg-muted">{module.about}</p>
              <p className="mt-3 text-[0.9375rem] tabular-nums text-fg-subtle">
                {done} of {module.lessons.length} read
              </p>
            </div>
            <ol className="border-t border-line">
              {module.lessons.map((lesson) => {
                const p = progress[lesson.id];
                const started = p && !p.done && p.at > 1;
                return (
                  <li key={lesson.id} className="border-b border-line">
                    <Link href={`/lab/learn/${lesson.id}/${started ? `#step-${p.at}` : ""}`} className="row-link grid grid-cols-[1.5rem_minmax(0,1fr)] items-baseline gap-x-3 px-2 py-3.5 sm:grid-cols-[1.5rem_minmax(0,5fr)_minmax(0,6fr)_5.5rem] sm:gap-x-5">
                      <span className="self-start pt-0.5">
                        <LessonDot state={p?.done ? "done" : p ? "started" : "new"} share={p ? p.max / lesson.steps : 0} />
                      </span>
                      <span className="head text-lg">{lesson.title}</span>
                      <span className="text-fg-muted max-sm:col-start-2">{lesson.summary}</span>
                      <span className="hidden text-right text-[0.9375rem] tabular-nums text-fg-subtle sm:block">{started ? `Step ${p.at} of ${lesson.steps}` : `${lesson.minutes} min`}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}
