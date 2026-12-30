"use client";

import { useState } from "react";
import { ArrowUpRight } from "@/components/icons";
import { AskBtn, Inline } from "@/components/workshop/ui";
import { askAbout, useDesk, useLookup, type AnswerReply } from "@/lib/desk";
import { cn } from "@/lib/utils";

/**
 * A question about the page just read, answered from the sites this project trusts. Shown to readers
 * with the plan, where the site has a desk; `about` is what the page calls itself ("this chapter").
 */
export function AskDesk({ page, about, className }: { page: string; about: string; className?: string }) {
  const open = useDesk();
  const [draft, setDraft] = useState("");
  const { asking, asked, reply, error, look, stop } = useLookup<AnswerReply>();

  if (!open) return null;

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = draft.trim();
    // The question stays in the box until it has been answered, so that nothing has to be typed again.
    if (question && !asking && (await look(question, (signal) => askAbout(page, question, signal)))) setDraft("");
  }

  return (
    <section aria-labelledby="ask-desk" className={cn("slip no-print", className)}>
      <h2 id="ask-desk" className="head text-xl">
        Ask the desk
      </h2>
      <p className="mt-1.5 text-fg-muted">Is something in {about} still unclear? The desk looks it up on the sites we trust and answers in a few sentences, each with its source.</p>
      <form onSubmit={send} className="mt-4 flex flex-wrap gap-2.5">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} readOnly={!!asking} maxLength={300} placeholder="Ask it as a whole question" aria-label={`Your question about ${about}`} enterKeyHint="search" className="field h-12 min-w-0 flex-[1_1_16rem] px-4 read-only:opacity-60" />
        <AskBtn asking={!!asking} ready={draft.trim().length >= 8} stop={stop}>
          Look it up
        </AskBtn>
      </form>

      <div aria-live="polite">
        {asking && (
          <div className="mt-5">
            <p className="text-fg-muted">Reading what others have written about it. This takes about ten seconds.</p>
            <span className="auth-progress" aria-hidden />
          </div>
        )}
        {error && <p className="mt-5 text-bad">{error}</p>}
        {asked && reply && <Answer question={asked} reply={reply} />}
      </div>
    </section>
  );
}

function Answer({ question, reply: { sentences, pages, more } }: { question: string; reply: AnswerReply }) {
  return (
    <div className="mt-7">
      <p className="head text-lg text-balance">{question}</p>
      {sentences.length > 0 ? (
        <>
          <p className="mt-2 font-read text-lg leading-relaxed">
            {sentences.map(({ text, page }, i) => (
              <span key={i}>
                <Inline text={text} />
                {/* One number for a run of sentences from the same page, after the last of them. */}
                {sentences[i + 1]?.page !== page && (
                  <a href={pages[page].url} target="_blank" rel="noopener noreferrer" aria-label={`Source ${page + 1}: ${pages[page].title}`} className="px-0.5 align-super font-sans text-[0.75rem] font-semibold tabular-nums text-book hover:underline">
                    {page + 1}
                  </a>
                )}{" "}
              </span>
            ))}
          </p>
          <Pages pages={pages} numbered />
          {more.length > 0 && (
            <>
              <p className="mt-6 font-semibold">Also on this question</p>
              <Pages pages={more} />
            </>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-fg-muted">{more.length > 0 ? "The sites we trust do not answer that outright. These pages come closest." : "The sites we trust do not answer that. Try asking it another way."}</p>
          <Pages pages={more} />
        </>
      )}
      <p className="mt-5 text-[0.875rem] leading-relaxed text-fg-subtle">
        {sentences.length > 0 && "A machine wrote this answer from the pages listed, so check what matters at its source. "}
        Your question goes to context.dev, which does the looking up. Who you are does not.
      </p>
    </div>
  );
}

function Pages({ pages, numbered }: { pages: AnswerReply["pages"]; numbered?: boolean }) {
  if (!pages.length) return null;
  return (
    <ol className="mt-3 border-t border-line">
      {pages.map((page, i) => (
        <li key={page.url} className="border-b border-line">
          <a href={page.url} target="_blank" rel="noopener noreferrer" className="row-link row-flush group flex items-baseline gap-3 py-2.5">
            {numbered && <span className="w-3 shrink-0 text-[0.875rem] font-semibold tabular-nums text-book">{i + 1}</span>}
            <span className="min-w-0 flex-1">
              <span className="link-of-group font-medium">{page.title}</span>
              <span className="sr-only"> (opens in a new tab)</span>
              <span className="block text-[0.9375rem] text-fg-subtle">{page.site}</span>
            </span>
            <ArrowUpRight width={15} height={15} className="shrink-0 self-center text-fg-subtle" />
          </a>
        </li>
      ))}
    </ol>
  );
}
