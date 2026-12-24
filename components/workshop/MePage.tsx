"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { loadSettings, MODELS, saveSettings, type ModelId } from "@/lib/workshop/ai";
import type { Path } from "@/lib/workshop/paths";
import { exportAll, importAll, streak, today, useWorkshop, type WorkshopProgress } from "@/lib/workshop/progress";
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
    <div className="space-y-20">
      <section aria-labelledby="who" className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div>
          <h2 id="who" className="label text-fg-subtle">
            So far
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
            {rows.map(([k, n, of]) => (
              <div key={k} className="bg-bg p-5">
                <dt className="text-[0.88rem] text-fg-muted">{k}</dt>
                <dd className="display mt-2 text-[2.2rem] tabular-nums">
                  {n}
                  <span className="text-[1.1rem] text-fg-subtle"> / {of}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-2xl border border-line-strong p-6">
          <p className="label text-fg-subtle">Streak</p>
          <p className="display mt-2 text-[3rem] tabular-nums">
            {streak(p.days)} <span className="text-[1.2rem] text-fg-subtle">days</span>
          </p>
          <p className="text-[0.9rem] text-fg-muted">Longest: {best} days. A day counts when you solve, check, watch, read or take a quiz.</p>
          <div className="mt-5 flex gap-[3px] overflow-x-auto" role="img" aria-label={`Activity over the last 26 weeks: ${p.days.length} active days`}>
            {grid.map((week, w) => (
              <div key={w} className="flex flex-col gap-[3px]">
                {week.map((d, k) => (
                  <span key={k} title={d ?? ""} className={cn("size-[9px] rounded-[2px]", !d ? "bg-transparent" : days.has(d) ? "bg-accent" : "bg-sunken")} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="badges">
        <h2 id="badges" className="label text-fg-subtle">
          Badges
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BADGES.map((b) => {
            const got = b.got(p, totals, best);
            return (
              <li key={b.id} className={cn("rounded-xl border p-4", got ? "border-fg" : "border-line opacity-60")}>
                <p className="font-medium">
                  {got ? "★ " : "☆ "}
                  {b.name}
                </p>
                <p className="mt-1 text-[0.88rem] text-fg-muted">{b.how}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="paths">
        <h2 id="paths" className="label text-fg-subtle">
          Paths
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {paths.map((path) => {
            const { done, total } = pathProgress(path, p);
            const following = p.paths.includes(path.id);
            return (
              <li key={path.id} className="flex flex-wrap items-center gap-4 py-4">
                <Link href={`/workshop/paths/${path.id}/`} className="min-w-0 flex-1 hover:underline">
                  {path.title}
                  {following && <span className="label ml-3 text-accent">Following</span>}
                </Link>
                <span className="label tabular-nums text-fg-subtle">
                  {done} / {total}
                </span>
                {done === total && total > 0 ? (
                  <Link href={`/me/certificate/#${path.id}`} className="text-[0.9rem] underline">
                    Certificate
                  </Link>
                ) : (
                  <span className="text-[0.85rem] text-fg-subtle">Certificate when every step is done</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="notes">
        <h2 id="notes" className="label text-fg-subtle">
          Your chapter notes
        </h2>
        {notes.length === 0 ? (
          <p className="mt-4 text-fg-muted">Notes you write at the end of a chapter collect here.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {notes.map((n) => {
              const c = totals.chapterTitles[n.ref];
              return (
                <li key={n.ref} className="rounded-xl border border-line p-5">
                  <Link href={c?.href ?? "#"} className="font-medium hover:underline">
                    {c?.title ?? n.ref}
                  </Link>
                  <p className="mt-2 line-clamp-6 whitespace-pre-wrap text-[0.93rem] text-fg-muted">{n.text}</p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="ai" id="ai" className="grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="label text-fg-subtle">The AI helper</h2>
          <p className="mt-4 max-w-lg text-fg-muted">
            Off until you add your own key. Then an &ldquo;Ask AI&rdquo; panel appears beside problems, lab steps and interview debriefs, with the page, your code and your results as context.
          </p>
          <fieldset className="mt-6">
            <legend className="text-[0.92rem] font-medium">Model</legend>
            <div className="mt-3 space-y-2">
              {MODELS.map((m) => (
                <label key={m.id} className="flex items-center gap-3 text-[0.95rem]">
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
                  {m.name} <span className="text-fg-subtle">· {m.note}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div id="ai-key" aria-labelledby="ai">
          <KeyForm />
        </div>
      </section>

      <section aria-labelledby="data" className="grid gap-10 lg:grid-cols-2">
        <div>
          <h2 id="data" className="label text-fg-subtle">
            Your data
          </h2>
          <p className="mt-4 max-w-lg text-fg-muted">Everything lives in this browser only: there are no accounts. Export it to move to another browser or to keep a copy. The AI key is never included.</p>
          <div className="mt-6 flex flex-wrap gap-3">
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
            <p className="mt-4 text-[0.92rem]" role="status">
              {message}
            </p>
          )}
        </div>
        <div>
          <label className="block">
            <span className="label text-fg-subtle">Name on certificates</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                localStorage.setItem("workshop-name", e.target.value);
              }}
              placeholder="Your name"
              className="mt-3 w-full rounded-lg border border-line-strong bg-bg px-3 py-2 text-lg outline-none focus:border-fg"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
