"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { NavBook } from "@/lib/content";
import { bookStyle, OPEN_MENU_EVENT } from "@/lib/format";

/** The chapters of the open book, set on its cloth. */
export function ChapterList({ book, current, onNavigate }: { book: NavBook; current?: string; onNavigate?: () => void }) {
  const active = useRef<HTMLAnchorElement>(null);

  // Keep the current chapter visible inside its own scroll box, without moving the page.
  useEffect(() => {
    const item = active.current;
    if (!item) return;
    let box: HTMLElement | null = item.parentElement;
    while (box && !/(auto|scroll)/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
    if (!box) return;
    const top = item.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    if (top < box.scrollTop || top + item.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 3;
  }, [current]);

  return (
    <nav aria-label={`${book.title} chapters`} style={bookStyle(book.accent)} className="[--accent:var(--on-book)]">
      <Link href={`/${book.slug}/`} onClick={onNavigate} className="display block rounded-md px-3 text-[2rem] leading-[0.98]">
        {book.lines.map((line) => (
          <span key={line} className="block">
            {line}{" "}
          </span>
        ))}
      </Link>
      <ol className="mt-7 space-y-px">
        {book.chapters.map((ch) => {
          const on = ch.slug === current;
          return (
            <li key={ch.slug}>
              <Link
                ref={on ? active : undefined}
                href={`/${book.slug}/${ch.slug}/`}
                onClick={onNavigate}
                aria-current={on ? "page" : undefined}
                className={`grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline rounded-md px-3 py-[0.4375rem] text-[0.9375rem] leading-snug tabular-nums ${
                  on ? "bg-on-book font-semibold text-[color:var(--book)]" : "transition-colors duration-150 hover:bg-[color-mix(in_oklab,var(--on-book)_14%,transparent)]"
                }`}
              >
                <span>{ch.number}</span>
                <span>{ch.title}</span>
              </Link>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        onClick={() => {
          onNavigate?.();
          window.dispatchEvent(new Event(OPEN_MENU_EVENT));
        }}
        className="mx-3 mt-6 min-h-10 text-[0.9375rem] font-medium underline decoration-1 underline-offset-4"
      >
        All six books
      </button>
    </nav>
  );
}
