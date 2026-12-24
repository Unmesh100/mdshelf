"use client";

import { useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from "react";
import { status, subscribe, type Lang, type Status } from "@/lib/workshop/runner";
import { cn } from "@/lib/utils";

/** Loading state of one language's runner, for showing "Python is loading". */
export function useRuntime(lang: Lang): Status {
  return useSyncExternalStore(subscribe, () => status(lang).status, () => "idle" as Status);
}

export const LANG_NAMES: Record<Lang, string> = { python: "Python", javascript: "JavaScript", sql: "SQL" };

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
    <span className={cn("label inline-flex items-center gap-2", s === "failed" ? "text-accent" : "text-fg-subtle")} role="status">
      <span
        className={cn("size-1.5 rounded-full", s === "ready" ? "bg-[#3f9a5b]" : s === "loading" ? "animate-pulse bg-accent" : s === "failed" ? "bg-accent" : "bg-line-strong")}
        aria-hidden
      />
      {text}
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "ink" | "line" | "quiet"; size?: "sm" | "md" };

export function Btn({ tone = "line", size = "md", className, ...rest }: BtnProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full transition-[background-color,color,border-color,opacity,transform] duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        size === "sm" ? "px-3 py-1.5 text-[0.82rem]" : "px-4 py-2 text-[0.9rem]",
        tone === "ink" && "bg-ink text-on-ink hover:opacity-90",
        tone === "line" && "border border-line-strong text-fg hover:bg-sunken",
        tone === "quiet" && "text-fg-muted hover:bg-sunken hover:text-fg",
        className,
      )}
    />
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
          className={cn("label relative flex shrink-0 items-center gap-1.5 py-3 transition-colors hover:text-fg", value === t.id ? "text-fg" : "text-fg-subtle")}
        >
          {t.label}
          <span className={cn("absolute inset-x-0 bottom-0 h-0.5 bg-accent transition-transform duration-300", value !== t.id && "scale-x-0")} aria-hidden />
        </button>
      ))}
    </div>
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
  return <kbd className="rounded border border-line-strong px-1 font-mono text-[0.72rem] text-fg-subtle">{children}</kbd>;
}

/** "⌘" on Apple devices, "Ctrl" elsewhere. */
export function useModKey(): string {
  return useSyncExternalStore(
    () => () => {},
    () => (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}
