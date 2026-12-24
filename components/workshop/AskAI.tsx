"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ask, loadKey, saveKey, type Turn } from "@/lib/workshop/ai";
import { cn } from "@/lib/utils";
import { Btn } from "./ui";

const subscribe = (fn: () => void) => {
  window.addEventListener("workshop-ai", fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener("workshop-ai", fn);
    window.removeEventListener("storage", fn);
  };
};

/** Whether the learner has added their own key. Null until the browser has been read. */
export function useHasKey(): boolean | null {
  return useSyncExternalStore(subscribe, () => !!loadKey(), () => null);
}

/** A key field, used here and on the Me page. */
export function KeyForm({ onSaved }: { onSaved?: () => void }) {
  const has = useHasKey();
  const [draft, setDraft] = useState("");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        saveKey(draft);
        setDraft("");
        onSaved?.();
      }}
    >
      <label className="block">
        <span className="text-[0.92rem] font-medium">{has ? "Replace your Anthropic API key" : "Your Anthropic API key"}</span>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={has ? "A key is saved in this browser" : "sk-ant-…"}
          className="mt-2 w-full rounded-lg border border-line-strong bg-bg px-3 py-2 font-mono text-[0.85rem] outline-none focus:border-fg"
        />
      </label>
      <p className="text-[0.82rem] leading-relaxed text-fg-subtle">
        It stays in this browser, is left out of progress exports, and is sent only to api.anthropic.com. Usage is billed to your own Claude Console account. Anyone using this browser profile can read it, so do not save it on a shared computer.
      </p>
      <div className="flex gap-2">
        <Btn size="sm" tone="ink" type="submit" disabled={!draft.trim()}>
          Save key
        </Btn>
        {has && (
          <Btn size="sm" type="button" onClick={() => window.confirm("Remove the saved key from this browser?") && saveKey("")}>
            Remove key
          </Btn>
        )}
      </div>
    </form>
  );
}

/**
 * Ask Claude about what is on the page. `context` is read at the moment of
 * asking, so it can include the learner's current code and results.
 */
export function AskAI({
  title = "Ask AI",
  system,
  context,
  starter,
  className,
  startOpen = false,
}: {
  title?: string;
  system: string;
  context: () => string;
  starter?: string;
  className?: string;
  startOpen?: boolean;
}) {
  const has = useHasKey();
  const [open, setOpen] = useState(startOpen);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState(starter ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    // In braces on purpose: newer browsers return a promise here, which React would take for a cleanup function.
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns]);

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    const history: Turn[] = [...turns, { role: "user", text }];
    setTurns([...history, { role: "assistant", text: "" }]);
    setDraft("");
    setError(null);
    setBusy(true);
    abort.current = new AbortController();
    try {
      const reply = await ask({
        system,
        context: context(),
        turns: history,
        signal: abort.current.signal,
        onText: (piece) =>
          setTurns((all) => {
            const copy = [...all];
            copy[copy.length - 1] = { role: "assistant", text: copy[copy.length - 1].text + piece };
            return copy;
          }),
      });
      // Stopped before a word arrived: take the question back rather than keep an empty reply.
      if (!reply) {
        setTurns(turns);
        setDraft(text);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      // Drop the empty reply and give the question back, so it can be sent again.
      setTurns((all) => (all[all.length - 1]?.text ? all : all.slice(0, -2)));
      setDraft(text);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className={className}>
        <Btn size="sm" onClick={() => setOpen(true)}>
          {title}
        </Btn>
      </div>
    );
  }

  return (
    <section aria-label={title} className={cn("rounded-xl border border-line-strong p-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="label text-fg-subtle">{title}</p>
        {!startOpen && (
          <button type="button" className="text-[0.85rem] text-fg-subtle hover:text-fg" onClick={() => (abort.current?.abort(), setOpen(false))}>
            Close
          </button>
        )}
      </div>
      {has === false && (
        <div className="mt-3">
          <p className="mb-4 text-[0.92rem] text-fg-muted">The AI helper is off until you add your own Anthropic API key. You can also manage it on <Link href="/me/#ai" className="underline">your page</Link>.</p>
          <KeyForm />
        </div>
      )}
      {has && (
        <>
          {turns.length > 0 && (
            <div className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto pr-1" aria-live="polite">
              {turns.map((t, k) => (
                <div key={k} className={cn("whitespace-pre-wrap rounded-lg px-3 py-2 text-[0.93rem] leading-relaxed", t.role === "user" ? "ml-8 bg-surface" : "mr-4 border border-line")}>
                  {t.text || (busy && k === turns.length - 1 ? <span className="text-fg-subtle">Thinking…</span> : "")}
                </div>
              ))}
              <div ref={end} />
            </div>
          )}
          {error && (
            <p className="mt-3 text-[0.9rem] text-accent" role="alert">
              {error}
            </p>
          )}
          <form
            className="mt-3"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && (e.preventDefault(), void send())}
              placeholder="Ask about this page, your code or your result"
              aria-label="Your question"
              className="w-full rounded-lg border border-line-strong bg-bg p-3 text-[0.93rem] outline-none focus:border-fg"
            />
            <div className="mt-2 flex items-center gap-2">
              {busy ? (
                <Btn size="sm" type="button" onClick={() => abort.current?.abort()}>
                  Stop
                </Btn>
              ) : (
                <Btn size="sm" tone="ink" type="submit" disabled={!draft.trim()}>
                  Ask
                </Btn>
              )}
              {turns.length > 0 && !busy && (
                <Btn size="sm" tone="quiet" type="button" onClick={() => setTurns([])}>
                  Clear
                </Btn>
              )}
              <span className="ml-auto text-[0.78rem] text-fg-subtle">Answers can be wrong. Check them against the tests.</span>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
