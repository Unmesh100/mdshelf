"use client";

import { usePathname } from "next/navigation";
import type { NavBook } from "@/lib/content";
import { ChapterList } from "./ChapterList";

/** The spine of the open book, down the left side of a chapter. The book's own page needs none. */
export function BookRail({ book }: { book: NavBook }) {
  const chapter = usePathname().split("/")[2];
  if (!chapter) return null;
  return (
    <aside style={{ viewTransitionName: "book-rail" }} className="cloth sticky top-[var(--header-h)] hidden h-[calc(100dvh-var(--header-h))] w-[18.5rem] shrink-0 text-on-book lg:block print:hidden">
      <div className="h-full overflow-y-auto overscroll-contain px-3 pb-8 pt-7 [scrollbar-color:var(--book-mid)_transparent] [scrollbar-width:thin]" data-lenis-prevent>
        <ChapterList book={book} current={chapter} />
      </div>
    </aside>
  );
}
