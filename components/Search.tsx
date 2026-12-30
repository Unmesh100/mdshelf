"use client";

import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type Found, searchElsewhere, useDesk, useLookup } from "@/lib/desk";
import { bookStyle } from "@/lib/format";
import { useProgress } from "@/lib/lab/progress";
import { isLab, KIND_LABEL, search, type SearchEntry, termsOf } from "@/lib/search";
import { usePresence } from "@/lib/use-presence";
import { cn } from "@/lib/utils";
import { ArrowUpRight, CloseIcon, SearchIcon } from "./icons";

let indexPromise: Promise<SearchEntry[] | null> | null = null;
/** Fetch the index once; resolves to null on failure so the next open retries. */
function loadIndex() {
  indexPromise ??= fetch("/search-index.json")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<SearchEntry[]>;
    })
    .catch(() => {
      indexPromise = null;
      return null;
    });
  return indexPromise;
}

/** Wrap the matched query terms in <mark>. */
function highlight(text: string, terms: string[]) {
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "ig");
  return text.split(re).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="bg-transparent text-accent underline decoration-1 underline-offset-2">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

const SUGGESTIONS = ["caching", "sharding", "rate limiting", "load balancing", "message queues"];
const PAGE = 7;

/** What a row of the list opens: a page here, the same words looked up elsewhere, or a page found there. */
type Row = { at: "here"; entry: SearchEntry } | { at: "desk" } | { at: "elsewhere"; page: Found };

