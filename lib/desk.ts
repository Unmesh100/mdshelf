"use client";

/**
 * Asking the desk (server/): the part of the site that looks things up elsewhere, with context.dev.
 * It answers readers with the plan, and only where the site was built with a key for it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnswerReply, CompanyReply, PageReply, SearchReply } from "@/server/asks";
import { asMe, useAuth } from "./auth";
import { DESK_OPEN } from "./site";

/** Whether to offer the desk to whoever is reading. False on the server, and until the page has loaded. */
export function useDesk(): boolean {
  const { account } = useAuth();
  return DESK_OPEN && account?.isPaid === true;
}

const ask = <T>(name: string, body: unknown, signal?: AbortSignal) => asMe<T>(`/api/desk/${name}/`, { at: "desk", method: "POST", body, signal });

/** Pages elsewhere on a subject. */
export const searchElsewhere = async (query: string, signal?: AbortSignal) => (await ask<SearchReply>("search", { query }, signal)).found;
/** A short answer to a question about one of our pages, with the source of each sentence. */
export const askAbout = (page: string, question: string, signal?: AbortSignal) => ask<AnswerReply>("answer", { page, question }, signal);
/** The words of a page on one of the trusted sites. */
export const readPage = (url: string, signal?: AbortSignal) => ask<PageReply>("page", { url }, signal);
/** What a company does and what its engineers write about. */
export const lookUpCompany = (who: string, signal?: AbortSignal) => ask<CompanyReply>("company", { who }, signal);

type Lookup<Reply> = {
  /** What is being looked up now. */
  asking: string | null;
  /** What the reply or the error is about. */
  asked: string | null;
  reply: Reply | null;
  error: string | null;
};

/** One thing looked up at a time. A new question, or leaving the page, drops the one before it. */
export function useLookup<Reply>() {
  const [state, setState] = useState<Lookup<Reply>>({ asking: null, asked: null, reply: null, error: null });
  const going = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    going.current?.abort();
    setState((s) => (s.asking === null ? s : { ...s, asking: null }));
  }, []);

  /** Gives back the reply, or nothing when it failed or was stopped; `error` then says what went wrong. */
  const look = useCallback(async (what: string, how: (signal: AbortSignal) => Promise<Reply>): Promise<Reply | null> => {
    going.current?.abort();
    const mine = new AbortController();
    going.current = mine;
    setState({ asking: what, asked: null, reply: null, error: null });
    try {
      const reply = await how(mine.signal);
      if (mine.signal.aborted) return null;
      setState({ asking: null, asked: what, reply, error: null });
      return reply;
    } catch (e) {
      if (!mine.signal.aborted) setState({ asking: null, asked: what, reply: null, error: e instanceof Error ? e.message : String(e) });
      return null;
    }
  }, []);

  useEffect(() => () => going.current?.abort(), []);
  return { ...state, look, stop };
}

export type { AnswerReply, CompanyReply, PageReply } from "@/server/asks";
export type { Found } from "@/lib/reading/sites";
