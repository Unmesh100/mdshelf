"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "@/components/icons";
import { clearRound, recordInterview } from "@/lib/workshop/progress";
import type { InterviewView, ProblemView } from "@/lib/workshop/types";
import { cn } from "@/lib/utils";
import { AskAI } from "./AskAI";
import { ProblemRoom, type RoomResult } from "./ProblemRoom";
import { Btn } from "./ui";

type Phase = "brief" | "live" | "debrief";
type Comment = { line: number; severity: "high" | "medium" | "low"; text: string };

const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const WEIGHT = { high: 3, medium: 2, low: 1 } as const;
const store = (id: string) => `workshop-interview:${id}`;

/** A mock interview round on one clock, ending in a debrief. */
export function InterviewRoom({ interview, problem }: { interview: InterviewView; problem?: ProblemView }) {
  const [phase, setPhase] = useState<Phase>("brief");
  const [left, setLeft] = useState(interview.minutes * 60);
  const [started, setStarted] = useState(0);
  const [took, setTook] = useState(0);
  // Written answers, one per beat (or per coding step), kept if the page reloads.
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [beat, setBeat] = useState(0);
  const [asked, setAsked] = useState<number[]>([]);
  const [results, setResults] = useState<RoomResult[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const finished = useRef(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(store(interview.id)) ?? "null");
      /* eslint-disable react-hooks/set-state-in-effect -- restoring browser-only answers once after hydration */
      if (saved?.notes) setNotes(saved.notes);
      if (saved?.comments) setComments(saved.comments);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // Nothing usable saved.
    }
  }, [interview.id]);

  useEffect(() => {
    if (phase === "brief") return;
    localStorage.setItem(store(interview.id), JSON.stringify({ notes, comments }));
  }, [interview.id, notes, comments, phase]);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setTook(Math.round((Date.now() - started) / 1000));
    setPhase("debrief");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (phase !== "live") return;
    if (left <= 0) {
      finish();
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, left]);

  const begin = () => {
    finished.current = false;
    setLeft(interview.minutes * 60);
    setStarted(Date.now());
    setResults([]);
    setTicks({});
    setBeat(0);
    setPhase("live");
    window.scrollTo({ top: 0 });
  };

  const restart = () => {
    if (!window.confirm("Start this round again? Your answers, comments and code for it will be cleared.")) return;
    localStorage.removeItem(store(interview.id));
    if (problem) clearRound("interview", problem.id);
    setNotes({});
    setComments([]);
    setAsked([]);
    setPhase("brief");
  };

  const note = (key: string) => ({ value: notes[key] ?? "", onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setNotes((n) => ({ ...n, [key]: e.target.value })) });

  if (phase === "brief") {
    return (
      <div className="mx-auto grid max-w-[100rem] gap-12 px-5 pb-24 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="prose" dangerouslySetInnerHTML={{ __html: interview.briefHtml }} />
        <aside className="space-y-8">
          <div className="rounded-2xl border border-line-strong p-6">
            <p className="label text-fg-subtle">On the clock</p>
            <p className="display mt-2 text-[3rem]">{interview.minutes} min</p>
            <p className="mt-2 text-[0.92rem] text-fg-muted">
              The clock starts when you do and runs out on its own. The debrief comes after, with a score where one can be measured and a rubric where it cannot.
            </p>
            <Btn tone="ink" className="mt-6 w-full" onClick={begin}>
              Start the round
            </Btn>
          </div>
          {interview.chapterLinks.length > 0 && (
            <div>
              <p className="label text-fg-subtle">Draws on</p>
              <ul className="mt-3 space-y-2">
                {interview.chapterLinks.map((c) => (
                  <li key={c.href}>
                    <Link href={c.href} className="inline-flex items-center gap-1 text-[0.95rem] hover:underline">
                      {c.title} <ArrowUpRight className="size-3.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    );
  }

  const bar = (
    <div className="sticky top-[var(--header-h)] z-20 lg:top-[calc(var(--header-h)+3rem)] border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-[100rem] items-center gap-4 px-5 py-3 sm:px-8">
        <p className="label truncate text-fg-subtle">{interview.title}</p>
        <div className="ml-auto flex items-center gap-3">
          {phase === "live" && (
            <>
              <span className={cn("label tabular-nums", left < 120 ? "text-accent" : "text-fg")} role="timer" aria-label="Time left">
                {clock(left)} left
              </span>
              <Btn size="sm" tone="ink" onClick={() => window.confirm("Finish now and go to the debrief?") && finish()}>
                Finish
              </Btn>
            </>
          )}
          {phase === "debrief" && (
            <Btn size="sm" onClick={restart}>
              Try again
            </Btn>
          )}
        </div>
      </div>
    </div>
  );

  /* ------------------------------------------------------------ coding */
  if (interview.kind === "coding" && interview.coding && problem) {
    const c = interview.coding;
    const steps = ["Clarify", "Plan", "Code", "Follow-ups"];
    const best = results.filter((r) => r.total > 1).sort((a, b) => b.passed / b.total - a.passed / a.total)[0];
    const accepted = results.some((r) => r.verdict === "accepted" && r.total > 1);
    const growth = [...results].reverse().find((r) => r.growth);
    if (phase === "debrief") {
      const rubric = [
        "I asked about edge cases and input limits before planning.",
        "I wrote down an approach and its time and space cost before coding.",
        "My first idea was not my final one, and I could say why I changed it.",
        "I tested with my own small cases, including an empty or tiny input.",
        "I answered the follow-ups with a concrete change, not just a direction.",
      ];
      const objective = (accepted ? 4 : best ? Math.round((3 * best.passed) / best.total) : 0) + (growth && growth.bestClass !== undefined && growth.growthClass !== undefined && growth.growthClass <= growth.bestClass ? 2 : 0) + Math.min(2, asked.length);
      const self = rubric.filter((_, k) => ticks[k]).length;
      const total = objective + self;
      return (
        <>
          {bar}
          <Debrief
            id={interview.id}
            score={total}
            of={8 + rubric.length}
            took={took}
            rows={[
              ["Hidden tests", accepted ? "All passed" : best ? `${best.passed} of ${best.total}` : "Not submitted"],
              ["Growth", growth?.growth ? `${growth.growth}${growth.bestClass !== undefined && growth.growthClass !== undefined && growth.growthClass > growth.bestClass ? ", slower than the best known" : ", as good as the best known"}` : "Not measured"],
              ["Questions asked", `${asked.length} of ${c.clarify.length}`],
            ]}
            rubric={rubric}
            ticks={ticks}
            onTick={setTicks}
            context={() =>
              `Coding interview: ${interview.title}\nProblem: ${problem.title}\nBest known complexity: ${problem.best}\n\nClarifying questions asked: ${asked.map((k) => c.clarify[k].q).join(" | ") || "none"}\n\nPlan written:\n${notes.plan ?? ""}\n\nFinal tests: ${best ? `${best.passed}/${best.total}` : "none"}; growth: ${growth?.growth ?? "not measured"}\n\nFollow-up answers:\n${c.followUps.map((f, k) => `Q: ${f}\nA: ${notes[`follow-${k}`] ?? ""}`).join("\n\n")}`
            }
          >
            <h3 className="label mt-12 text-fg-subtle">What the interviewer was looking for</h3>
            <div className="prose prose-tight mt-4" dangerouslySetInnerHTML={{ __html: problem.explanationHtml }} />
          </Debrief>
        </>
      );
    }
    return (
      <>
        {bar}
        <div className="mx-auto max-w-[100rem] px-5 pt-6 sm:px-8">
          <ol className="flex flex-wrap gap-2" aria-label="Steps">
            {steps.map((s, k) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setBeat(k)}
                  aria-current={beat === k ? "step" : undefined}
                  className={cn("rounded-full border px-4 py-1.5 text-[0.9rem]", beat === k ? "border-fg bg-ink text-on-ink" : "border-line-strong hover:bg-surface")}
                >
                  {k + 1}. {s}
                </button>
              </li>
            ))}
          </ol>
        </div>
        {beat === 0 && (
          <Section title="Clarify the problem" lead="Read the problem, then ask what you need to know. A real interviewer answers only what you ask.">
            <div className="prose prose-tight" dangerouslySetInnerHTML={{ __html: problem.statementHtml }} />
            <ul className="mt-8 space-y-3">
              {c.clarify.map((x, k) => (
                <li key={k} className="rounded-xl border border-line p-4">
                  {asked.includes(k) ? (
                    <>
                      <p className="font-medium">{x.q}</p>
                      <p className="mt-1 text-fg-muted">{x.a}</p>
                    </>
                  ) : (
                    <button type="button" className="text-left hover:underline" onClick={() => setAsked((a) => [...a, k])}>
                      Ask: {x.q}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <NoteBox label="Your assumptions" hint="Anything you are assuming that was not said." {...note("assume")} />
            <Btn tone="ink" className="mt-6" onClick={() => setBeat(1)}>
              Next: plan
            </Btn>
          </Section>
        )}
        {beat === 1 && (
          <Section title="Plan before you code" lead="Say the brute force first, then the better idea, and what each costs in time and space.">
            <NoteBox label="Approach and cost" hint="For example: one pass with two indices, O(n) time, O(1) space, because…" rows={10} {...note("plan")} />
            <Btn tone="ink" className="mt-6" onClick={() => setBeat(2)}>
              Next: code
            </Btn>
          </Section>
        )}
        {beat === 2 && (
          <div className="mt-6 border-t border-line">
            <ProblemRoom problem={problem} round="interview" onResult={(r) => setResults((x) => [...x, r])} />
            <div className="mx-auto max-w-[100rem] px-5 py-6 sm:px-8">
              <Btn tone="ink" onClick={() => setBeat(3)}>
                Next: follow-ups
              </Btn>
            </div>
          </div>
        )}
        {beat === 3 && (
          <Section title="Follow-ups" lead="The interviewer pushes on your solution. Answer each in a few sentences.">
            {c.followUps.map((f, k) => (
              <NoteBox key={k} label={f} {...note(`follow-${k}`)} />
            ))}
            <Btn tone="ink" className="mt-6" onClick={finish}>
              Finish and see the debrief
            </Btn>
          </Section>
        )}
      </>
    );
  }

  /* ------------------------------------------------------------ review */
  if (interview.kind === "review" && interview.review) {
    return (
      <>
        {bar}
        <ReviewRound interview={interview} phase={phase} comments={comments} setComments={setComments} took={took} onFinish={finish} />
      </>
    );
  }

  /* ------------------------------------------------------- lld, design */
  const beats = interview.beats ?? [];
  if (phase === "debrief") {
    const rubric = beats.flatMap((b) => b.rubric.map((r, k) => ({ key: `${b.id}:${k}`, text: r, beat: b.title })));
    const self = rubric.filter((r) => ticks[r.key]).length;
    return (
      <>
        {bar}
        <Debrief
          id={interview.id}
          score={self}
          of={rubric.length}
          took={took}
          rows={beats.map((b) => [b.title, notes[b.id]?.trim() ? `${notes[b.id].trim().split(/\s+/).length} words` : "Nothing written"])}
          context={() => `${interview.kind === "design" ? "System design" : "Object design"} interview: ${interview.title}\n\n${beats.map((b) => `## ${b.title}\nRubric: ${b.rubric.join("; ")}\nAnswer:\n${notes[b.id] ?? ""}`).join("\n\n")}`}
          lead="Compare each answer with the model, then tick what you covered. Be strict: a point counts only if you said it, not if you meant to."
        >
          <div className="mt-10 space-y-10">
            {beats.map((b) => (
              <section key={b.id} className="border-t border-line pt-8">
                <h3 className="display text-[1.6rem]">{b.title}</h3>
                <div className="mt-5 grid gap-6 lg:grid-cols-2">
                  <div>
                    <p className="label text-fg-subtle">Your answer</p>
                    <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-surface p-4 font-sans text-[0.95rem]">{notes[b.id]?.trim() || "Nothing written."}</pre>
                  </div>
                  <div>
                    <p className="label text-fg-subtle">One good answer</p>
                    <div className="prose prose-tight mt-2" dangerouslySetInnerHTML={{ __html: b.modelHtml }} />
                  </div>
                </div>
                <fieldset className="mt-6">
                  <legend className="label text-fg-subtle">You covered</legend>
                  <div className="mt-3 space-y-2">
                    {b.rubric.map((r, k) => {
                      const key = `${b.id}:${k}`;
                      return (
                        <label key={key} className="flex items-start gap-3 text-[0.95rem]">
                          <input type="checkbox" className="mt-1 size-4 accent-[var(--accent)]" checked={!!ticks[key]} onChange={(e) => setTicks((t) => ({ ...t, [key]: e.target.checked }))} />
                          {r}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </section>
            ))}
          </div>
        </Debrief>
      </>
    );
  }
  const b = beats[beat];
  return (
    <>
      {bar}
      <div className="mx-auto grid max-w-[100rem] gap-10 px-5 pb-24 pt-8 sm:px-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Beats">
          <ol className="space-y-1">
            {beats.map((x, k) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => setBeat(k)}
                  aria-current={k === beat ? "step" : undefined}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[0.92rem]", k === beat ? "bg-ink text-on-ink" : "hover:bg-surface")}
                >
                  <span className={cn("size-2 shrink-0 rounded-full", notes[x.id]?.trim() ? "bg-accent" : "border border-current opacity-50")} aria-hidden />
                  <span className="min-w-0 flex-1">{x.title}</span>
                  <span className="label opacity-60">{x.minutes}m</span>
                </button>
              </li>
            ))}
          </ol>
          {interview.board && (
            <Link href={`/board/${interview.board}/`} target="_blank" className="mt-6 inline-flex items-center gap-1 px-3 text-[0.9rem] hover:underline">
              Sketch it on the Board <ArrowUpRight className="size-3.5" />
            </Link>
          )}
        </nav>
        <div className="min-w-0">
          <p className="label text-fg-subtle">
            Beat {beat + 1} of {beats.length} · about {b.minutes} minutes
          </p>
          <h2 className="display mt-3 text-[clamp(1.8rem,3vw,2.6rem)]">{b.title}</h2>
          <div className="prose prose-tight mt-5" dangerouslySetInnerHTML={{ __html: b.promptHtml }} />
          <NoteBox label="Your answer" hint="Write it as you would say it out loud: short sentences, the decision first, then why." rows={14} {...note(b.id)} />
          <div className="mt-6 flex gap-3">
            {beat > 0 && <Btn onClick={() => setBeat(beat - 1)}>Previous</Btn>}
            {beat < beats.length - 1 ? (
              <Btn tone="ink" onClick={() => setBeat(beat + 1)}>
                Next beat
              </Btn>
            ) : (
              <Btn tone="ink" onClick={finish}>
                Finish and see the debrief
              </Btn>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Section({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-4xl px-5 pb-24 pt-10 sm:px-8">
      <h2 className="display text-[clamp(1.8rem,3vw,2.6rem)]">{title}</h2>
      <p className="mt-3 text-lg text-fg-muted">{lead}</p>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function NoteBox({ label, hint, rows = 5, value, onChange }: { label: string; hint?: string; rows?: number; value: string; onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void }) {
  return (
    <label className="mt-8 block">
      <span className="font-medium">{label}</span>
      {hint && <span className="mt-1 block text-[0.88rem] text-fg-subtle">{hint}</span>}
      <textarea rows={rows} value={value} onChange={onChange} className="mt-3 w-full rounded-xl border border-line-strong bg-bg p-4 text-[0.97rem] leading-relaxed outline-none focus:border-fg" />
    </label>
  );
}

function Debrief({
  id,
  score,
  of,
  took,
  rows,
  rubric,
  ticks,
  onTick,
  lead,
  context,
  children,
}: {
  id: string;
  score: number;
  of: number;
  took: number;
  rows: [string, string][];
  rubric?: string[];
  ticks?: Record<string, boolean>;
  onTick?: (f: (t: Record<string, boolean>) => Record<string, boolean>) => void;
  lead?: string;
  context: () => string;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    recordInterview(id, score, of);
  }, [id, score, of]);
  return (
    <div className="mx-auto max-w-[100rem] px-5 pb-24 pt-10 sm:px-8">
      <p className="label text-fg-subtle">Debrief</p>
      <p className="display mt-3 text-[clamp(3rem,8vw,6rem)]">
        {score} <span className="text-fg-subtle">/ {of}</span>
      </p>
      <p className="mt-2 text-lg text-fg-muted">
        {clock(took)} used. {lead ?? "The measured part is scored for you; tick the rubric honestly to finish the score."}
      </p>
      <dl className="mt-8 grid max-w-3xl divide-y divide-line border-y border-line">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-6 py-3">
            <dt className="text-fg-muted">{k}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
      </dl>
      {rubric && ticks && onTick && (
        <fieldset className="mt-10 max-w-3xl">
          <legend className="label text-fg-subtle">Self-review</legend>
          <div className="mt-3 space-y-2">
            {rubric.map((r, k) => (
              <label key={k} className="flex items-start gap-3 text-[0.95rem]">
                <input type="checkbox" className="mt-1 size-4 accent-[var(--accent)]" checked={!!ticks[k]} onChange={(e) => onTick((t) => ({ ...t, [k]: e.target.checked }))} />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="mt-10 max-w-3xl">
        <AskAI
          title="Ask an AI interviewer for feedback"
          system="You are a fair, specific technical interviewer giving a debrief after a mock interview. Name the two strongest things and the three most important gaps, each tied to something the candidate actually wrote. Suggest one concrete thing to practise next. Be direct and kind. Use short paragraphs and no headings."
          context={context}
          starter="How did I do, and what should I work on first?"
        />
      </div>
      {children}
    </div>
  );
}

function ReviewRound({
  interview,
  phase,
  comments,
  setComments,
  took,
  onFinish,
}: {
  interview: InterviewView;
  phase: Phase;
  comments: Comment[];
  setComments: (f: (c: Comment[]) => Comment[]) => void;
  took: number;
  onFinish: () => void;
}) {
  const r = interview.review!;
  const lines = useMemo(() => r.code.replace(/\n$/, "").split("\n"), [r.code]);
  const [open, setOpen] = useState<number | null>(null);
  const [draft, setDraft] = useState<{ severity: Comment["severity"]; text: string }>({ severity: "medium", text: "" });
  const byLine = (n: number) => comments.filter((c) => c.line === n);

  const save = () => {
    if (open === null || !draft.text.trim()) return;
    setComments((c) => [...c, { line: open, severity: draft.severity, text: draft.text.trim() }]);
    setDraft({ severity: "medium", text: "" });
    setOpen(null);
  };

  if (phase === "debrief") {
    const found = r.issues.filter((i) => comments.some((c) => i.lines.includes(c.line)));
    const missed = r.issues.filter((i) => !found.includes(i));
    const fooled = r.herrings.filter((h) => comments.some((c) => h.lines.includes(c.line)));
    const points = found.reduce((n, i) => n + WEIGHT[i.severity], 0);
    const max = r.issues.reduce((n, i) => n + WEIGHT[i.severity], 0);
    const score = Math.max(0, points - fooled.length);
    return (
      <Debrief
        id={interview.id}
        score={score}
        of={max}
        took={took}
        rows={[
          ["Issues found", `${found.length} of ${r.issues.length}`],
          ["Severe issues found", `${found.filter((i) => i.severity === "high").length} of ${r.issues.filter((i) => i.severity === "high").length}`],
          ["False alarms", `${fooled.length} (one point each)`],
          ["Comments written", String(comments.length)],
        ]}
        lead="Issues score 3, 2 or 1 by severity when any comment lands on their lines. Flagging a line that is fine costs a point."
        context={() =>
          `Code review interview: ${interview.title}\nThe candidate's comments:\n${comments.map((c) => `line ${c.line} [${c.severity}]: ${c.text}`).join("\n")}\n\nThe key:\n${r.issues.map((i) => `lines ${i.lines.join(",")} [${i.severity}] ${i.title}: ${i.explain}`).join("\n")}`
        }
      >
        <div className="mt-12 max-w-4xl space-y-4">
          {r.issues.map((i) => {
            const hit = found.includes(i);
            return (
              <div key={i.id} className={cn("rounded-xl border p-5", hit ? "border-[#3f9a5b]/60" : "border-accent/60")}>
                <p className="label text-fg-subtle">
                  {hit ? "Found" : "Missed"} · {i.severity} · line {i.lines.join(", ")}
                </p>
                <p className="mt-2 font-medium">{i.title}</p>
                <p className="mt-1 text-fg-muted">{i.explain}</p>
              </div>
            );
          })}
          {r.herrings.map((h, k) => (
            <div key={k} className="rounded-xl border border-line p-5">
              <p className="label text-fg-subtle">
                {fooled.includes(h) ? "You flagged this, but it is fine" : "Looks wrong, is fine"} · line {h.lines.join(", ")}
              </p>
              <p className="mt-2 text-fg-muted">{h.explain}</p>
            </div>
          ))}
          {missed.length === 0 && fooled.length === 0 && <p className="text-[#3f9a5b]">A clean review: every issue found, no false alarms.</p>}
        </div>
      </Debrief>
    );
  }

  return (
    <div className="mx-auto grid max-w-[100rem] gap-10 px-5 pb-24 pt-8 sm:px-8 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0">
        <div className="rounded-xl border border-line p-5">
          <p className="label text-fg-subtle">Pull request</p>
          <div className="prose prose-tight mt-2" dangerouslySetInnerHTML={{ __html: r.descriptionHtml }} />
        </div>
        <p className="mt-6 text-[0.9rem] text-fg-muted">Click a line number to comment on it. Mark how serious it is.</p>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-[var(--code-bg)] py-3 font-mono text-[0.82rem] leading-6 text-[#e8e2d6]">
          <p className="px-4 pb-2 text-[0.75rem] text-[#a39d91]">{r.file}</p>
          {lines.map((text, k) => {
            const n = k + 1;
            const mine = byLine(n);
            return (
              <div key={n}>
                <div className={cn("group flex", mine.length ? "bg-accent/20" : "hover:bg-white/5")}>
                  <button
                    type="button"
                    onClick={() => setOpen(open === n ? null : n)}
                    aria-label={`Comment on line ${n}`}
                    className="w-12 shrink-0 select-none pr-3 text-right text-[#7d776c] hover:text-white"
                  >
                    {n}
                  </button>
                  <pre className="whitespace-pre pr-4">{text || " "}</pre>
                </div>
                {mine.map((c, j) => (
                  <div key={j} className="ml-12 mr-4 my-1 flex items-start gap-3 rounded-md bg-black/30 px-3 py-2 font-sans text-[0.85rem]">
                    <span className="label text-accent">{c.severity}</span>
                    <span className="min-w-0 flex-1 whitespace-pre-wrap">{c.text}</span>
                    <button type="button" className="text-[#a39d91] hover:text-white" onClick={() => setComments((all) => all.filter((x) => x !== c))} aria-label="Delete comment">
                      ×
                    </button>
                  </div>
                ))}
                {open === n && (
                  <div className="ml-12 mr-4 my-2 rounded-md bg-black/30 p-3 font-sans">
                    <div className="flex gap-2" role="radiogroup" aria-label="Severity">
                      {(["high", "medium", "low"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          role="radio"
                          aria-checked={draft.severity === s}
                          onClick={() => setDraft((d) => ({ ...d, severity: s }))}
                          className={cn("rounded-full border px-3 py-0.5 text-[0.8rem]", draft.severity === s ? "border-white bg-white text-black" : "border-white/30")}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <textarea
                      autoFocus
                      rows={3}
                      value={draft.text}
                      onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
                      onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && save()}
                      placeholder="What is wrong, and what would you ask for instead?"
                      className="mt-2 w-full rounded-md border border-white/20 bg-transparent p-2 text-[0.9rem] outline-none focus:border-white"
                    />
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={save} className="rounded-md bg-white px-3 py-1 text-[0.85rem] text-black">
                        Comment
                      </button>
                      <button type="button" onClick={() => setOpen(null)} className="px-3 py-1 text-[0.85rem]">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <aside className="xl:sticky xl:top-[calc(var(--header-h)+8rem)] xl:self-start">
        <p className="label text-fg-subtle">Your review · {comments.length} comments</p>
        <ol className="mt-3 space-y-2 text-[0.92rem]">
          {[...comments]
            .sort((a, b) => a.line - b.line)
            .map((c, k) => (
              <li key={k} className="rounded-lg border border-line px-3 py-2">
                <span className="label text-fg-subtle">
                  Line {c.line} · {c.severity}
                </span>
                <p className="mt-1">{c.text}</p>
              </li>
            ))}
        </ol>
        <Btn tone="ink" className="mt-6 w-full" onClick={() => window.confirm("Submit your review and see the key?") && onFinish()}>
          Submit review
        </Btn>
      </aside>
    </div>
  );
}
