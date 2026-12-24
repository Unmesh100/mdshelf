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
    <section aria-labelledby="notes-title" className="mt-20 border-t border-line pt-8">
      <div ref={end} />
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="notes-title" className="label text-fg-subtle">
          Your notes
        </h2>
        <span className="label text-fg-subtle" aria-live="polite">
          {read ? "Read · " : ""}
          {saved === "saving" ? "Saving…" : saved === "saved" ? "Saved in this browser" : "Kept in this browser"}
        </span>
      </div>
      <textarea
        value={text}
        onChange={(e) => edit(e.target.value)}
        rows={text.split("\n").length > 5 ? 12 : 5}
        placeholder="What do you want to remember from this chapter? Questions to come back to?"
        aria-labelledby="notes-title"
        className="mt-4 w-full rounded-xl border border-line-strong bg-bg p-4 text-[0.97rem] leading-relaxed outline-none focus:border-fg"
      />
    </section>
  );
}
