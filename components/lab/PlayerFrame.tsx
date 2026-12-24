import type { ReactNode, Ref } from "react";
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
      className={cn("flex flex-col bg-bg lg:flex-row", full ? "lab-full overflow-y-auto lg:overflow-hidden" : "lg:h-[calc(100dvh-var(--header-h)-3rem-1px)] lg:min-h-[35rem]")}
    >
      {!full && aside}
      <section className="flex min-w-0 flex-col border-line max-lg:h-[clamp(21rem,51svh,32rem)] max-lg:shrink-0 max-lg:border-b lg:flex-1 lg:border-r" aria-label="Diagram">
        {stage}
      </section>
      <section className="flex min-h-0 flex-col lg:w-[25rem] lg:shrink-0 xl:w-[27rem]" aria-label={label}>
        <div ref={guideRef} className={cn("scroll-thin min-h-0 flex-1 px-5 pt-4 sm:px-8 lg:pt-6 lg:overflow-y-auto lg:overscroll-contain lg:pb-8", footer ? "pb-28" : "pb-10")}>
          {children}
        </div>
        {footer && (
          <div
            className={cn(
              "flex shrink-0 items-center gap-2 border-t border-line bg-bg px-5 py-3 sm:px-8 max-lg:bottom-0 max-lg:z-30 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] print:hidden",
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

export const ROUND_BUTTON =
  "grid size-12 shrink-0 place-items-center rounded-full border border-line-strong text-fg-muted transition-colors hover:bg-sunken hover:text-fg disabled:opacity-35 disabled:hover:bg-transparent";
export const PILL_BUTTON =
  "label inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-fg-muted transition-colors hover:bg-sunken hover:text-fg";
