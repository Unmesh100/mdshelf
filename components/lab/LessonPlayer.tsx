"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckIcon } from "@/components/icons";
import type { Outline } from "@/lib/lab/catalog";
import { visitStep } from "@/lib/lab/progress";
import { rich } from "@/lib/lab/text";
import type { Lesson, Step } from "@/lib/lab/types";
import { useHashIndex } from "@/lib/lab/use-hash";
import { scrollToTarget } from "@/lib/scroll";
import { cn } from "@/lib/utils";
import { CourseDrawer } from "./CourseDrawer";
import { CourseOutline } from "./CourseOutline";
import { NoteCard } from "./NoteCard";
import { PlayerFrame, STEP_BUTTON } from "./PlayerFrame";
import { type StageHandle, StageView } from "./StageView";
import { useFull } from "./use-full";
import { useKeys } from "./use-keys";

export const STEP_KINDS: Record<Step["kind"], string> = {
  problem: "The problem",
  idea: "The idea",
  build: "The change",
  detail: "Up close",
  tradeoff: "The tradeoff",
  recap: "Recap",
};

type Neighbour = { id: string; title: string } | undefined;

export function LessonPlayer({
  lesson,
  module,
  position,
  outline,
  prev,
  next,
}: {
  lesson: Lesson;
  module: { title: string; accent: string };
  /** Place in the module: [2, 5] is the second lesson of five. */
  position: [number, number];
  outline: Outline;
  prev: Neighbour;
  next: Neighbour;
}) {
  const router = useRouter();
  const total = lesson.steps.length;
  const [at, setAt] = useHashIndex("step", total);
  const step = lesson.steps[at - 1];
  const scenes = useMemo(() => lesson.steps.map((s) => s.scene), [lesson]);
  const stage = useRef<StageHandle>(null);
  const player = useRef<HTMLDivElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const [full, toggleFull] = useFull();

  // Which way the text should slide: compare with the step shown before this one.
  const [seen, setSeen] = useState({ at, dir: 1 });
  if (seen.at !== at) setSeen({ at, dir: at > seen.at ? 1 : -1 });

  useEffect(() => visitStep(lesson.id, at, total), [lesson.id, at, total]);

  const go = (to: number) => {
    if (to > total) {
      if (next) router.push(`/lab/learn/${next.id}/`);
      return;
    }
    if (to < 1) return;
    setAt(to);
    guide.current?.scrollTo({ top: 0 });
    // On small screens the text scrolls with the page: bring the diagram back into view.
    const box = player.current;
    if (box && !full && box.getBoundingClientRect().top < 0) scrollToTarget(box);
  };

  useKeys({
    ArrowRight: () => go(at + 1),
    ArrowLeft: () => go(at - 1),
    Home: () => go(1),
    End: () => go(total),
    r: () => stage.current?.replay(),
    " ": () => stage.current?.togglePause(),
    f: toggleFull,
    "0": () => stage.current?.fit(),
  });

  return (
    <PlayerFrame
      ref={player}
      guideRef={guide}
      accent={module.accent}
      full={full}
      aside={
        <aside className="hidden w-[17.5rem] shrink-0 border-r border-line 2xl:block">
          <div data-outline-scroll className="scroll-thin h-full overflow-y-auto overscroll-contain px-6 py-7">
            <CourseOutline outline={outline} current={lesson.id} />
          </div>
        </aside>
      }
      stage={
        <>
          <StageView
            ref={stage}
            className="flex-1"
            scenes={scenes}
            scene={step.scene}
            metrics={lesson.metrics}
            values={step.metrics}
            onSwipe={(direction) => go(at + direction)}
            full={full}
            onFull={toggleFull}
          />
          <Timeline steps={lesson.steps} at={at} onPick={go} />
        </>
      }
      footer={
        <>
          {at > 1 || !prev ? (
            <button type="button" onClick={() => go(at - 1)} disabled={at === 1} aria-label="Previous step" className={STEP_BUTTON}>
              <ArrowLeft width={16} height={16} />
            </button>
          ) : (
            <Link href={`/lab/learn/${prev.id}/`} aria-label={`Previous lesson: ${prev.title}`} className={STEP_BUTTON}>
              <ArrowLeft width={16} height={16} />
            </Link>
          )}
          {at < total ? (
            <button type="button" onClick={() => go(at + 1)} className="btn-ink min-w-0 flex-1 justify-between">
              <NextLabel lead="Next" text={lesson.steps[at].short} />
            </button>
          ) : (
            <Link href={next ? `/lab/learn/${next.id}/` : "/lab/practice/"} className="btn-ink min-w-0 flex-1 justify-between">
              <NextLabel lead={next ? "Next lesson" : "Up next"} text={next ? next.title : "Practice"} />
            </Link>
          )}
        </>
      }
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="head text-lg max-lg:truncate">{lesson.title}</h1>
          <p className="text-[0.9375rem] text-fg-subtle max-lg:hidden">
            Lesson {position[0]} of {position[1]} in {module.title}, {lesson.minutes} min
          </p>
        </div>
        <CourseDrawer outline={outline} current={lesson.id} className="btn -mt-1 min-h-10 shrink-0 px-3 2xl:hidden" />
      </div>

      <div key={at} className="lab-swap" style={{ ["--dir" as string]: seen.dir }}>
        <h2 className="head mt-4 border-t border-line pt-5 text-[1.625rem] leading-tight tracking-tight text-balance lg:mt-5">{step.title}</h2>
        <p className="mt-1.5 text-[0.9375rem] font-semibold text-book">
          {STEP_KINDS[step.kind]}
          <span className="font-normal text-fg-subtle">
            , step {at} of {total}
          </span>
        </p>
        <StepBody step={step} />
      </div>

      <Goals goals={lesson.goals} at={at} onPick={go} />

      <p className="mt-8 hidden text-[0.875rem] leading-relaxed text-fg-subtle lg:block">Arrow keys step, R replays, Space pauses, F fills the screen.</p>
    </PlayerFrame>
  );
}

