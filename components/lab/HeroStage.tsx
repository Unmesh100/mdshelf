"use client";

import { useEffect, useRef, useState } from "react";
import { HERO } from "@/lib/lab/content/hero";
import { cn } from "@/lib/utils";
import { StageView } from "./StageView";

const SCENES = HERO.map((h) => h.scene);
const HOLD_MS = 6200;

/** Plays the landing diagram on a loop until the reader takes over. */
export function HeroStage() {
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      const rect = box.current?.getBoundingClientRect();
      const visible = !document.hidden && rect && rect.bottom > 0 && rect.top < window.innerHeight;
      if (visible) setAt((i) => (i + 1) % HERO.length);
    }, HOLD_MS);
    return () => clearInterval(t);
  }, [auto]);

  return (
    <div ref={box} className="overflow-hidden rounded-xl bg-bg shadow-[0_0_0_1px_var(--line-strong)]">
      <StageView bare scenes={SCENES} scene={SCENES[at]} className="h-[min(58svh,33rem)] min-h-[20rem]" />
      <div className="flex items-center justify-between gap-4 border-t border-line bg-bg px-4 py-3 sm:px-5">
        <p key={at} className="lab-swap head text-lg">
          {HERO[at].caption}
        </p>
        <div className="flex shrink-0 gap-1">
          {HERO.map((h, i) => (
            <button
              key={h.caption}
              type="button"
              aria-label={h.caption}
              aria-current={i === at ? "step" : undefined}
              onClick={() => {
                setAuto(false);
                setAt(i);
              }}
              className="group grid h-8 w-7 place-items-center"
            >
              <span className={cn("h-[3px] w-full origin-bottom rounded-[2px] transition-[background-color,scale] duration-200 group-hover:scale-y-[1.8] group-focus-visible:scale-y-[1.8]", i === at ? "bg-accent" : "bg-line-strong group-hover:bg-accent/60")} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
