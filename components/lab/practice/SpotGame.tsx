"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckIcon } from "@/components/icons";
import { saveResult } from "@/lib/lab/progress";
import type { Spot } from "@/lib/lab/types";
import { cn } from "@/lib/utils";
import { PILL_BUTTON, PlayerFrame } from "../PlayerFrame";
import { type StageHandle, StageView } from "../StageView";
import { useFull } from "../use-full";
import { useKeys } from "../use-keys";
import { ExerciseHead, type NextExercise, NextLink, Paragraphs, SeeStep, type StepLinks, Takeaway, Verdict } from "./shared";

export function SpotGame({ exercise, links, next, accent }: { exercise: Spot; links: StepLinks; next: NextExercise; accent: string }) {
  const ids = useMemo(() => Object.keys(exercise.targets), [exercise]);
  const scenes = useMemo(() => [exercise.start.scene, ...Object.values(exercise.targets).map((t) => t.scene)], [exercise]);
  const [picked, setPicked] = useState<string | null>(null);
  const [tried, setTried] = useState<string[]>([]);
  const [full, toggleFull] = useFull();
  const stage = useRef<StageHandle>(null);
  const guide = useRef<HTMLDivElement>(null);

  const target = picked ? exercise.targets[picked] : null;
  const total = ids.filter((id) => exercise.targets[id].right).length;
  const found = tried.filter((id) => exercise.targets[id].right).length;
  const misses = tried.length - found;
  const done = found === total;

  const pick = (id: string) => {
    if (!exercise.targets[id]) return;
    setPicked(id);
    guide.current?.scrollTo({ top: 0 });
    if (tried.includes(id)) return;
    const now = [...tried, id];
    setTried(now);
    if (now.filter((t) => exercise.targets[t].right).length === total) saveResult(exercise.id, { solved: true, first: now.length === total });
  };
  const back = () => {
    setPicked(null);
    guide.current?.scrollTo({ top: 0 });
  };

  useKeys({ Backspace: back, r: () => stage.current?.replay(), " ": () => stage.current?.togglePause() });

  const score = (
    <span>
      Found {found} of {total}
      {misses > 0 && ` · ${misses} ${misses === 1 ? "miss" : "misses"}`}
    </span>
  );

  return (
    <PlayerFrame
      accent={accent}
      full={full}
      guideRef={guide}
      label="Exercise"
      stage={
        <StageView
          ref={stage}
          className="flex-1"
          scenes={scenes}
          scene={(target ?? exercise.start).scene}
          metrics={exercise.gauges}
          values={(target ?? exercise.start).values}
          pickable={picked ? [] : ids}
          selected={picked}
          onPick={pick}
          full={full}
          onFull={toggleFull}
          hint={picked ? undefined : <span className="text-[0.8rem] text-fg-muted">Click a part of the diagram</span>}
        />
      }
      footer={
        picked ? (
          <>
            <button type="button" onClick={back} className={cn(PILL_BUTTON, "h-12")}>
              <ArrowLeft width={14} height={14} /> {done ? "Look again" : "Keep looking"}
            </button>
            {done && <NextLink next={next} />}
          </>
        ) : undefined
      }
    >
      <ExerciseHead exercise={exercise} right={score} />
      {target && picked ? (
        <div className="mt-6 border-t border-line pt-6">
          <p className="mb-4 text-[0.92rem] text-fg-muted">
            You picked: <span className="text-fg">{target.name}</span>
          </p>
          <Verdict key={picked} kind={target.right ? "right" : "wrong"} title={target.title} why={target.why} />
          <SeeStep link={links[target.see]} className="mt-6" />
          {done && <Takeaway text={exercise.takeaway} />}
        </div>
      ) : (
        <>
          <Paragraphs text={exercise.brief} className="mt-4" />
          <p className="mt-6 border-t border-line pt-5 font-medium">{exercise.ask}</p>
          <ul className="lab-tones mt-4 flex flex-wrap gap-2">
            {ids.map((id) => {
              const seen = tried.includes(id);
              return (
                <li key={id}>
                  <button type="button" onClick={() => pick(id)} className="flex items-center gap-2 rounded-full border border-line-strong px-3.5 py-2 text-[0.86rem] text-fg-muted transition-colors hover:bg-sunken hover:text-fg">
                    {exercise.targets[id].name}
                    {seen && (exercise.targets[id].right ? <CheckIcon width={13} height={13} strokeWidth={2.500} className="text-[var(--lab-good)]" /> : <span className="size-1.5 rounded-full bg-[var(--lab-warn)]" />)}
                  </button>
                </li>
              );
            })}
          </ul>
          {done && <Takeaway text={exercise.takeaway} />}
        </>
      )}
    </PlayerFrame>
  );
}
