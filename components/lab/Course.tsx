"use client";

import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { bookStyle, pad } from "@/lib/format";
import type { Outline } from "@/lib/lab/catalog";
import { useProgress } from "@/lib/lab/progress";
import { cn } from "@/lib/utils";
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
        <span className="btn-arrow">
          <ArrowRight width={16} height={16} />
        </span>
      </Link>
      {latest && (
        <p className="text-[0.95rem] leading-snug text-fg-muted">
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
    <ol>
      {outline.map((module, i) => {
        const done = module.lessons.filter((l) => progress[l.id]?.done).length;
        return (
          <li key={module.id} id={module.id} style={bookStyle(module.accent)} className="grid gap-x-10 gap-y-6 border-t border-line-strong py-12 sm:py-16 lg:grid-cols-12">
            <div className="lg:sticky lg:top-36 lg:col-span-4 lg:self-start">
              <p className="label flex items-center gap-3 text-book">
                {pad(i + 1)}
                <span className="h-1 w-20 overflow-hidden rounded-full bg-sunken" aria-hidden>
                  <span className="block h-full rounded-full bg-book transition-[width] duration-700" style={{ width: `${(100 * done) / module.lessons.length}%` }} />
                </span>
                <span className="text-fg-subtle">
                  {done}/{module.lessons.length}
                </span>
              </p>
              <h3 className="display mt-4 text-[clamp(2.2rem,4.2vw,3.4rem)]">{module.title}</h3>
              <p className="mt-3 max-w-xs leading-relaxed text-fg-muted">{module.about}</p>
            </div>
            <ol className="border-t border-line lg:col-span-8">
              {module.lessons.map((lesson) => {
                const p = progress[lesson.id];
                const started = p && !p.done && p.at > 1;
                return (
                  <li key={lesson.id}>
                    <Link href={`/lab/learn/${lesson.id}/${started ? `#step-${p.at}` : ""}`} className="group flex items-start gap-4 border-b border-line py-4 sm:gap-6 sm:py-5">
                      <span className="pt-1.5">
                        <LessonDot state={p?.done ? "done" : p ? "started" : "new"} share={p ? p.max / lesson.steps : 0} />
                      </span>
                      <span className="grid min-w-0 flex-1 gap-x-8 gap-y-1 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-baseline">
                        <span className="font-serif text-[1.5rem] leading-[1.12] tracking-[-0.01em] transition-transform duration-700 [transition-timing-function:var(--ease)] group-hover:translate-x-1.5 sm:text-[1.7rem]">{lesson.title}</span>
                        <span className="text-[0.92rem] leading-relaxed text-fg-muted">{lesson.summary}</span>
                      </span>
                      <span className={cn("label hidden w-20 shrink-0 pt-2.5 text-right sm:block", started ? "text-book" : "text-fg-subtle")}>{started ? `${p.at} of ${lesson.steps}` : `${lesson.minutes} min`}</span>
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
