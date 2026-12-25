"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { ProblemRoom, type RoomResult } from "@/components/workshop/ProblemRoom";
import { Btn } from "@/components/workshop/ui";
import { weekNumber } from "@/lib/bench/draw";
import { type Candidate, earned, fullMarks, paper, POINTS, QUESTION_POINTS, type SetSpec } from "@/lib/bench/sets";
import { count } from "@/lib/format";
import { cn } from "@/lib/utils";
import { clearRound, recordSet, useWorkshop } from "@/lib/workshop/progress";
import type { ProblemView } from "@/lib/workshop/types";
import { weekName } from "./SetCards";

export type SetQuestion = { id: string; q: string; options: string[]; answer: number; explain: string; topic: string; see: { title: string; href: string } };
type Best = { passed: number; of: number; tries: number; at?: number };
/** What must survive a reload. */
type Sitting = { n: number; started: number; ends: number; picked: Record<string, number>; tries: Record<string, Best>; done?: number };

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const key = (id: string) => `workshop-set:${id}`;

/** One timed set: a start page, the paper on a clock, and a report. */
export function SetRoom({ set, problems, questions }: { set: SetSpec; problems: Candidate[]; questions: SetQuestion[] }) {
  const [n, setN] = useState<number | null>(null);
  const [linked, setLinked] = useState(false);
  const [sitting, setSitting] = useState<Sitting | null>(null);
  const [views, setViews] = useState<Record<string, ProblemView>>({});
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(0);
  const [now, setNow] = useState(0);
  const [copied, setCopied] = useState("");
  const live = useRef(sitting);
  live.current = sitting;
  const bests = useWorkshop().sets;

  // Which paper: the one in the link, the one being sat, this week's, or a new one.
  useEffect(() => {
    const asked = Number(new URLSearchParams(location.search).get("paper"));
    let kept: Sitting | null = null;
    try {
      kept = JSON.parse(sessionStorage.getItem(key(set.id)) ?? "null");
    } catch {
      // Nothing usable was kept.
    }
    const valid = Number.isInteger(asked) && asked > 0;
    const mine = kept && (!valid || kept.n === asked) ? kept : null;
    /* eslint-disable react-hooks/set-state-in-effect -- the link, the date and the kept sitting are only known in the browser */
    setLinked(valid);
    setN(mine?.n ?? (valid ? asked : set.weekly ? weekNumber() : 1 + Math.floor(Math.random() * 99999)));
    setNow(Date.now());
    if (mine) setSitting(mine);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [set.id, set.weekly]);

  useEffect(() => {
    try {
      if (sitting) sessionStorage.setItem(key(set.id), JSON.stringify(sitting));
    } catch {
      // Without storage, a reload starts afresh.
    }
  }, [set.id, sitting]);

  const p = n === null ? null : paper(set, n, problems, questions);
  const recordId = set.weekly ? `week-${n}` : set.id;
  const best = bests[recordId];
  const running = !!sitting && sitting.done === undefined;

  const fetchViews = async (ids: string[]) => {
    const got = await Promise.all(
      ids.map(async (id) => {
        const r = await fetch(`/bench/views/${id}.json`);
        if (!r.ok) throw new Error(String(r.status));
        return [id, (await r.json()) as ProblemView] as const;
      }),
    );
    setViews(Object.fromEntries(got));
  };

  // After a reload in the middle of a sitting, fetch the problems again.
  useEffect(() => {
    if (!running || !p || p.problems.every((x) => views[x.id])) return;
    fetchViews(p.problems.map((x) => x.id)).catch(() => setFailed(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const start = async () => {
    if (!p || n === null || loading) return;
    setLoading(true);
    setFailed(false);
    try {
      await fetchViews(p.problems.map((x) => x.id));
    } catch {
      setLoading(false);
      return setFailed(true);
    }
    for (const x of p.problems) clearRound("set", x.id);
    const t = Date.now();
    setNow(t);
    setSitting({ n, started: t, ends: t + set.minutes * 60000, picked: {}, tries: {} });
    setTab(0);
    setLoading(false);
    window.scrollTo({ top: 0 });
  };

  const marks = (s: Sitting) => {
    const rows = (p?.problems ?? []).map((x) => {
      const t = s.tries[x.id];
      return { ...x, tries: t, points: t ? earned(x.difficulty, t.passed, t.of) : 0, of: POINTS[x.difficulty] };
    });
    const asked = (p?.questions ?? []).map((q) => ({ q, mine: s.picked[q.id], points: s.picked[q.id] === q.answer ? QUESTION_POINTS : 0 }));
    return { rows, asked, points: [...rows, ...asked].reduce((a, x) => a + x.points, 0) };
  };

  const handIn = () => {
    const s = live.current;
    if (!s || s.done !== undefined) return;
    const done = Math.min(Date.now(), s.ends);
    recordSet(recordId, marks(s).points, fullMarks(set), Math.round((done - s.started) / 1000));
    setSitting({ ...s, done });
    window.scrollTo({ top: 0 });
  };
  const handInRef = useRef(handIn);
  handInRef.current = handIn;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (live.current && Date.now() >= live.current.ends) handInRef.current();
    }, 500);
    return () => clearInterval(t);
  }, [running]);

  const again = () => {
    try {
      sessionStorage.removeItem(key(set.id));
    } catch {
      // Nothing was kept.
    }
    setSitting(null);
    if (!set.weekly) setN(1 + Math.floor(Math.random() * 99999));
    if (linked) window.history.replaceState(null, "", location.pathname);
    setLinked(false);
    window.scrollTo({ top: 0 });
  };

  const copy = async (what: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      window.prompt("Copy this:", text);
    }
  };

  const onResult = (id: string) => (r: RoomResult) =>
    setSitting((s) => {
      if (!s || s.done !== undefined || r.measured) return s;
      const was = s.tries[id] ?? { passed: 0, of: r.total, tries: 0 };
      const better = r.total > 0 && r.passed / r.total > (was.of ? was.passed / was.of : 0);
      return { ...s, tries: { ...s.tries, [id]: { ...was, tries: was.tries + 1, ...(better ? { passed: r.passed, of: r.total, at: Date.now() } : {}) } } };
    });

  const name = set.weekly && n !== null ? weekName(n) : set.name;

  /* ------------------------------------------------------------ before */
  if (!sitting || !p || n === null) {
    return (
      <>
        <DetailHead title={name} facts={`${set.problems.length ? `${count(set.problems.length, "problem")}, ` : ""}${set.questions} questions, ${set.minutes} minutes`} />
        <DetailBody>
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,40rem)_minmax(0,1fr)]">
            <div>
              <p className="text-lg">{set.about}</p>
              <ul className="mt-6 space-y-3">
                {set.problems.length > 0 && <li>Write each problem in Python and submit as often as you like. Hints and solutions are hidden until the end.</li>}
                <li>Answer in any order. Nothing tells you whether a question is right until you hand in.</li>
                <li>The clock does not stop. When it runs out, your paper is handed in as it is.</li>
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Btn tone="ink" onClick={start} disabled={n === null || loading}>
                  {loading ? "Fetching the paper…" : "Start the clock"}
                </Btn>
                {!set.weekly && n !== null && (
                  <span className="text-fg-muted tabular-nums">
                    Paper {n}
                    {linked ? ", from your link" : ""}
                  </span>
                )}
              </div>
              {failed && (
                <p role="alert" className="mt-4 text-bad">
                  Could not fetch the problems. Check your connection and try again.
                </p>
              )}
            </div>
            <div className="lg:justify-self-end">
              <div className="rounded-xl bg-surface p-5 sm:min-w-[22rem] sm:p-7">
                <h2 className="head text-xl">{fullMarks(set)} points</h2>
                <dl className="mt-4 divide-y divide-line border-y border-line">
                  {(["Easy", "Medium", "Hard"] as const)
                    .filter((d) => set.problems.includes(d))
                    .map((d) => (
                      <div key={d} className="flex justify-between gap-6 py-2.5">
                        <dt>{count(set.problems.filter((x) => x === d).length, `${d.toLowerCase()} problem`)}</dt>
                        <dd className="tabular-nums text-fg-muted">{POINTS[d]} each</dd>
                      </div>
                    ))}
                  <div className="flex justify-between gap-6 py-2.5">
                    <dt>{set.questions} questions</dt>
                    <dd className="tabular-nums text-fg-muted">{QUESTION_POINTS} each</dd>
                  </div>
                </dl>
                {set.problems.length > 0 && <p className="mt-4 max-w-[22rem] text-[0.9375rem] text-fg-muted">A problem that passes only some of its tests earns up to half its points.</p>}
                {best && (
                  <p className="mt-4 font-semibold tabular-nums">
                    Your best: {best.points} of {best.of}, in {clock(best.seconds)}
                  </p>
                )}
              </div>
            </div>
          </div>
        </DetailBody>
      </>
    );
  }

  const m = marks(sitting);

  /* ------------------------------------------------------------ after */
  if (sitting.done !== undefined) {
    const of = fullMarks(set);
    const seconds = Math.round((sitting.done - sitting.started) / 1000);
    const topics = new Map<string, { points: number; of: number }>();
    for (const x of [...m.rows.map((r) => ({ topic: r.topic, points: r.points, of: r.of })), ...m.asked.map((a) => ({ topic: a.q.topic, points: a.points, of: QUESTION_POINTS }))]) {
      const t = topics.get(x.topic) ?? { points: 0, of: 0 };
      topics.set(x.topic, { points: t.points + x.points, of: t.of + x.of });
    }
    const solved = m.rows.filter((r) => r.tries && r.tries.passed >= r.tries.of).length;
    const right = m.asked.filter((a) => a.points).length;
    const url = typeof location === "undefined" ? "" : `${location.origin}/bench/sets/${set.id}/?paper=${n}`;
    const line = `${name}${set.weekly ? "" : `, paper ${n}`}: ${m.points} of ${of} points in ${clock(seconds)}.`;
    return (
      <>
        <DetailHead title={`${m.points} of ${of} points`} facts={`${name}, handed in after ${clock(seconds)}`} />
        <DetailBody>
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-14">
              {m.rows.length > 0 && (
                <section>
                  <h2 className="head text-2xl">
                    Problems, {solved} of {m.rows.length} solved
                  </h2>
                  <ul className="mt-4 divide-y divide-line border-y border-line">
                    {m.rows.map((r) => (
                      <li key={r.id} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
                        <span>
                          <Link href={`/bench/problems/${r.id}/`} className="link font-semibold">
                            {r.title}
                          </Link>
                          <span className="block text-fg-muted">
                            {r.topic}, {r.difficulty.toLowerCase()}.{" "}
                            {!r.tries ? "Not submitted." : r.tries.passed >= r.tries.of ? `Solved after ${clock(Math.round(((r.tries.at ?? sitting.done!) - sitting.started) / 1000))}, with ${count(r.tries.tries, "submission")}.` : `${r.tries.passed} of ${r.tries.of} tests passed.`}
                          </span>
                        </span>
                        <span className={cn("font-semibold tabular-nums", r.points === r.of ? "text-good" : r.points ? "text-warn" : "text-bad")}>
                          {r.points} of {r.of}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section>
                <h2 className="head text-2xl">
                  Questions, {right} of {m.asked.length} right
                </h2>
                <ol className="mt-4 divide-y divide-line border-y border-line">
                  {m.asked.map(({ q, mine, points }, i) => (
                    <li key={q.id} className="py-5">
                      <div className="flex gap-3 text-lg">
                        <span className="font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
                        <div className="prose prose-tight min-w-0 flex-1 text-[1.125rem]" dangerouslySetInnerHTML={{ __html: q.q }} />
                      </div>
                      <div className="mt-2 pl-6 [overflow-wrap:anywhere]">
                        {!points && (
                          <p className="text-bad">
                            {mine === undefined ? (
                              "Not answered."
                            ) : (
                              <>
                                Your answer: <span dangerouslySetInnerHTML={{ __html: q.options[mine] }} />
                              </>
                            )}
                          </p>
                        )}
                        <p className="text-good">
                          {points ? "Right: " : "The answer: "}
                          <span dangerouslySetInnerHTML={{ __html: q.options[q.answer] }} />
                        </p>
                        <p className="mt-2 text-fg-muted">
                          <span dangerouslySetInnerHTML={{ __html: q.explain }} />{" "}
                          <Link href={q.see.href} className="link">
                            {q.see.title}
                          </Link>
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
            <aside className="lg:sticky lg:top-36 lg:self-start">
              <div className="rounded-xl bg-surface p-5 sm:p-7">
                <h2 className="head text-xl">By topic</h2>
                <ul className="mt-4 space-y-4">
                  {[...topics].sort((a, b) => a[1].points / a[1].of - b[1].points / b[1].of).map(([t, x]) => (
                    <li key={t}>
                      <span className="flex items-baseline justify-between gap-4">
                        <span>{t}</span>
                        <span className="tabular-nums text-fg-muted">
                          {x.points} of {x.of}
                        </span>
                      </span>
                      <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-sunken">
                        <span className="block h-full rounded-full bg-ink" style={{ width: `${(100 * x.points) / x.of}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 flex flex-col items-start gap-4 border-t border-line pt-6">
                  <Btn tone="ink" onClick={again}>
                    {set.weekly ? "Take it again" : "Take another paper"}
                  </Btn>
                  <button type="button" className="link" onClick={() => copy("result", `${line} ${url}`)}>
                    {copied === "result" ? "Copied" : "Copy your result with a link"}
                  </button>
                  <button type="button" className="link" onClick={() => copy("link", url)}>
                    {copied === "link" ? "Copied" : "Copy a link to this paper"}
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </DetailBody>
      </>
    );
  }

  /* ------------------------------------------------------------ during */
  const left = Math.ceil((sitting.ends - now) / 1000);
  const answered = p.questions.filter((q) => sitting.picked[q.id] !== undefined).length;
  const open = p.problems[tab];
  const sections = [...p.problems.map((x) => ({ name: x.title, done: !!sitting.tries[x.id] && sitting.tries[x.id].passed >= sitting.tries[x.id].of })), { name: `Questions, ${answered} of ${p.questions.length}`, done: answered === p.questions.length }];
  return (
    <>
      <div className="border-b border-line bg-surface" role="region" aria-label="Timed set">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2.5 sm:px-8">
          <span role="timer" className={cn("display text-2xl tabular-nums", left <= 300 && "text-bad")}>
            {clock(left)}
          </span>
          <ol className="no-scrollbar order-last flex w-full gap-1 overflow-x-auto lg:order-none lg:w-auto lg:flex-1" aria-label="Parts of the paper">
            {sections.map((s, i) => (
              <li key={i} className="shrink-0">
                <button type="button" aria-current={tab === i ? "step" : undefined} onClick={() => setTab(i)} className={cn("min-h-10 rounded-[7px] px-3.5 font-semibold", tab === i ? "bg-ink text-on-ink" : "text-fg-muted hover:bg-sunken hover:text-fg")}>
                  {s.name}
                  {s.done && <span className={tab === i ? "" : "text-good"}> ✓</span>}
                </button>
              </li>
            ))}
          </ol>
          <Btn
            size="sm"
            className="ml-auto"
            onClick={() => {
              if (window.confirm("Hand in your paper? You cannot change it afterwards.")) handIn();
            }}
          >
            Hand in
          </Btn>
        </div>
      </div>
      {open ? (
        views[open.id] ? (
          <ProblemRoom key={open.id} problem={views[open.id]} chapter={{ title: open.topic, href: "/bench/problems/" }} round="set" onResult={onResult(open.id)} />
        ) : (
          <p className="px-5 py-16 text-fg-muted sm:px-8">{failed ? "Could not fetch the problem. Check your connection and reload the page. The clock and your answers are kept." : "Fetching the problem…"}</p>
        )
      ) : (
        <div className="mx-auto max-w-[96rem] px-5 pb-24 pt-10 sm:px-8">
          <h1 className="sr-only">Questions</h1>
          <ol className="grid gap-x-16 gap-y-10 lg:grid-cols-2">
            {p.questions.map((q, i) => (
              <li key={q.id} className="min-w-0">
                <div className="flex gap-3 text-lg">
                  <span className="font-semibold tabular-nums text-fg-subtle">{i + 1}</span>
                  <div className="prose prose-tight min-w-0 flex-1 text-[1.125rem]" dangerouslySetInnerHTML={{ __html: q.q }} />
                </div>
                <div role="radiogroup" aria-label={`Answers to question ${i + 1}`} className="mt-3 grid gap-2">
                  {q.options.map((o, k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={sitting.picked[q.id] === k}
                      onClick={() => setSitting((s) => s && { ...s, picked: { ...s.picked, [q.id]: k } })}
                      className={cn("rounded-lg px-4 py-3 text-left", sitting.picked[q.id] === k ? "bg-surface shadow-[inset_0_0_0_2px_var(--fg)]" : "shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-surface")}
                    >
                      <span dangerouslySetInnerHTML={{ __html: o }} />
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
