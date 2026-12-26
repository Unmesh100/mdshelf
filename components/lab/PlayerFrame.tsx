import type { ReactNode, Ref } from "react";
import { Gutter } from "@/components/Gutter";
import { bookStyle } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Diagram on the left, words on the right, and a bar of actions that stays in
 * reach. On small screens the two stack and the bar sticks to the bottom.
 */
export function PlayerFrame({
  accent,
  full,
  aside,
  stage,
  children,
  footer,
  ref,
  guideRef,
  label = "Guide",
}: {
  accent: string;
  full?: boolean;
  aside?: ReactNode;
  stage: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  ref?: Ref<HTMLDivElement>;
  guideRef?: Ref<HTMLDivElement>;
  label?: string;
}) {
  return (
    <div
      ref={ref}
      style={bookStyle(accent)}
      className={cn("relative flex flex-col bg-bg lg:flex-row", full ? "lab-full overflow-y-auto lg:overflow-hidden" : "lg:h-[calc(100dvh-var(--header-h)-3rem-1px)] lg:min-h-[35rem]")}
    >
      {!full && aside}
      <section className="flex min-w-0 flex-col border-line max-lg:h-[clamp(21rem,51svh,32rem)] max-lg:shrink-0 max-lg:border-b lg:flex-1 lg:border-r" aria-label="Diagram">
        {stage}
      </section>
      <Gutter axis="x" resizes="next" name="--guide" unit="px" initial={416} min={300} max={(total) => total - 420} id="lab-guide" label="Resize the diagram and the guide" />
      <section className="flex min-h-0 flex-col lg:w-[var(--guide,26rem)] lg:shrink-0" aria-label={label}>
        <div ref={guideRef} className={cn("scroll-thin min-h-0 flex-1 px-5 pt-4 sm:px-8 lg:pt-6 lg:overflow-y-auto lg:overscroll-contain", footer ? "pb-[calc(7rem+var(--badge))] lg:pb-8" : "pb-[calc(2.5rem+var(--badge))]")}>
          {children}
        </div>
        {footer && (
          <div
            className={cn(
              "flex shrink-0 items-center gap-2 border-t border-line bg-bg px-5 pt-3 pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--badge))] sm:px-8 max-lg:bottom-0 max-lg:z-30 print:hidden",
              full ? "max-lg:sticky" : "max-lg:fixed max-lg:inset-x-0",
            )}
          >
            {footer}
          </div>
        )}
      </section>
    </div>
  );
}

/** The square button for stepping back, beside the main one. */
export const STEP_BUTTON = "btn w-12 shrink-0 !px-0 disabled:pointer-events-none disabled:opacity-35";
