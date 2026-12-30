"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadSettings, MODELS, saveSettings, type ModelId } from "@/lib/workshop/ai";
import type { Path } from "@/lib/workshop/paths";
import { exportAll, importAll, streak, today, useWorkshop, type WorkshopProgress } from "@/lib/workshop/progress";
import { AccountPanel } from "@/components/auth/AccountPanel";
import { CheckIcon } from "@/components/icons";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { count } from "@/lib/format";
import { DESK_OPEN } from "@/lib/site";
import { cn } from "@/lib/utils";
import { KeyForm } from "./AskAI";
import { pathProgress } from "./PathView";
import { Btn } from "./ui";

export type MeTotals = {
  problems: number;
  animations: number;
  labTasks: number;
  quizzes: string[];
  interviews: number;
  chapters: number;
  patterns: { slug: string; problems: string[] }[];
  chapterTitles: Record<string, { title: string; href: string }>;
  interviewKinds: Record<string, string>;
  lessons: number;
  dataLabs: number;
  /** The problems of each paper track. */
  papers: string[][];
};

type Badge = { id: string; name: string; how: string; got: (p: WorkshopProgress, t: MeTotals, best: number) => boolean };

const solvedCount = (p: WorkshopProgress) => Object.values(p.problems).filter((x) => x.solved).length;
const taskCount = (p: WorkshopProgress) => Object.values(p.labs).reduce((n, l) => n + Object.values(l).reduce((m, c) => m + c.passed.length, 0), 0);

const BADGES: Badge[] = [
  { id: "first-solve", name: "First solve", how: "Solve any problem.", got: (p) => solvedCount(p) >= 1 },
  { id: "ten", name: "Ten down", how: "Solve ten problems.", got: (p) => solvedCount(p) >= 10 },
  { id: "twenty-five", name: "Twenty-five", how: "Solve twenty-five problems.", got: (p) => solvedCount(p) >= 25 },
  { id: "every-pattern", name: "Every pattern", how: "Solve a problem in every pattern that has one.", got: (p, t) => t.patterns.length > 0 && t.patterns.every((x) => x.problems.some((id) => p.problems[id]?.solved)) },
  { id: "watcher", name: "Watcher", how: "Watch five animations to the last step.", got: (p) => Object.values(p.animations).filter((a) => a.seen).length >= 5 },
  { id: "builder", name: "Builder", how: "Pass ten lab tasks.", got: (p) => taskCount(p) >= 10 },
  { id: "reader", name: "Reader", how: "Read ten chapters to the end.", got: (p) => Object.keys(p.reads).length >= 10 },
  { id: "bookworm", name: "Bookworm", how: "Read every chapter of every book.", got: (p, t) => Object.keys(p.reads).length >= t.chapters },
  { id: "sharp", name: "Sharp", how: "Score 90% or more in a quiz.", got: (p) => Object.values(p.quizzes).some((q) => q.of > 0 && q.best / q.of >= 0.9) },
  { id: "calm", name: "Calm under the clock", how: "Finish a mock interview.", got: (p) => Object.keys(p.interviews).length >= 1 },
  { id: "all-rounder", name: "All-rounder", how: "Finish one interview of each kind.", got: (p, t) => ["coding", "review", "lld", "design"].every((k) => Object.keys(p.interviews).some((id) => t.interviewKinds[id] === k)) },
  { id: "hands-on", name: "Hands on", how: "Finish ten lessons on the Bench.", got: (p) => Object.keys(p.lessons).length >= 10 },
  { id: "rebuilt", name: "Rebuilt", how: "Solve every problem of a paper.", got: (p, t) => t.papers.some((ids) => ids.every((id) => p.problems[id]?.solved)) },
  { id: "gold", name: "Struck gold", how: "Win a gold medal in a data lab.", got: (p) => Object.values(p.data).some((d) => d.medal === 3) },
  { id: "dream", name: "Out-dreamed", how: "Beat the Dreamer in the arena.", got: (p) => (p.arena.dreamer?.won ?? 0) > 0 },
  { id: "on-time", name: "On time", how: "Earn 80% of the points in a timed set.", got: (p) => Object.values(p.sets).some((s) => s.points / s.of >= 0.8) },
  { id: "week", name: "A week running", how: "Practise seven days in a row.", got: (_p, _t, best) => best >= 7 },
  { id: "month", name: "A month running", how: "Practise thirty days in a row.", got: (_p, _t, best) => best >= 30 },
];