export function Search() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchEntry[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const { mounted, closing } = usePresence(open, 260);
  const [selected, setSelected] = useState(0);
  const desk = useDesk();
  const { asking, asked, reply, error, look, stop } = useLookup<Found[]>();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const openSearch = useCallback(() => {
    setOpen(true);
    setStatus((st) => (st === "ready" ? st : "loading"));
    loadIndex().then((entries) => {
      if (entries) {
        setIndex(entries);
        setStatus("ready");
      } else {
        setStatus("error");
      }
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openSearch();
      } else if (e.key === "/" && !open && !/^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        openSearch();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, openSearch]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => inputRef.current?.focus());
    // Escape closes from anywhere in the dialog, not only the input.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open]);

  const terms = useMemo(() => termsOf(query), [query]);
  const { lessons: progress } = useProgress();

  const results = useMemo(() => {
    if (terms.length) return search(index, terms);
    // Nothing typed yet: unfinished lessons (or the first one), then the books.
    const lessons = index.filter((e) => e.kind === "lesson" && e.book === "lab");
    const open = lessons
      .map((e) => ({ e, p: progress[e.href.split("/")[3]] }))
      .filter((l) => l.p && !l.p.done)
      .sort((a, b) => b.p.when - a.p.when)
      .slice(0, 3)
      .map(({ e, p }) => ({ ...e, href: `${e.href}#step-${p.at}`, chapter: `Step ${p.at}` }));
    return [...(open.length ? open : lessons.slice(0, 1)), ...index.filter((e) => e.kind === "chapter" && e.number === 1)];
  }, [index, terms, progress]);

  const words = query.trim();
  const pages = asked === words ? reply : null;
  const rows: Row[] = [
    ...results.map((entry) => ({ at: "here" as const, entry })),
    ...(desk && status === "ready" && words.length > 1 && !pages ? [{ at: "desk" as const }] : []),
    ...(pages ?? []).map((page) => ({ at: "elsewhere" as const, page })),
  ];

  useEffect(() => {
    setSelected(0);
    stop();
  }, [query, stop]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  const go = (entry: SearchEntry) => {
    close();
    const [path, hash] = entry.href.split("#");
    // Another step of the lesson already open: only the hash changes, and the player listens for that.
    if (isLab(entry) && hash && window.location.pathname === path) window.location.hash = hash;
    else router.push(entry.href);
  };

  const pick = (row: Row) => {
    if (row.at === "here") go(row.entry);
    else if (row.at === "desk") {
      if (!asking) void look(words, (signal) => searchElsewhere(words, signal)).then((found) => found && setSelected(found.length ? results.length : 0));
    }
    // The dialog stays open, so that a few pages can be opened one after another.
    else window.open(row.page.url, "_blank", "noopener,noreferrer");
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    // Arrow keys wrap: down from the last result goes to the first, up from the first to the last.
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (rows.length) setSelected((s) => (s + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length) setSelected((s) => (s - 1 + rows.length) % rows.length);
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      const by = e.key === "PageDown" ? PAGE : -PAGE;
      setSelected((s) => Math.max(0, Math.min(rows.length - 1, s + by)));
    } else if (e.key === "Enter" && rows[selected]) {
      pick(rows[selected]);
    }
  };

  const option = (i: number) => ({ index: i, selected: i === selected, onMouseMove: () => setSelected(i), onClick: () => pick(rows[i]) });

  return (
    <>
      <button type="button" onClick={openSearch} className="search-trigger flex h-10 items-center gap-2 rounded-[2px] px-2 text-[0.9375rem] font-medium text-fg-muted transition-colors hover:bg-sunken hover:text-fg sm:px-2.5" aria-keyshortcuts="Meta+K Control+K">
        <SearchIcon />
        <span className="max-md:sr-only">Search</span>
        <kbd aria-hidden className="hidden font-sans text-fg-subtle lg:inline">⌘K</kbd>
      </button>

      {mounted &&
        createPortal(
          <div
            data-state={closing ? "closing" : "open"}
            className="search-overlay fixed inset-0 z-[80] flex items-start justify-center bg-black/50 p-3 pt-[7vh] sm:p-6 sm:pt-[12vh]"
            onMouseDown={(e) => e.target === e.currentTarget && close()}
            role="dialog"
            aria-modal="true"
            aria-label="Search"
          >
            <div className="search-panel flex max-h-[76vh] w-full max-w-[44rem] flex-col overflow-hidden rounded-xl bg-bg text-fg">
              <div className="flex items-center gap-3 border-b border-line pl-5 pr-3">
                <SearchIcon width={20} height={20} className="shrink-0 text-fg-subtle" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={onInputKey}
                  placeholder="Search books, lessons and puzzles"
                  className="h-16 w-full min-w-0 bg-transparent text-lg outline-none placeholder:text-fg-subtle focus-visible:outline-none sm:text-xl"
                  aria-label="Search query"
                  aria-controls="search-results"
                  aria-activedescendant={rows[selected] ? `search-result-${selected}` : undefined}
                />
                <button type="button" onClick={close} className="icon-btn" aria-label="Close search">
                  <CloseIcon />
                </button>
              </div>

              {/* What to say when there is nothing to list. */}
              {status === "error" && (
                <div className="px-3 py-14 text-center">
                  <p className="head text-lg">Search could not load</p>
                  <p className="mt-1 text-fg-muted">Check your connection, then open search again.</p>
                </div>
              )}
              {status === "loading" && <div className="px-3 py-14 text-center text-fg-muted">Loading…</div>}
              {status === "ready" && query && results.length === 0 && rows.length > 0 && <p className="px-5 pt-5 text-fg-muted">Nothing on mdshelf for “{words}”.</p>}
              {status === "ready" && query && rows.length === 0 && (
                <div className="px-3 py-14 text-center">
                  <p className="head text-lg">Nothing found for “{words}”</p>
                  <p className="mt-1 text-fg-muted">Try one of these instead.</p>
                  <p className="mt-5 flex flex-wrap justify-center gap-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setQuery(s);
                          inputRef.current?.focus();
                        }}
                        className="btn"
                      >
                        {s}
                      </button>
                    ))}
                  </p>
                </div>
              )}

              <ul ref={listRef} id="search-results" role="listbox" aria-label="Results" hidden={!rows.length} className="scroll-thin flex-1 overflow-y-auto overscroll-contain p-2">
                {results.map((r, i) => (
                  <Fragment key={`${r.kind}${r.title}${r.href}`}>
                    {(i === 0 || isLab(r) !== isLab(results[i - 1])) && (
                      <li role="presentation" className="label px-3 pb-1.5 pt-4 text-fg-subtle first:pt-2">
                        {query ? (isLab(r) ? "To practise" : "In the books") : isLab(r) ? (r.chapter.startsWith("Step") ? "Carry on in the Lab" : "Start in the Lab") : "Start a book"}
                      </li>
                    )}
                    <Option {...option(i)} style={bookStyle(r.accent)}>
                      <span className="w-1.5 shrink-0 rounded-[2px] bg-book" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{highlight(r.title, terms)}</span>
                        <span className="block truncate text-[0.9375rem] text-fg-muted">
                          {r.kind === "chapter" ? `${r.bookShort}, chapter ${r.number}` : `${isLab(r) ? KIND_LABEL[r.kind] : r.bookShort}: ${r.chapter}`}
                        </span>
                      </span>
                    </Option>
                  </Fragment>
                ))}
                {rows.length > results.length && (
                  <li role="presentation" className="label px-3 pb-1.5 pt-4 text-fg-subtle first:pt-2">
                    Elsewhere
                  </li>
                )}
                {rows[results.length]?.at === "desk" && (
                  <Option {...option(results.length)}>
                    <SearchIcon className="mt-1 shrink-0 text-fg-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{asking ? `Looking up “${words}”…` : `Look up “${words}”`}</span>
                      <span className="block text-[0.9375rem] text-fg-muted">{(asked === words && error) || "On the sites we trust: engineers’ own blogs, manuals, papers and courses"}</span>
                    </span>
                  </Option>
                )}
                {pages?.map((page, i) => (
                  <Option key={page.url} {...option(results.length + i)}>
                    <ArrowUpRight className="mt-1 shrink-0 text-fg-subtle" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{page.title}</span>
                      <span className="block truncate text-[0.9375rem] text-fg-muted">
                        {page.site}
                        {page.passage && `: ${page.passage}`}
                      </span>
                    </span>
                  </Option>
                ))}
              </ul>
              {pages?.length === 0 && <p className={cn("px-5 pb-5 pt-2 text-fg-muted", !results.length && "text-center")}>The sites we trust have nothing on “{words}” either.</p>}
              <p className="sr-only" role="status">
                {asking ? `Looking up ${words}` : (error ?? (pages ? `${pages.length} found elsewhere` : ""))}
              </p>

              <p className="hidden border-t border-line px-5 py-3 text-[0.9375rem] text-fg-subtle sm:block">Move with the arrow keys, open with Enter.</p>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

type OptionProps = { index: number; selected: boolean; onMouseMove: () => void; onClick: () => void; style?: React.CSSProperties; children: React.ReactNode };

/** One row of the list. The search box keeps the focus and names the chosen row, so a row takes none itself. */
function Option({ index, selected, children, ...rest }: OptionProps) {
  return (
    <li id={`search-result-${index}`} data-index={index} role="option" aria-selected={selected} className={cn("flex cursor-pointer items-stretch gap-3.5 rounded-lg px-3 py-2.5", selected && "bg-sunken")} {...rest}>
      {children}
    </li>
  );
}
