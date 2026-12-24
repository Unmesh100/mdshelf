"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { clearRound } from "@/lib/workshop/progress";
import { decodeJson, encodeJson } from "@/lib/workshop/share";
import type { ProblemView } from "@/lib/workshop/types";
import { ProblemRoom, type RoomResult } from "./ProblemRoom";
import { Btn, LANG_NAMES } from "./ui";

/** One player's result in a duel: name, seconds to the first accepted submission, language, growth. */
type Score = { n: string; s: number; l: "python" | "javascript"; g?: string };
type Duel = { a?: Score; b?: Score };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};

/** A score from a link. Anyone can edit a link, so keep only what has the right shape. */
function readScore(x: Partial<Score> | undefined): Score | undefined {
  if (!x || typeof x.n !== "string" || typeof x.s !== "number" || !Number.isFinite(x.s) || x.s < 0) return undefined;
  return { n: x.n.slice(0, 40) || "Someone", s: Math.round(x.s), l: x.l === "javascript" ? "javascript" : "python", g: typeof x.g === "string" ? x.g.slice(0, 40) : undefined };
}

/** Read the duel in the hash: null for none, {} for a new duel, or the scores so far. */
function readDuel(hash: string): Duel | null {
  if (!hash.startsWith("#duel")) return null;
  const code = hash.slice(6);
  const d = code ? decodeJson<Duel>(code) : null;
  const a = readScore(d?.a);
  return a ? { a, b: readScore(d?.b) } : {};
}

/**
 * A problem page that can host a duel. Duels are not live: each player solves
 * the same problem on their own clock, and each result is added to the link
 * they send back. Hints and the solution stay hidden while the clock runs.
 */
export function ProblemPage({ problem, chapter }: { problem: ProblemView; chapter?: { title: string; number: number; href: string } }) {
  const hash = useSyncExternalStore(subscribeHash, () => location.hash, () => "");
  const duel = readDuel(hash);
  const [started, setStarted] = useState<number | null>(null);
  const [mine, setMine] = useState<Score | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [name, setName] = useState("");
  const [now, setNow] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved name lives in this browser
    setName(localStorage.getItem("workshop-name") ?? "");
  }, []);

  useEffect(() => {
    if (started === null || mine) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [started, mine]);

  const onResult = (r: RoomResult) => {
    if (started === null) return;
    if (r.measured) {
      setMeasuring(false);
      if (r.growth) setMine((m) => (m && !m.g ? { ...m, g: r.growth } : m));
    } else if (r.verdict === "accepted" && !mine) {
      setMine({ n: "", s: Math.round((Date.now() - started) / 1000), l: r.lang });
      setMeasuring(!!problem.growth);
    }
  };

  const start = () => {
    clearRound("duel", problem.id);
    if (name.trim()) localStorage.setItem("workshop-name", name.trim());
    setMine(null);
    setStarted(Date.now());
    setNow(Date.now());
  };

  const link = (d: Duel) => `${location.origin}/workshop/problems/${problem.id}/#duel=${encodeJson(d)}`;
  const copy = async (d: Duel) => {
    const url = link(d);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  };

  const running = duel !== null && started !== null && !mine;
  const signed = mine && { ...mine, n: name.trim() || "Someone" };
  const other = duel?.a && !duel.b ? duel.a : null;
  const finished: Required<Duel> | null = duel?.a && duel.b ? { a: duel.a, b: duel.b } : signed && other ? { a: other, b: signed } : null;

  return (
    <>
      {duel !== null && (
        <div className="border-b border-line bg-surface" role="region" aria-label="Duel">
          <div className="mx-auto flex max-w-[100rem] flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3 sm:px-8">
            <span className="label text-accent">Duel</span>
            {finished ? (
              <DuelTable duel={finished} />
            ) : started === null ? (
              <>
                <span className="text-[0.95rem]">
                  {other ? (
                    <>
                      <b>{other.n}</b> solved this in <b>{clock(other.s)}</b> with {LANG_NAMES[other.l]}
                      {other.g ? `, ${other.g}` : ""}. Your turn.
                    </>
                  ) : (
                    <>Solve it against the clock, then send the link to a friend.</>
                  )}
                </span>
                <label className="flex items-center gap-2 text-[0.9rem]">
                  Your name
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-36 rounded-md border border-line-strong bg-bg px-2 py-1" />
                </label>
                <Btn size="sm" tone="ink" onClick={start}>
                  Start the clock
                </Btn>
              </>
            ) : running ? (
              <span className="label tabular-nums" role="timer">
                {clock(Math.round((now - started) / 1000))} · solve it and submit
              </span>
            ) : (
              <>
                <span className="text-[0.95rem]">
                  Solved in <b>{clock(mine!.s)}</b>. {mine!.g ? `Growth: ${mine!.g}.` : measuring ? "Measuring growth…" : ""}
                </span>
                <Btn size="sm" tone="ink" disabled={measuring} onClick={() => copy({ a: signed! })}>
                  {copied ? "Link copied" : "Copy the duel link"}
                </Btn>
              </>
            )}
            {finished && (
              <Btn size="sm" tone="ink" className="ml-auto" disabled={measuring} onClick={() => copy(finished)}>
                {copied ? "Link copied" : duel?.b ? "Copy this result" : "Send your result back"}
              </Btn>
            )}
          </div>
        </div>
      )}
      <ProblemRoom key={started ?? "free"} problem={problem} chapter={chapter} round={duel !== null && started !== null ? "duel" : undefined} over={!!mine} onResult={onResult} />
    </>
  );
}

function DuelTable({ duel }: { duel: Required<Duel> }) {
  const { a, b } = duel;
  const winner = a.s === b.s ? null : a.s < b.s ? a.n : b.n;
  return (
    <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.95rem]">
      {[a, b].map((x, k) => (
        <span key={k}>
          <b>{x.n}</b> {clock(x.s)} · {LANG_NAMES[x.l]}
          {x.g ? ` · ${x.g}` : ""}
        </span>
      ))}
      <span className="label text-accent">{winner ? `${winner} was faster` : "A dead heat"}</span>
    </span>
  );
}
