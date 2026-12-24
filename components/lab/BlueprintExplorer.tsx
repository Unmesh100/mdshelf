"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CloseIcon } from "@/components/icons";
import { visitStage } from "@/lib/lab/progress";
import { rich } from "@/lib/lab/text";
import type { Blueprint } from "@/lib/lab/types";
import { useHashIndex } from "@/lib/lab/use-hash";
import { cn } from "@/lib/utils";
import { PlayerFrame, ROUND_BUTTON } from "./PlayerFrame";
import { type StageHandle, StageView } from "./StageView";
import { SeeStep, type StepLinks } from "./practice/shared";
import { useFull } from "./use-full";
import { useKeys } from "./use-keys";

export function BlueprintExplorer({ blueprint, links, accent }: { blueprint: Blueprint; links: StepLinks; accent: string }) {
  const { stages, parts } = blueprint;
  const [at, setAt] = useHashIndex("size", stages.length);
  const stage = stages[at - 1];
  const scenes = useMemo(() => stages.map((s) => s.scene), [stages]);
  const [inspected, setInspected] = useState<string | null>(null);
  const [full, toggleFull] = useFull();
  const canvas = useRef<StageHandle>(null);
  const guide = useRef<HTMLDivElement>(null);

  const [seen, setSeen] = useState({ at, dir: 1 });
  if (seen.at !== at) setSeen({ at, dir: at > seen.at ? 1 : -1 });

  useEffect(() => visitStage(blueprint.id, at), [blueprint.id, at]);

  const go = (to: number) => {
    if (to < 1 || to > stages.length || to === at) return;
    setAt(to);
    setInspected(null);
    guide.current?.scrollTo({ top: 0 });
  };
  const inspect = (id: string | null) => {
    setInspected(id);
    if (id) guide.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // An inspected part that this size doesn't have yet is quietly closed.
  const part = inspected && stage.scene.nodes[inspected] ? parts[inspected] : null;
  const since = part && inspected ? stages.find((s) => s.scene.nodes[inspected] && s.scene.nodes[inspected].state !== "ghost") : undefined;
  const adds = new Set(stage.adds.map((a) => a.part));

  useKeys({
    ArrowRight: () => go(at + 1),
    ArrowLeft: () => go(at - 1),
    Home: () => go(1),
    End: () => go(stages.length),
    ...Object.fromEntries(stages.map((_, i) => [String(i + 1), () => go(i + 1)])),
    Escape: () => inspect(null),
    r: () => canvas.current?.replay(),
    " ": () => canvas.current?.togglePause(),
    "0": () => canvas.current?.fit(),
    f: toggleFull,
  });

  return (
    <PlayerFrame
      accent={accent}
      full={full}
      guideRef={guide}
      stage={
        <>
          <StageView
            ref={canvas}
            className="flex-1"
            scenes={scenes}
            scene={stage.scene}
            metrics={blueprint.gauges}
            values={stage.values}
            pickable={Object.keys(stage.scene.nodes).filter((id) => parts[id])}
            selected={part ? inspected : null}
            onPick={(id) => inspect(id === inspected ? null : id)}
            onSwipe={(direction) => go(at + direction)}
            full={full}
            onFull={toggleFull}
          />
          <Scale marks={stages.map((s) => s.mark)} unit={blueprint.unit} at={at} onChange={go} />
        </>
      }
      footer={
        <>
          <button type="button" onClick={() => go(at - 1)} disabled={at === 1} aria-label="Previous size" className={ROUND_BUTTON}>
            <ArrowLeft width={16} height={16} />
          </button>
          {at < stages.length ? (
            <button type="button" onClick={() => go(at + 1)} className="btn-ink min-w-0 flex-1 justify-between">
              <span className="min-w-0 truncate">
                <span className="opacity-60">Grow to </span>
                {stages[at].mark} {blueprint.unit}
              </span>
              <span className="btn-arrow">
                <ArrowRight width={16} height={16} />
              </span>
            </button>
          ) : (
            <Link href="/lab/blueprints/" className="btn-ink min-w-0 flex-1 justify-between">
              All blueprints
              <span className="btn-arrow">
                <ArrowRight width={16} height={16} />
              </span>
            </Link>
          )}
        </>
      }
    >
      <div className="label flex items-center justify-between gap-3 text-fg-subtle">
        <Link href="/lab/blueprints/" className="flex min-w-0 items-center gap-2.5 transition-colors hover:text-fg">
          <span className="size-1.5 shrink-0 rounded-full bg-book" />
          <span className="truncate">Blueprint</span>
        </Link>
        <span className="shrink-0">
          Size {at} of {stages.length}
        </span>
      </div>
      <h1 className="mt-3 font-serif text-[1.05rem] leading-tight text-fg-muted">
        {blueprint.title}
        <span className="text-fg-subtle"> — {blueprint.example}</span>
      </h1>

      {part && inspected && (
        <div key={inspected} className="lab-swap mt-5 rounded-xl border border-line-strong bg-surface p-5" style={{ ["--dir" as string]: 1 }}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="label text-book">{since && since !== stage ? `Here since ${since.mark} ${blueprint.unit}` : "New at this size"}</p>
              <h2 className="mt-2 font-serif text-[1.5rem] leading-tight">{part.name}</h2>
            </div>
            <button type="button" onClick={() => inspect(null)} aria-label="Close part details" className="grid size-8 shrink-0 place-items-center rounded-full text-fg-subtle transition-colors hover:bg-sunken hover:text-fg">
              <CloseIcon width={15} height={15} />
            </button>
          </div>
          <p className="lab-prose mt-2.5 !text-[0.93rem]">{rich(part.what)}</p>
          <SeeStep link={links[part.see]} className="mt-4 border-b-0 pb-0" />
        </div>
      )}

      <div key={at} className="lab-swap" style={{ ["--dir" as string]: seen.dir }}>
        <p className="mt-5 border-t border-line pt-5">
          <span className="display text-[3rem] leading-none text-book">{stage.mark}</span>
          <span className="label ml-3 text-fg-subtle">{blueprint.unit}</span>
        </p>
        <h2 className="mt-3 font-serif text-[1.7rem] leading-[1.1] tracking-[-0.015em] text-balance">{stage.title}</h2>
        <div className="lab-prose mt-4">
          {stage.story.map((t) => (
            <p key={t}>{rich(t)}</p>
          ))}
        </div>

        {stage.adds.length > 0 && (
          <Block title={at === 1 ? "What you start with" : "New at this size"}>
            {stage.adds.map((add) => (
              <li key={add.part} className="border-b border-line">
                <button type="button" onClick={() => inspect(add.part)} className="group block w-full py-3 text-left">
                  <span className="flex items-baseline gap-2.5">
                    <span className="font-mono text-[0.8rem] text-book">+</span>
                    <span className="link-sweep font-medium">{add.name ?? parts[add.part]?.name}</span>
                  </span>
                  <span className="mt-1 block pl-5 text-[0.9rem] leading-relaxed text-fg-muted">{rich(add.why)}</span>
                </button>
              </li>
            ))}
          </Block>
        )}
        {stage.notYet.length > 0 && (
          <Block title="Leave out for now">
            {stage.notYet.map((n) => (
              <li key={n.name} className="border-b border-line py-3 text-[0.9rem] leading-relaxed text-fg-muted">
                <span className="font-medium text-fg">{n.name}.</span> {rich(n.why)}
              </li>
            ))}
          </Block>
        )}
        <Block title={at < stages.length ? "Time to grow when" : "What comes after"}>
          {stage.grow.map((g) => (
            <li key={g} className="flex gap-3 border-b border-line py-2.5 text-[0.9rem] leading-relaxed text-fg-muted">
              <ArrowRight width={13} height={13} className="mt-1.5 shrink-0 text-book" />
              <span>{rich(g)}</span>
            </li>
          ))}
        </Block>
        {stage.also.length > 0 && (
          <Block title="Also at this size">
            {stage.also.map((a) => (
              <li key={a.text} className="border-b border-line">
                <Link href={links[a.see].href} className="block py-2.5 text-[0.9rem] leading-relaxed text-fg-muted transition-colors hover:text-fg">
                  {rich(a.text)}
                </Link>
              </li>
            ))}
          </Block>
        )}
        <p className="mt-7 text-[0.8rem] leading-relaxed text-fg-subtle">Assumes {rich(blueprint.assumes)}</p>
      </div>
      <p className="sr-only" aria-live="polite">
        {`${stage.mark} ${blueprint.unit}: ${stage.title}. ${adds.size} new parts.`}
      </p>
    </PlayerFrame>
  );
}

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mt-7">
    <h3 className="label text-fg-subtle">{title}</h3>
    <ul className="mt-2 border-t border-line">{children}</ul>
  </div>
);

