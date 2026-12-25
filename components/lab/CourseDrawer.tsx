"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, ListIcon } from "@/components/icons";
import type { Outline } from "@/lib/lab/catalog";
import { usePresence } from "@/lib/use-presence";
import { CourseOutline } from "./CourseOutline";

const EXIT_MS = 200;

/** A button that slides the course outline in from the left. */
export function CourseDrawer({ outline, current, className, children }: { outline: Outline; current: string; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, EXIT_MS);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    close.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={className}>
        {children ?? (
          <>
            <ListIcon width={15} height={15} /> Course
          </>
        )}
      </button>
      {mounted &&
        createPortal(
          <div className="sheet fixed inset-0 z-[95]" data-state={closing ? "closing" : "open"} role="dialog" aria-modal="true" aria-label="Course">
            <div className="sheet-backdrop absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <div className="sheet-panel absolute inset-y-0 left-0 flex w-[min(23rem,88vw)] flex-col bg-bg">
              <div className="flex h-[var(--header-h)] shrink-0 items-center justify-between border-b border-line px-5">
                <span className="head text-lg">The course</span>
                <button
                  ref={close}
                  type="button"
                  onClick={() => setOpen(false)}
                  className="icon-btn -mr-2"
                  aria-label="Close course list"
                >
                  <CloseIcon width={18} height={18} />
                </button>
              </div>
              <div data-outline-scroll className="scroll-thin flex-1 overflow-y-auto overscroll-contain px-5 py-6">
                <CourseOutline outline={outline} current={current} onNavigate={() => setOpen(false)} />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
