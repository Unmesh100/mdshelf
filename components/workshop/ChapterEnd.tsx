"use client";

import { useEffect, useRef, useState } from "react";
import { recordRead, useWorkshop } from "@/lib/workshop/progress";

/**
 * The end of a chapter: marks it read once the reader reaches it, and holds
 * a notes pad saved in this browser under "notes:<book>/<chapter>".
 */
export function ChapterEnd({ book, chapter }: { book: string; chapter: string }) {
  const ref = `${book}/${chapter}`;
  const key = `notes:${ref}`;
  const end = useRef<HTMLDivElement>(null);
  const read = !!useWorkshop().reads[ref];
  const [text, setText] = useState("");
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- notes live in this browser; read once after hydration
    setText(localStorage.getItem(key) ?? "");
  }, [key]);

  useEffect(() => {
    const el = end.current;
    if (!el || read) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        recordRead(ref);
        seen.disconnect();
      }
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref, read]);

  const edit = (value: string) => {
    setText(value);
    setSaved("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (value.trim()) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
      setSaved("saved");
    }, 400);
  };

  return (
    <section aria-labelledby="notes-title" className="mt-16 rounded-xl bg-surface p-5 sm:p-7">
      <div ref={end} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="notes-title" className="head text-xl">
          Your notes
        </h2>
        <span className="text-[0.9375rem] text-fg-subtle" aria-live="polite">
          {read ? "Chapter read. " : ""}
          {saved === "saving" ? "Saving…" : saved === "saved" ? "Saved in this browser." : "Kept in this browser."}
        </span>
      </div>
      <textarea
        value={text}
        onChange={(e) => edit(e.target.value)}
        rows={text.split("\n").length > 5 ? 12 : 5}
        placeholder="What do you want to remember from this chapter? Questions to come back to?"
        aria-labelledby="notes-title"
        className="field mt-4 p-4 leading-relaxed"
      />
    </section>
  );
}
