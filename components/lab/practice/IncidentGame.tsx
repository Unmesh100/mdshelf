"use client";

import { useMemo, useRef, useState } from "react";
import { FurtherReading } from "@/components/reading/FurtherReading";
import { saveResult, useProgress } from "@/lib/lab/progress";
import { shuffled } from "@/lib/lab/shuffle";
import type { Incident } from "@/lib/lab/types";
import type { Reading } from "@/lib/reading";
import { cn } from "@/lib/utils";
import { PlayerFrame } from "../PlayerFrame";
import { type StageHandle, StageView } from "../StageView";
import { useFull } from "../use-full";
import { useKeys } from "../use-keys";
import { ExerciseHead, type NextExercise, NextLink, Paragraphs, SeeStep, type StepLinks, Takeaway, Verdict } from "./shared";

const LETTERS = "ABCDEF";
/** How an option you already tried is marked. */
const TRIED = { best: { word: "Fixes it", tone: "text-good" }, ok: { word: "Helps", tone: "text-warn" }, bad: { word: "Tried", tone: "text-bad" } };

export function IncidentGame({ exercise, reading, links, next, accent }: { exercise: Incident; reading: Reading[]; links: StepLinks; next: NextExercise; accent: string }) {
  const options = useMemo(() => shuffled(exercise.options, exercise.id), [exercise]);
  const scenes = useMemo(() => [exercise.start.scene, ...options.map((o) => o.scene)], [exercise, options]);
  const [picked, setPicked] = useState<number | null>(null);
  const [tried, setTried] = useState<number[]>([]);
  const [full, toggleFull] = useFull();
  const stage = useRef<StageHandle>(null);
  const guide = useRef<HTMLDivElement>(null);
  const saved = useProgress().practice[exercise.id];

  const option = picked === null ? null : options[picked];
  const shown = option ?? exercise.start;
  const solved = option?.verdict === "best";

  const pick = (i: number) => {
    if (i >= options.length || picked !== null) return;
    setPicked(i);
    if (!tried.includes(i)) setTried([...tried, i]);
    const best = options[i].verdict === "best";
    if (best) saveResult(exercise.id, { solved: true, first: tried.length === 0 });
    else if (tried.length === 0) saveResult(exercise.id, { solved: false, first: false });
    guide.current?.scrollTo({ top: 0 });
  };
  const undo = () => {
    setPicked(null);
    guide.current?.scrollTo({ top: 0 });
  };

  useKeys({
    ...Object.fromEntries(options.flatMap((_, i) => [[LETTERS[i].toLowerCase(), () => pick(i)], [String(i + 1), () => pick(i)]])),
    Backspace: undo,
    r: () => stage.current?.replay(),
    " ": () => stage.current?.togglePause(),
  });

  return (
    <PlayerFrame
      accent={accent}
      full={full}
      guideRef={guide}
      label="Exercise"
      stage={<StageView ref={stage} className="flex-1" scenes={scenes} scene={shown.scene} metrics={exercise.gauges} values={shown.values} full={full} onFull={toggleFull} />}
      footer={
        picked === null ? undefined : (
          <>
            <button type="button" onClick={undo} className={"btn"}>
              {solved ? "Look again" : "Undo"}
            </button>
            {solved && <NextLink next={next} />}
          </>
        )
      }
    >
      {option ? (
        <>
          <h1 className="head text-lg">{exercise.title}</h1>
          <p className="mt-3 border-y border-line py-3 text-fg-muted">
            You chose: <span className="text-fg">{option.text}</span>
          </p>
          <div className="mt-6">
            <Verdict key={picked} kind={option.verdict} title={option.title} why={option.why} />
          </div>
          {solved ? (
            <>
              <Takeaway text={exercise.takeaway} />
              <SeeStep link={links[exercise.see]} className="mt-7" />
              {tried.length === 1 && saved?.first && <p className="mt-6 font-semibold text-good">Solved on the first try</p>}
              <FurtherReading items={reading} title="It has happened for real" className="mt-9" />
            </>
          ) : (
            <p className="mt-6 text-fg-muted">Undo it and try something else. The diagram shows where this choice leads.</p>
          )}
        </>
      ) : (
        <>
          <ExerciseHead exercise={exercise} />
          <Paragraphs text={exercise.brief} className="mt-4" />
          <p className="mt-6 border-t border-line pt-5 text-lg font-semibold">{exercise.ask}</p>
          <ol className="lab-tones mt-3">
            {options.map((o, i) => (
              <li key={o.text} className="border-t border-line last:border-b">
                <button type="button" onClick={() => pick(i)} className="row-link flex w-full items-start gap-3.5 px-1 py-3.5 text-left leading-snug">
                  <span className="grid size-6 shrink-0 place-items-center rounded-[2px] bg-sunken text-[0.875rem] font-semibold">{LETTERS[i]}</span>
                  <span className="flex-1 pt-0.5">{o.text}</span>
                  {tried.includes(i) && <span className={cn("shrink-0 text-[0.9375rem] font-semibold", TRIED[o.verdict].tone)}>{TRIED[o.verdict].word}</span>}
                </button>
              </li>
            ))}
          </ol>
          {saved?.solved && tried.length === 0 && <p className="mt-5 text-fg-subtle">You have solved this one before.</p>}
        </>
      )}
    </PlayerFrame>
  );
}