/** Longest run of consecutive days. */
function bestStreak(days: string[]): number {
  const set = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const d of set) {
    const cur = new Date(`${d}T12:00:00`);
    run = prev && Math.round((cur.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }
  return best;
}

export function MePage({ totals, paths }: { totals: MeTotals; paths: Path[] }) {
  const p = useWorkshop();
  const [name, setName] = useState("");
  const [model, setModel] = useState<ModelId>("claude-opus-5-5");
  const [message, setMessage] = useState<string | null>(null);
  const [notes, setNotes] = useState<{ ref: string; text: string }[]>([]);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only values, read once after hydration */
    setName(localStorage.getItem("workshop-name") ?? "");
    setModel(loadSettings().model);
    const found: { ref: string; text: string }[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith("notes:")) found.push({ ref: k.slice(6), text: localStorage.getItem(k) ?? "" });
    }
    setNotes(found.sort((a, b) => a.ref.localeCompare(b.ref)));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const days = useMemo(() => new Set(p.days), [p.days]);
  const best = bestStreak(p.days);
  const solved = solvedCount(p);
  const tasks = taskCount(p);
  const rows: [string, number, number][] = [
    ["Problems solved", solved, totals.problems],
    ["Lab tasks passed", tasks, totals.labTasks],
    ["Animations watched", Object.values(p.animations).filter((a) => a.seen).length, totals.animations],
    ["Chapters read", Object.keys(p.reads).length, totals.chapters],
    ["Quizzes taken", totals.quizzes.filter((id) => p.quizzes[id]).length, totals.quizzes.length],
    ["Interviews finished", Object.keys(p.interviews).length, totals.interviews],
    ["Bench lessons done", Object.keys(p.lessons).length, totals.lessons],
    ["Data labs with a medal", Object.values(p.data).filter((d) => d.medal > 0).length, totals.dataLabs],
  ];

  // 26 weeks of days, ending this week, Monday first.
  const grid = useMemo(() => {
    const end = new Date();
    const monday = new Date(end);
    monday.setDate(end.getDate() - ((end.getDay() + 6) % 7) - 25 * 7);
    return Array.from({ length: 26 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const day = new Date(monday);
        day.setDate(monday.getDate() + w * 7 + d);
        return day > end ? null : today(day);
      }),
    );
  }, []);

  const download = () => {
    const blob = new Blob([exportAll()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mdshelf-progress-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const restore = async (f: File) => {
    try {
      const n = importAll(await f.text());
      setMessage(`Restored ${n} saved items. Reload other open tabs to see them.`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "That file could not be read.");
    }
  };

  const wipe = () => {
    if (!window.confirm("Delete all your progress, code, notes and sheets from this browser? Export first if you want to keep them.")) return;
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (/^(workshop-|lab-progress|board:|notes:)/.test(k) && k !== "workshop-ai-key") doomed.push(k);
    }
    doomed.forEach((k) => localStorage.removeItem(k));
    location.reload();
  };

  return (
    <SplitSections>
      <SplitSection id="account" title="Your account" about="Who you are and whether you have the plan. Your progress below is not part of it: that stays in this browser.">
        <AccountPanel />
      </SplitSection>

      <SplitSection
        id="so-far"
        title="So far"
        about={
          <>
            {streak(p.days) > 0 ? `${count(streak(p.days), "day")} in a row, ${best} at best. ` : best > 0 ? `Your best run is ${count(best, "day")}. ` : ""}A day counts when you solve, check, watch, read or take a quiz.
          </>
        }
      >
        <dl className="divide-y divide-line border-y border-line text-lg tabular-nums">
          {rows.map(([k, n, of]) => (
            <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 py-3.5 sm:px-2 sm:grid-cols-[14rem_minmax(0,1fr)_6rem]">
              <dt>{k}</dt>
              <dd className="h-2.5 rounded-[2px] bg-sunken max-sm:order-last max-sm:col-span-2" aria-hidden>
                <span className="block h-full rounded-[2px] bg-good" style={{ width: `${(100 * n) / Math.max(1, of)}%` }} />
              </dd>
              <dd className="text-right">
                {n} <span className="text-fg-subtle">of {of}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex gap-[2px] sm:gap-1" role="img" aria-label={`Activity over the last 26 weeks: ${count(p.days.length, "active day")}`}>
          {grid.map((week, w) => (
            <div key={w} className="flex min-w-0 flex-1 flex-col gap-[2px] sm:gap-1">
              {week.map((d, k) => (
                <span key={k} title={d ?? ""} className={cn("aspect-[2/1] min-h-[11px] rounded-[2px]", !d ? "bg-transparent" : days.has(d) ? "bg-good" : "bg-sunken")} />
              ))}
            </div>
          ))}
        </div>
        <p className="mt-3 text-[0.9375rem] text-fg-subtle">The last 26 weeks, a column for each.</p>
      </SplitSection>

      <SplitSection id="badges" title="Badges" about={`${BADGES.filter((b) => b.got(p, totals, best)).length} of ${BADGES.length} earned.`}>
        <ul className="grid gap-x-10 border-t border-line sm:grid-cols-2">
          {BADGES.map((b) => {
            const got = b.got(p, totals, best);
            return (
              <li key={b.id} className="flex items-start gap-3 border-b border-line py-3.5 sm:px-2">
                <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", got ? "bg-good text-bg" : "shadow-[inset_0_0_0_1.5px_var(--line-strong)]")}>
                  {got && <CheckIcon width={12} height={12} strokeWidth={3} />}
                  <span className="sr-only">{got ? "Earned" : "Not earned yet"}</span>
                </span>
                <span>
                  <span className="block font-semibold">{b.name}</span>
                  <span className="block text-fg-muted">{b.how}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </SplitSection>

      <SplitSection id="paths" title="Paths and plans" about="Finish every step of one and it gives you a certificate.">
        <ul className="border-t border-line">
          {paths.map((path) => {
            const { done, total } = pathProgress(path, p);
            const finished = done === total && total > 0;
            return (
              <li key={path.id} className="flex items-baseline gap-4 border-b border-line py-4 sm:px-2">
                <Link href={path.href} className="link head min-w-0 flex-1 text-lg">
                  {path.title}
                </Link>
                {finished && (
                  <Link href={`/me/certificate/#${path.id}`} className="link">
                    Certificate
                  </Link>
                )}
                <span className="tabular-nums text-fg-subtle">
                  {p.paths.includes(path.id) && "Following, "}
                  {done} of {total}
                </span>
              </li>
            );
          })}
        </ul>
      </SplitSection>

      <SplitSection id="notes" title="Your chapter notes" about="Notes you write at the end of a chapter collect here.">
        {notes.length === 0 ? (
          <p className="border-y border-line py-4 sm:px-2 text-lg text-fg-muted">No notes yet.</p>
        ) : (
          <ul className="border-t border-line">
            {notes.map((n) => {
              const c = totals.chapterTitles[n.ref];
              return (
                <li key={n.ref} className="border-b border-line py-5 sm:px-2">
                  <Link href={c?.href ?? "#"} className="link head text-lg">
                    {c?.title ?? n.ref}
                  </Link>
                  <p className="mt-2 line-clamp-6 max-w-[44rem] whitespace-pre-wrap text-fg-muted">{n.text}</p>
                </li>
              );
            })}
          </ul>
        )}
      </SplitSection>

      <SplitSection id="ai" title="The AI helper" about={<>Off until you add your own key. Then an &ldquo;Ask AI&rdquo; panel appears beside problems, lab steps and interview debriefs, with the page, your code and your results as context.{DESK_OPEN && " When it is unsure of a fact it can look on the sites we trust, and it shows you every search."}</>}>
        <div id="ai-key">
          <KeyForm />
        </div>
        <fieldset className="mt-8">
          <legend className="head text-lg">Model</legend>
          <div className="mt-2">
            {MODELS.map((m) => (
              <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="model"
                  className="size-4 accent-[var(--accent)]"
                  checked={model === m.id}
                  onChange={() => {
                    setModel(m.id);
                    saveSettings({ model: m.id });
                  }}
                />
                <span>
                  {m.name} <span className="text-fg-subtle">({m.note})</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </SplitSection>

      <SplitSection id="data" title="Your data" about="Your progress lives in this browser only, whether or not you are signed in. Export it to move to another browser or to keep a copy. The AI key is never included.">
        <div className="flex flex-wrap gap-3">
          <Btn tone="ink" onClick={download}>
            Export progress
          </Btn>
          <Btn onClick={() => file.current?.click()}>Import progress</Btn>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void restore(f);
              e.target.value = "";
            }}
          />
          <Btn tone="quiet" onClick={wipe}>
            Delete everything
          </Btn>
        </div>
        {message && (
          <p className="mt-4" role="status">
            {message}
          </p>
        )}
        <label className="mt-8 block max-w-md">
          <span className="font-semibold">Name on certificates</span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              localStorage.setItem("workshop-name", e.target.value);
            }}
            placeholder="Your name"
            className="field mt-2 h-12 px-4 text-lg"
          />
        </label>
      </SplitSection>
    </SplitSections>
  );
}
