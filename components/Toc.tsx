"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { anchorOffset, scrollToTarget } from "@/lib/scroll";
import type { TocItem } from "@/lib/markdown";
import { ArrowUp, ChevronDown } from "./icons";

function useScrollState(toc: TocItem[]) {
  const [active, setActive] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  // A stable key so the scroll listener is attached once per page, not on every render.
  const key = useMemo(() => toc.map((t) => t.id).join("|"), [toc]);

  useEffect(() => {
    const headings = key
      .split("|")
      .map((id) => document.getElementById(id))
      .filter((h): h is HTMLElement => !!h);
    const onScroll = () => {
      const offset = anchorOffset() + 12;
      let current: string | null = headings[0]?.id ?? null;
      for (const h of headings) {
        if (h.getBoundingClientRect().top - offset <= 0) current = h.id;
        else break;
      }
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY >= max - 2) current = headings.at(-1)?.id ?? current;
      setActive(current);
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [key]);

  return { active, progress };
}

/** Past this many headings, subsections are listed only under the section being read. */
const LONG_TOC = 40;

function visibleItems(toc: TocItem[], active: string | null): TocItem[] {
  if (toc.length <= LONG_TOC) return toc;
  let section = "";
  const parent = toc.map((t) => (t.depth === 2 ? (section = t.id) : section));
  const open = parent[toc.findIndex((t) => t.id === active)];
  return toc.filter((t, i) => t.depth === 2 || parent[i] === open);
}

function TocList({ toc, active, onPick }: { toc: TocItem[]; active: string | null; onPick?: () => void }) {
  return (
    <ul>
      {visibleItems(toc, active).map((item) => {
        const on = active === item.id;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={on ? "location" : undefined}
              onClick={onPick}
              className={`block py-[0.3125rem] text-[0.875rem] leading-snug transition-colors duration-150 max-xl:py-2 max-xl:text-base ${item.depth === 3 ? "pl-4" : ""} ${
                on ? "font-semibold text-book" : "text-fg-muted hover:text-fg"
              }`}
            >
              {item.text}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Desktop: the chapter's sections, following the reader. */
export function Toc({ toc }: { toc: TocItem[] }) {
  const { active, progress } = useScrollState(toc);
  const list = useRef<HTMLDivElement>(null);

  // Keep the current heading in view inside the list, without moving the page.
  useEffect(() => {
    const box = list.current;
    const item = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !item) return;
    const top = item.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top > box.clientHeight * 0.75) box.scrollTop += top - box.clientHeight * 0.3;
  }, [active]);

  return (
    <nav aria-label="On this page" className="flex h-full flex-col">
      <p className="mb-3 flex items-baseline justify-between text-[0.9375rem]">
        <span className="font-semibold">On this page</span>
        <span className="tabular-nums text-fg-subtle">{Math.round(progress * 100)}%</span>
      </p>
      <div ref={list} className="scroll-thin -mr-3 min-h-0 flex-1 overflow-y-auto pr-3" data-lenis-prevent>
        <TocList toc={toc} active={active} />
      </div>
      <button type="button" onClick={() => scrollToTarget(0)} className="mt-4 flex min-h-10 items-center gap-2 self-start text-[0.9375rem] text-fg-muted transition-colors hover:text-fg">
        <ArrowUp width={16} height={16} /> Back to top
      </button>
    </nav>
  );
}

/** Small screens: the same list, folded above the article. */
export function MobileToc({ toc }: { toc: TocItem[] }) {
  const [open, setOpen] = useState(false);
  const { active } = useScrollState(toc);
  if (!toc.length) return null;
  return (
    <div className="mx-auto mb-10 max-w-[40rem] rounded-lg bg-surface xl:hidden print:hidden">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex min-h-12 w-full items-center justify-between px-4" aria-expanded={open}>
        <span className="font-medium">On this page: {toc.filter((t) => t.depth === 2).length} sections</span>
        <ChevronDown className={`text-fg-subtle transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="scroll-thin max-h-[55vh] overflow-y-auto px-4 pb-4" data-lenis-prevent>
          <TocList toc={toc} active={active} onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
