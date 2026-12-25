"use client";

import { type ReactNode, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ExpandIcon, FitIcon, PauseIcon, PlayIcon, ReplayIcon, ShrinkIcon } from "@/components/icons";
import { describeScene, legendOf, PACKET_NAMES } from "@/lib/lab/describe";
import type { Corner } from "@/lib/lab/layout";
import { Stage } from "@/lib/lab/stage";
import type { Metric, MetricValues, Scene } from "@/lib/lab/types";
import { cn } from "@/lib/utils";
import { Metrics } from "./Metrics";
import { noteBox, NoteCard } from "./NoteCard";

export type StageHandle = { replay: () => void; togglePause: () => void; fit: () => void };

type Props = {
  /** Every scene that may be shown, in order, so the camera can plan ahead. */
  scenes: Scene[];
  scene: Scene;
  metrics?: Metric[];
  values?: MetricValues;
  /** Node ids that can be clicked. */
  pickable?: string[];
  selected?: string | null;
  onPick?: (id: string) => void;
  onSwipe?: (direction: 1 | -1) => void;
  full?: boolean;
  onFull?: () => void;
  /** Extra line at the left of the toolbar, in place of the legend. */
  hint?: ReactNode;
  bare?: boolean;
  className?: string;
  ref?: Ref<StageHandle>;
};

const DOCK: Record<Corner, string> = { tr: "right-3 top-4", br: "bottom-4 right-3", tl: "left-3 top-4", bl: "bottom-4 left-3" };
/** Matches Tailwind's `lg`, where notes move from the text onto the stage. */
const WIDE = "(min-width: 1024px)";

function Tool({ label, onClick, children, className }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn("grid size-10 place-items-center rounded-[7px] text-fg-muted transition-colors hover:bg-sunken hover:text-fg", className)}>
      {children}
    </button>
  );
}

export function StageView({ scenes, scene, metrics, values, pickable, selected, onPick, onSwipe, full, onFull, hint, bare, className, ref }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const handlers = useRef({ onPick, onSwipe });
  const [corner, setCorner] = useState<Corner>("tr");
  const [zoomed, setZoomed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    handlers.current = { onPick, onSwipe };
  });

  useEffect(() => {
    const instance = new Stage(host.current!, {
      insets: () => ({ top: 22, right: 20, bottom: 18, left: 20 }),
      noteSize: (s) => (s.note && window.matchMedia(WIDE).matches ? noteBox(s.note) : null),
      onPlan: (plan) => setCorner(plan.corner),
      onZoom: setZoomed,
      onPick: (id) => handlers.current.onPick?.(id),
      onSwipe: (direction) => handlers.current.onSwipe?.(direction),
    });
    stage.current = instance;
    return () => {
      instance.destroy();
      stage.current = null;
    };
  }, []);

  // Readers who asked for less motion start with a still picture, and can press play.
  useEffect(() => setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);

  useEffect(() => stage.current?.frame(scenes), [scenes]);
  useEffect(() => stage.current?.goTo(scene), [scene]);
  useEffect(() => stage.current?.setPaused(paused), [paused, scene]);
  const pickKey = pickable?.join(" ");
  useEffect(() => stage.current?.setPickable(pickKey === undefined ? null : pickKey.split(" ")), [pickKey, scene]);
  useEffect(() => stage.current?.select(selected ?? null), [selected, scene]);

  const replay = () => {
    setPaused(false);
    stage.current?.replay(scenes[scenes.indexOf(scene) - 1]);
  };
  useImperativeHandle(ref, () => ({ replay, togglePause: () => setPaused((p) => !p), fit: () => stage.current?.fit() }));

  return (
    <div className={cn("lab-stage flex min-h-0 flex-col", className)}>
      {metrics && <Metrics metrics={metrics} values={values} />}
      <div className="relative min-h-0 flex-1">
        <div ref={host} className="lab-canvas" role={pickable ? "group" : "img"} aria-label={describeScene(scene)} />
        {scene.note && !bare && (
          <div key={scene.note.title} className={cn("pointer-events-none absolute hidden transition-opacity duration-300 lg:block", DOCK[corner], zoomed && "opacity-0")}>
            <NoteCard note={scene.note} docked className="lab-note" />
          </div>
        )}
      </div>
      {!bare && (
        <div className="flex h-12 shrink-0 items-center gap-3 border-t border-line pl-3 pr-2 sm:pl-5 print:hidden">
          <div role="group" aria-label="Legend" tabIndex={0} className="no-scrollbar flex min-w-0 flex-1 items-center gap-3 overflow-x-auto rounded sm:gap-4">
            {hint ??
              legendOf(scene).map((kind) => (
                <span key={kind} className="flex shrink-0 items-center gap-1.5 text-[0.8125rem] text-fg-muted">
                  <svg width="13" height="13" viewBox="-7 -7 14 14" aria-hidden>
                    <PacketShape kind={kind} />
                  </svg>
                  {PACKET_NAMES[kind]}
                </span>
              ))}
          </div>
          <div className="flex shrink-0 items-center">
            {zoomed && (
              <Tool label="Fit the diagram (0)" onClick={() => stage.current?.fit()}>
                <FitIcon width={16} height={16} />
              </Tool>
            )}
            <Tool label="Replay this step (R)" onClick={replay}>
              <ReplayIcon width={16} height={16} />
            </Tool>
            <Tool label={paused ? "Resume traffic (Space)" : "Pause traffic (Space)"} onClick={() => setPaused((p) => !p)}>
              {paused ? <PlayIcon width={16} height={16} /> : <PauseIcon width={16} height={16} />}
            </Tool>
            {onFull && (
              <Tool label={full ? "Leave full screen (F)" : "Full screen (F)"} onClick={onFull}>
                {full ? <ShrinkIcon width={16} height={16} /> : <ExpandIcon width={16} height={16} />}
              </Tool>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PacketShape({ kind }: { kind: keyof typeof PACKET_NAMES }) {
  const cls = `lab-dot is-${kind}`;
  if (kind === "write") return <rect className={cls} x="-4.500" y="-4.500" width="9" height="9" rx="1.500" />;
  if (kind === "event") return <path className={cls} d="M0-6 5.500 4.500h-11Z" />;
  if (kind === "bad") return <path className={cls} d="M-5 0 0-5 5 0 0 5Z" />;
  return <circle className={cls} r={kind === "ping" ? 4 : 5} />;
}
