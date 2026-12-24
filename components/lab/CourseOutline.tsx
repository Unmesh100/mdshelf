"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckIcon, ChevronDown } from "@/components/icons";
import { bookStyle, pad } from "@/lib/format";
import type { Outline } from "@/lib/lab/catalog";
import { useProgress } from "@/lib/lab/progress";
import { cn } from "@/lib/utils";

/** Every module and lesson, with what has been read so far. */
export function CourseOutline({ outline, current, onNavigate }: { outline: Outline; current: string; onNavigate?: () => void }) {
  const { lessons: progress } = useProgress();
  const here = outline.find((m) => m.lessons.some((l) => l.id === current));
  const [open, setOpen] = useState<Record<string, boolean>>({ [here?.id ?? ""]: true });
  const active = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const box = active.current?.closest<HTMLElement>("[data-outline-scroll]");
    if (!box || !active.current) return;
    const top = active.current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight - 60) box.scrollTop += top - box.clientHeight / 3;
  }, [current]);

  return (
    <nav aria-label="Course">
      <ol className="border-t border-line">
        {outline.map((module, i) => {
          const done = module.lessons.filter((l) => progress[l.id]?.done).length;
          const shown = !!open[module.id];
          return (
            <li key={module.id} style={bookStyle(module.accent)} className="border-b border-line">
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [module.id]: !shown }))}
                aria-expanded={shown}
                className="group flex w-full items-center gap-3 py-3 text-left"
              >
                <span className="label w-6 text-book">{pad(i + 1)}</span>
                <span className="min-w-0 flex-1 truncate font-serif text-[1.2rem] leading-tight">{module.title}</span>
                <span className="label text-fg-subtle">
                  {done}/{module.lessons.length}
                </span>
                <ChevronDown width={14} height={14} className={cn("text-fg-subtle transition-transform duration-500 [transition-timing-function:var(--ease)]", shown && "rotate-180")} />
              </button>
              {shown && (
                <ol className="pb-3">
                  {module.lessons.map((lesson) => {
                    const p = progress[lesson.id];
                    const on = lesson.id === current;
                    return (
                      <li key={lesson.id}>
                        <Link
                          ref={on ? active : undefined}
                          href={`/lab/learn/${lesson.id}/${p && !p.done && p.at > 1 ? `#step-${p.at}` : ""}`}
                          onClick={onNavigate}
                          aria-current={on ? "page" : undefined}
                          className={cn("flex items-center gap-3 rounded-md py-1.5 pr-2 text-[0.88rem] leading-snug transition-colors", on ? "text-fg" : "text-fg-muted hover:text-fg")}
                        >
                          <LessonDot state={p?.done ? "done" : p ? "started" : "new"} share={p ? p.max / lesson.steps : 0} current={on} />
                          <span className={cn("min-w-0 flex-1", on && "font-medium")}>{lesson.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** A small ring that fills as a lesson is read. */
export function LessonDot({ state, share, current }: { state: "new" | "started" | "done"; share: number; current?: boolean }) {
  if (state === "done") {
    return (
      <span className="grid size-6 shrink-0 place-items-center">
        <span className="grid size-4 place-items-center rounded-full bg-book text-white">
          <CheckIcon width={10} height={10} strokeWidth={3} />
        </span>
        <span className="sr-only">Read</span>
      </span>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-6 shrink-0 -rotate-90" aria-hidden>
      <circle cx="12" cy="12" r="6.500" fill="none" stroke="var(--line-strong)" strokeWidth="1.500" />
      {state === "started" && <circle cx="12" cy="12" r="6.500" fill="none" stroke="var(--book)" strokeWidth="2.500" strokeDasharray={`${40.8 * share} 60`} />}
      {current && <circle cx="12" cy="12" r="2.500" fill="var(--book)" />}
    </svg>
  );
}
