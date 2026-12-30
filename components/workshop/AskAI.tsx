"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDesk } from "@/lib/desk";
import { ask, loadKey, saveKey, wordsOf, type Piece, type Reply, type Turn } from "@/lib/workshop/ai";
import { cn } from "@/lib/utils";
import { AskBtn, Btn } from "./ui";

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
        <span className="font-semibold">{has ? "Replace your Anthropic API key" : "Your Anthropic API key"}</span>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={has ? "A key is saved in this browser" : "sk-ant-…"}
          className="field mt-2 px-3.5 py-2.5 font-mono"
        />
      </label>
      <p className="text-[0.875rem] leading-relaxed text-fg-subtle">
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
  const desk = useDesk();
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
    const show = (reply: Reply) => setTurns([...history, { role: "assistant", reply }]);
    show({ pieces: [], sources: [] });
    setDraft("");
    setError(null);
    setBusy(true);
    abort.current = new AbortController();
    try {
      const reply = await ask({ system, context: context(), turns: history, canLookUp: desk, onReply: show, signal: abort.current.signal });
      // Stopped before a word arrived: take the question back rather than keep an empty reply.
      if (wordsOf(reply)) show(reply);
      else {
        setTurns(turns);
        setDraft(text);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      // Drop the empty reply and give the question back, so it can be sent again.
      setTurns((all) => {
        const last = all[all.length - 1];
        return last?.role === "assistant" && wordsOf(last.reply) ? all : turns;
      });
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
    <section aria-label={title} className={cn("rounded-xl bg-surface p-4", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="head text-lg">{title}</h2>
        {!startOpen && (
          <button type="button" className="link px-1 py-1" onClick={() => (abort.current?.abort(), setOpen(false))}>
            Close
          </button>
        )}
      </div>
      {has === false && (
        <div className="mt-3">
          <p className="mb-4 text-fg-muted">The AI helper is off until you add your own Anthropic API key. You can also manage it on <Link href="/me/#ai" className="link">your page</Link>.</p>
          <KeyForm />
        </div>
      )}
      {has && (
        <>
          {turns.length > 0 && (
            <div className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto pr-1" aria-live="polite">
              {turns.map((t, k) => (
                <div key={k} className={cn("rounded-lg px-3 py-2 leading-relaxed", t.role === "user" ? "ml-8 whitespace-pre-wrap bg-sunken" : "mr-4 space-y-2 bg-bg")}>
                  {t.role === "user" ? t.text : <ReplyView reply={t.reply} busy={busy && k === turns.length - 1} />}
                </div>
              ))}
              <div ref={end} />
            </div>
          )}
          {error && (
            <p className="mt-3 text-bad" role="alert">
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
              className="field p-3"
            />
            <div className="mt-2 flex items-center gap-2">
              <AskBtn size="sm" asking={busy} ready={!!draft.trim()} stop={() => abort.current?.abort()}>
                Ask
              </AskBtn>
              {turns.length > 0 && !busy && (
                <Btn size="sm" tone="quiet" type="button" onClick={() => setTurns([])}>
                  Clear
                </Btn>
              )}
              <span className="ml-auto text-[0.875rem] text-fg-subtle">Answers can be wrong. Check them against the tests.</span>
            </div>
            {desk && (
              <p className="mt-3 text-[0.875rem] leading-relaxed text-fg-subtle">
                When it is unsure of a fact it can look on the sites we trust, through context.dev. Only what it looks up is sent there, and you will see every search and page here.
              </p>
            )}
          </form>
        </>
      )}
    </section>
  );
}

type Words = Extract<Piece, { kind: "words" }>;
type LookedUp = Extract<Piece, { kind: "lookup" }>;

/** A reply as it arrives: what was looked up, the words with the numbers of their sources, and the sources. */
function ReplyView({ reply: { pieces, sources }, busy }: { reply: Reply; busy: boolean }) {
  // Words that follow one another are one paragraph, however many pieces they came in.
  const parts: (Words[] | LookedUp)[] = [];
  for (const piece of pieces) {
    const last = parts[parts.length - 1];
    if (piece.kind === "lookup") parts.push(piece);
    else if (Array.isArray(last)) last.push(piece);
    else parts.push([piece]);
  }
  const waiting = busy && pieces[pieces.length - 1]?.kind !== "words" && !pieces.some((p) => p.kind === "lookup" && p.state === "going");
  return (
    <>
      {parts.map((part, i) => (Array.isArray(part) ? <Paragraph key={i} words={part} sources={sources} /> : <Looked key={i} {...part} />))}
      {waiting && <p className="text-fg-subtle">Thinking…</p>}
      {sources.length > 0 && (
        <ol className="border-t border-line pt-2 text-[0.9375rem]">
          {sources.map((source, i) => (
            <li key={source.url} className="flex gap-2 py-0.5">
              <span className="w-3 shrink-0 font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
              <span className="min-w-0">
                <Out href={source.url}>{source.title}</Out> <span className="text-fg-subtle">{source.site}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Paragraph({ words, sources }: { words: Words[]; sources: Reply["sources"] }) {
  return (
    <p className="whitespace-pre-wrap">
      {words.map(({ text, from }, i) => {
        // One set of numbers for a run of pieces with the same sources, straight after its last word.
        const numbers = words[i + 1]?.from.join() === from.join() ? [] : from;
        const whole = i === 0 ? text.trimStart() : text;
        const said = numbers.length ? whole.trimEnd() : whole;
        return (
          <Fragment key={i}>
            {said}
            {numbers.map((n) => (
              <a key={n} href={sources[n].url} target="_blank" rel="noopener noreferrer" aria-label={`Source ${n + 1}: ${sources[n].title}`} className="px-0.5 align-super text-[0.75rem] font-semibold tabular-nums text-book hover:underline">
                {n + 1}
              </a>
            ))}
            {whole.slice(said.length)}
          </Fragment>
        );
      })}
    </p>
  );
}

const DOING = {
  search: { going: "Searching for", done: "Searched for", failed: "Could not search for" },
  page: { going: "Reading", done: "Read", failed: "Could not open" },
};

function Looked({ how, what, state, page, why }: LookedUp) {
  return (
    <p className="text-[0.9375rem] text-fg-subtle">
      {DOING[how][state]}{" "}
      {how === "search" ? (
        `“${what}”`
      ) : page ? (
        <>
          <Out href={page.url}>{page.title}</Out> on {page.site}
        </>
      ) : (
        new URL(what).hostname.replace(/^www\./, "")
      )}
      {state === "going" ? "…" : why ? `. ${why}` : ""}
    </p>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
