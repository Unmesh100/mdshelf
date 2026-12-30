"use client";

import { useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LANG_NAMES } from "@/lib/workshop/langs";
import { status, subscribe, type Lang, type Status } from "@/lib/workshop/runner";
import { cn } from "@/lib/utils";

/** Loading state of one language's runner, for showing "Python is loading". */
export function useRuntime(lang: Lang): Status {
  return useSyncExternalStore(subscribe, () => status(lang).status, () => "idle" as Status);
}

export function RuntimeBadge({ lang }: { lang: Lang }) {
  const s = useRuntime(lang);
  const text =
    s === "loading"
      ? lang === "python"
        ? "Loading Python (about 10 MB, once)…"
        : `Loading ${LANG_NAMES[lang]}…`
      : s === "failed"
        ? `${LANG_NAMES[lang]} could not load. Check your connection and try again.`
        : s === "ready"
          ? `${LANG_NAMES[lang]} ready`
          : `${LANG_NAMES[lang]} loads when you run`;
  return (
    <span className={cn("label inline-flex items-center gap-2", s === "failed" ? "text-bad" : "text-fg-subtle")} role="status">
      {(s === "ready" || s === "loading") && <span className={cn("size-2 rounded-full", s === "ready" ? "bg-good" : "animate-pulse bg-warn")} aria-hidden />}
      {text}
    </span>
  );
}

/** A sentence of content in which `backticks` mark code. */
export function Inline({ text }: { text: string }) {
  return text.split("`").map((part, k) => (k % 2 ? <code key={k} className="code-inline">{part}</code> : part));
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "ink" | "line" | "quiet"; size?: "sm" | "md" };

export function Btn({ tone = "line", size = "md", className, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "shrink-0 disabled:pointer-events-none disabled:opacity-45",
        // Ink and line buttons share the site's flood; quiet ones stay a utility.
        tone === "ink" && "btn-ink",
        tone === "line" && "btn",
        tone === "quiet" && "inline-flex items-center justify-center gap-2 rounded-[2px] font-semibold text-fg-muted transition-[background-color,color,scale] duration-150 hover:bg-sunken hover:text-fg active:scale-[0.97]",
        size === "sm" ? "min-h-9 px-3 text-[0.9375rem]" : "min-h-11 px-4 text-base",
        className,
      )}
    />
  );
}

/**
 * The button of a form that asks something. It sends the question and, while the reply is on its way,
 * stops it. One button all along and never `disabled`, so that a reader on a keyboard keeps their place.
 */
export function AskBtn({ asking, ready, stop, size, children }: { asking: boolean; ready: boolean; stop: () => void; size?: BtnProps["size"]; children: ReactNode }) {
  return (
    <Btn
      size={size}
      tone={asking ? "line" : "ink"}
      type={asking ? "button" : "submit"}
      aria-disabled={!asking && !ready}
      className="aria-disabled:pointer-events-none aria-disabled:opacity-45"
      onClick={(e) => {
        // Stopping turns this back into a button that sends before the browser is done with the click, which
        // would then ask the same thing again. Enter in the box arrives here as a click too.
        if (asking || !ready) e.preventDefault();
        if (asking) stop();
      }}
    >
      {asking ? "Stop" : children}
    </Btn>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  className,
}: {
  tabs: { id: T; label: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("no-scrollbar flex items-stretch gap-5 overflow-x-auto", className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => {
            const i = tabs.findIndex((x) => x.id === value);
            if (e.key === "ArrowRight") onChange(tabs[(i + 1) % tabs.length].id);
            if (e.key === "ArrowLeft") onChange(tabs[(i - 1 + tabs.length) % tabs.length].id);
          }}
          className="bar-link shrink-0 gap-1.5 py-3"
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** How much is done, in words with a bar under them. */
export function Meter({ done, total, unit }: { done: number; total: number; unit: string }) {
  return (
    <span className="block tabular-nums">
      <span className="block text-[0.9375rem] text-fg-subtle">
        {done} of {total} {unit}
      </span>
      <span className="mt-1.5 block h-2 w-full rounded-[2px] bg-sunken" aria-hidden>
        <span className="block h-full rounded-[2px] bg-good" style={{ width: `${(100 * Math.min(done, total)) / Math.max(1, total)}%` }} />
      </span>
    </span>
  );
}

/** A value as short readable text: JSON, shortened in the middle when long. */
export function show(value: unknown, max = 160): string {
  let s: string;
  try {
    s = value === undefined ? "undefined" : JSON.stringify(value);
  } catch {
    s = String(value);
  }
  if (s === undefined) s = String(value);
  return s.length > max ? `${s.slice(0, Math.floor(max * 0.6))} … ${s.slice(-Math.floor(max * 0.3))}` : s;
}

/** How big an argument is, for describing hidden inputs too long to print. */
export function sizeOf(value: unknown): string {
  if (Array.isArray(value)) return `a list of ${value.length.toLocaleString()} items`;
  if (typeof value === "string") return `text of ${value.length.toLocaleString()} characters`;
  return show(value, 40);
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line-strong px-1 font-mono text-[0.8125rem] text-fg-subtle">{children}</kbd>;
}

/** "⌘" on Apple devices, "Ctrl" elsewhere. */
export function useModKey(): string {
  return useSyncExternalStore(
    () => () => {},
    () => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}