/** The slider: a native range input under a drawn track, so drag, tap and keyboard all work. */
function Scale({ marks, unit, at, onChange }: { marks: string[]; unit: string; at: number; onChange: (to: number) => void }) {
  const share = (i: number) => `${(100 * i) / (marks.length - 1)}%`;
  return (
    <div className="shrink-0 border-t border-line bg-surface px-7 pb-3 pt-4 sm:px-10">
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-line-strong" aria-hidden>
          <div className="h-full rounded-full bg-book transition-[width] duration-500 [transition-timing-function:var(--ease)]" style={{ width: share(at - 1) }} />
        </div>
        {marks.map((mark, i) => (
          <span key={mark} className={cn("absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors duration-500", i < at ? "bg-book" : "bg-fg-subtle")} style={{ left: share(i) }} aria-hidden />
        ))}
        <span
          className="pointer-events-none absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-book shadow-[0_0_0_1.5px_var(--book)] transition-[left] duration-500 [transition-timing-function:var(--ease)]"
          style={{ left: share(at - 1) }}
          aria-hidden
        />
        <input
          type="range"
          min={1}
          max={marks.length}
          step={1}
          value={at}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={`Scale, in ${unit}`}
          aria-valuetext={`${marks[at - 1]} ${unit}`}
          className="absolute -inset-x-2.5 inset-y-0 w-[calc(100%+1.25rem)] cursor-grab opacity-0 active:cursor-grabbing"
        />
      </div>
      <div className="relative mt-1.5 h-5" aria-hidden>
        {marks.map((mark, i) => (
          <button key={mark} type="button" tabIndex={-1} onClick={() => onChange(i + 1)} className={cn("label absolute -translate-x-1/2 px-1 transition-colors", i + 1 === at ? "text-fg" : "text-fg-subtle hover:text-fg")} style={{ left: share(i) }}>
            {mark}
          </button>
        ))}
      </div>
    </div>
  );
}
