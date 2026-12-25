"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { NavBook } from "@/lib/content";
import { usePresence } from "@/lib/use-presence";
import { CloseIcon, ListIcon } from "./icons";
import { ChapterList } from "./ChapterList";

/** Matches the closing animation of `.sheet` in globals.css. */
const EXIT_MS = 200;

/** Sticky chapter bar and slide-in chapter list, for screens too narrow for the rail. */
export function MobileNav({ book }: { book: NavBook }) {
  const pathname = usePathname();
  const chapter = book.chapters.find((c) => c.slug === pathname.split("/")[2]);
  const [open, setOpen] = useState(false);
  const { mounted, closing } = usePresence(open, EXIT_MS);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!chapter) return null;
  return (
    <>
      <div data-chapter-bar className="sticky top-[var(--header-h)] z-30 bg-book text-on-book lg:hidden print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex h-11 w-full items-center gap-3 px-5 text-left text-[0.9375rem] font-medium sm:px-8"
          aria-expanded={open}
        >
          <ListIcon className="shrink-0" />
          <span className="tabular-nums">
            <span className="sr-only">Chapter </span>
            {chapter.number}
          </span>{" "}
          <span className="truncate">{chapter.title}</span>
          <span className="sr-only">, open the chapter list</span>
        </button>
      </div>

      {mounted && (
        <div className="sheet fixed inset-0 z-50 lg:hidden" data-state={closing ? "closing" : "open"} role="dialog" aria-modal="true" aria-label="Chapters">
          <div className="sheet-backdrop absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="sheet-panel absolute inset-y-0 left-0 flex w-[min(22rem,88vw)] flex-col bg-book text-on-book">
            <div className="flex h-[var(--header-h)] shrink-0 items-center justify-end px-3">
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center rounded-[7px]" aria-label="Close chapter list">
                <CloseIcon width={20} height={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-2 pb-8" data-lenis-prevent>
              <ChapterList book={book} current={chapter.slug} onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
