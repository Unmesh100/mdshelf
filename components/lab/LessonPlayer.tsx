"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckIcon } from "@/components/icons";
import { pad } from "@/lib/format";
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
import { PlayerFrame, ROUND_BUTTON } from "./PlayerFrame";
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
            <button type="button" onClick={() => go(at - 1)} disabled={at === 1} aria-label="Previous step" className={ROUND_BUTTON}>
              <ArrowLeft width={16} height={16} />
            </button>
          ) : (
            <Link href={`/lab/learn/${prev.id}/`} aria-label={`Previous lesson: ${prev.title}`} className={ROUND_BUTTON}>
              <ArrowLeft width={16} height={16} />
            </Link>
          )}
          {at < total ? (
            <button type="button" onClick={() => go(at + 1)} className="btn-ink min-w-0 flex-1 justify-between">
              <NextLabel lead="Next" text={lesson.steps[at].short} />
              <span className="btn-arrow">
                <ArrowRight width={16} height={16} />
              </span>
            </button>
          ) : (
            <Link href={next ? `/lab/learn/${next.id}/` : "/lab/practice/"} className="btn-ink min-w-0 flex-1 justify-between">
              <NextLabel lead={next ? "Next lesson" : "Up next"} text={next ? next.title : "Practice"} />
              <span className="btn-arrow">
                <ArrowRight width={16} height={16} />
              </span>
            </Link>
          )}
        </>
      }
    >
      <div className="label flex items-center justify-between gap-3 text-fg-subtle">
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="size-1.5 shrink-0 rounded-full bg-book" />
          <span className="truncate">
            <span className="lg:hidden">{lesson.title}</span>
            <span className="max-lg:hidden">
              {module.title} {position[0]}/{position[1]}
            </span>
          </span>
        </span>
        <CourseDrawer
          outline={outline}
          current={lesson.id}
          className="label flex shrink-0 items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-fg-muted transition-colors hover:bg-sunken hover:text-fg 2xl:hidden"
        />
      </div>
      <h1 className="mt-3 font-serif text-[1.05rem] leading-tight text-fg-muted max-lg:sr-only">
        {lesson.title}
        <span className="text-fg-subtle">
          {" "}
          — {lesson.minutes} min, {lesson.level}
        </span>
      </h1>

      <div key={at} className="lab-swap" style={{ ["--dir" as string]: seen.dir }}>
        <p className="label mt-5 flex items-center gap-3 border-t border-line pt-5 text-book">
          <span>
            {pad(at)} / {pad(total)}
          </span>
          <span className="h-px w-5 bg-line-strong" />
          {STEP_KINDS[step.kind]}
        </p>
        <h2 className="mt-3 font-serif text-[1.85rem] leading-[1.08] tracking-[-0.015em] text-balance">{step.title}</h2>
        <StepBody step={step} />
      </div>

      <Goals goals={lesson.goals} at={at} onPick={go} />

      <p className="label mt-8 hidden flex-wrap gap-x-4 gap-y-1.5 text-[0.62rem] text-fg-subtle lg:flex">
        <span>← → step</span>
        <span>R replay</span>
        <span>Space pause</span>
        <span>F full screen</span>
      </p>
    </PlayerFrame>
  );
}

const NextLabel = ({ lead, text }: { lead: string; text: string }) => (
  <span className="min-w-0 truncate">
    <span className="opacity-60">{lead}: </span>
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
        <div className={cn("mt-5 border-l-2 pl-4", step.aside.kind === "careful" ? "border-accent" : "border-book")}>
          <p className={cn("label", step.aside.kind === "careful" ? "text-accent" : "text-book")}>{ASIDES[step.aside.kind]}</p>
          <p className="lab-prose mt-1.5 !text-[0.92rem]">{rich(step.aside.text)}</p>
        </div>
      )}
      {step.changed && (
        <div className="mt-6">
          <p className="label text-fg-subtle">What changed</p>
          <ul className="mt-2 border-t border-line text-[0.88rem]">
            {step.changed.map((item) => (
              <li key={item} className="flex gap-3 border-b border-line py-2 text-fg-muted">
                <span className="w-3 shrink-0 text-center font-mono text-book" aria-label={{ "+": "Added", "-": "Removed" }[item[0]] ?? "Changed"}>
                  {{ "+": "+", "-": "−" }[item[0]] ?? "~"}
                </span>
                {rich(item.slice(2))}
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
      <p className="label text-fg-subtle">By the end you can</p>
      <ul className="mt-2.5 space-y-1.5">
        {goals.map((goal) => {
          const done = at >= goal.step;
          return (
            <li key={goal.text}>
              <button type="button" onClick={() => onPick(goal.step)} className={cn("flex items-start gap-2.5 text-left text-[0.88rem] leading-snug transition-colors hover:text-fg", done ? "text-fg" : "text-fg-subtle")}>
                <span className={cn("mt-px grid size-4 shrink-0 place-items-center rounded-full border transition-colors duration-500", done ? "border-book bg-book text-white" : "border-line-strong text-transparent")}>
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
        return (
          <li key={n} className="min-w-0 flex-1">
            <button type="button" onClick={() => onPick(n)} aria-current={n === at ? "step" : undefined} title={`${n}. ${step.title}`} aria-label={`Step ${n}: ${step.title}`} className="group block w-full py-1 text-left">
              <span className="block h-[3px] overflow-hidden rounded-full bg-line-strong transition-colors group-hover:bg-fg-subtle">
                <span className={cn("block h-full origin-left bg-book transition-transform duration-500 [transition-timing-function:var(--ease)]", n > at && "scale-x-0")} />
              </span>
              <span className={cn("mt-1.5 hidden truncate text-[0.72rem] leading-tight transition-colors lg:block", n === at ? "font-medium text-fg" : "text-fg-subtle group-hover:text-fg")}>{step.short}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