const NextLabel = ({ lead, text }: { lead: string; text: string }) => (
  <span className="min-w-0 truncate">
    <span className="opacity-75">{lead}: </span>
    {text}
  </span>
);

const ASIDES = { key: "Worth remembering", tip: "Try this", careful: "Careful" };

/** The words of a step; also used, without the note, in the transcript. */
export function StepBody({ step }: { step: Step }) {
  return (
    <>
      <div className="lab-prose mt-4">
        {step.body.map((text, i) => (
          <p key={i}>{rich(text)}</p>
        ))}
      </div>
      {step.scene.note && <NoteCard note={step.scene.note} className="mt-5 lg:hidden" />}
      {step.aside && (
        <div className="mt-5 rounded-lg bg-surface p-4">
          <p className={cn("font-semibold", step.aside.kind === "careful" && "text-warn")}>{ASIDES[step.aside.kind]}</p>
          <p className="lab-prose mt-1">{rich(step.aside.text)}</p>
        </div>
      )}
      {step.changed && (
        <div className="mt-6">
          <h3 className="font-semibold">What changed</h3>
          <ul className="mt-2 border-t border-line text-[0.9375rem]">
            {step.changed.map((item) => (
              <li key={item} className="flex gap-3 border-b border-line py-2 text-fg-muted">
                <span className="w-[4.25rem] shrink-0 font-semibold text-fg">{{ "+": "Added", "-": "Removed" }[item[0]] ?? "Changed"}</span>
                <span>{rich(item.slice(2))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Goals({ goals, at, onPick }: { goals: Lesson["goals"]; at: number; onPick: (step: number) => void }) {
  return (
    <div className="mt-9">
      <h3 className="font-semibold">By the end you can</h3>
      <ul className="mt-2 space-y-1">
        {goals.map((goal) => {
          const done = at >= goal.step;
          return (
            <li key={goal.text}>
              <button type="button" onClick={() => onPick(goal.step)} className={cn("flex items-start gap-2.5 py-1 text-left text-[0.9375rem] leading-snug hover:text-fg", done ? "text-fg" : "text-fg-subtle")}>
                <span className={cn("mt-px grid size-[1.125rem] shrink-0 place-items-center rounded-[5px]", done ? "bg-book text-on-book" : "text-transparent shadow-[inset_0_0_0_1.5px_var(--line-strong)]")}>
                  <CheckIcon width={10} height={10} strokeWidth={3} />
                </span>
                {goal.text}
                {done && <span className="sr-only"> (covered)</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Timeline({ steps, at, onPick }: { steps: Step[]; at: number; onPick: (step: number) => void }) {
  return (
    <ol className="flex shrink-0 gap-1 border-t border-line bg-surface px-3 pb-2 pt-2.5 sm:px-5 lg:pb-3 lg:pt-3" aria-label="Steps">
      {steps.map((step, i) => {
        const n = i + 1;
        const on = n === at;
        // A long lesson has no room for every name, so only the current one is written out.
        const crowded = steps.length > 8;
        return (
          <li key={n} className={cn("relative min-w-0 flex-1", crowded && "lg:pb-5")}>
            <button type="button" onClick={() => onPick(n)} aria-current={on ? "step" : undefined} title={`${n}. ${step.title}`} aria-label={`Step ${n}, ${step.short}: ${step.title}`} className="group block w-full py-3 text-left lg:py-2">
              <span className="block h-1.5 overflow-hidden rounded-[2px] bg-line-strong">
                <span className={cn("block h-full origin-left bg-book transition-transform duration-200 ease-[var(--ease)]", n > at && "scale-x-0")} />
              </span>
              {(on || !crowded) && (
                <span
                  className={cn(
                    "mt-1.5 hidden text-[0.875rem] leading-tight lg:block",
                    on ? "font-semibold text-fg" : "text-fg-subtle group-hover:text-fg",
                    crowded ? cn("absolute top-3.5 whitespace-nowrap", n > steps.length / 2 ? "right-0" : "left-0") : "truncate",
                  )}
                >
                  {step.short}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
