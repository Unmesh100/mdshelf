"use client";

import Link from "next/link";
import { type ReactNode, useSyncExternalStore } from "react";
import type { Path, PathStep } from "@/lib/workshop/paths";
import { useWorkshop } from "@/lib/workshop/progress";
import { Btn } from "./ui";
import { pathProgress } from "./PathView";

const subscribeHash = (fn: () => void) => {
  window.addEventListener("hashchange", fn);
  return () => window.removeEventListener("hashchange", fn);
};

const COUNTED: [PathStep["kind"], string, string][] = [
  ["chapter", "chapter", "chapters"],
  ["animation", "animation", "animations"],
  ["problem", "problem", "problems"],
  ["lab", "lab", "labs"],
  ["quiz", "quiz", "quizzes"],
  ["interview", "interview round", "interview rounds"],
  ["board", "design puzzle", "design puzzles"],
  ["lesson", "lesson", "lessons"],
  ["data", "data lab", "data labs"],
  ["paper", "paper", "papers"],
  ["set", "timed set", "timed sets"],
];

/** What the path was made of, such as "10 chapters, 1 quiz and 1 design puzzle". */
function contents(path: Path): string {
  const kinds = path.milestones.flatMap((m) => m.steps.map((s) => s.kind));
  const parts = COUNTED.map(([kind, one, many]) => [kinds.filter((k) => k === kind).length, one, many] as const)
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : (parts[0] ?? "");
}

const Waiting = ({ children }: { children: ReactNode }) => (
  <>
    <h1 className="display text-[clamp(2.25rem,4.8vw,4rem)]">Your certificate</h1>
    <p className="mt-5 max-w-[42rem] text-lg leading-relaxed text-fg-muted">{children}</p>
  </>
);

/** A printable certificate for a finished path, issued from progress saved in this browser. */
export function Certificate({ paths }: { paths: Path[] }) {
  const id = useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => null);
  const name = useSyncExternalStore(subscribeHash, () => localStorage.getItem("workshop-name") ?? "", () => "");
  const p = useWorkshop();
  if (id === null) return null;
  const path = paths.find((x) => x.id === id);
  if (!path) {
    return (
      <Waiting>
        A certificate belongs to a path. Choose one from <Link href="/workshop/paths/" className="link">the paths</Link>.
      </Waiting>
    );
  }
  const { done, total } = pathProgress(path, p);
  if (done < total) {
    return (
      <Waiting>
        This certificate appears when every step of <Link href={path.href} className="link">{path.title}</Link> is done. You have done {done} of {total}.
      </Waiting>
    );
  }
  const last = Math.max(0, ...p.days.map((d) => new Date(`${d}T12:00:00`).getTime()));
  return (
    <div>
      <div className="mb-6 flex gap-3 print:hidden">
        <Btn tone="ink" onClick={() => window.print()}>
          Print or save as PDF
        </Btn>
        {!name && <span className="self-center text-fg-muted">Add your name on <Link href="/me/" className="link">your page</Link> first.</span>}
      </div>
      <article className="mx-auto grid aspect-[1.414] w-full max-w-5xl grid-cols-[7%_minmax(0,1fr)] bg-bg shadow-[0_0_0_1px_var(--line-strong)] print:max-w-none print:shadow-none" style={{ printColorAdjust: "exact" }}>
        <div className="grid grid-rows-[5fr_3fr_4fr_2fr_3fr]" aria-hidden>
          {["#2443d6", "#f1b52b", "#7d1f3f", "#1f7a52", "#e8552b"].map((c) => (
            <span key={c} style={{ background: c }} />
          ))}
        </div>
        <div className="flex flex-col p-[6%]">
          <p className="text-[clamp(0.8rem,1.6vw,1.15rem)] text-fg-muted">This records that</p>
          <p className="display mt-[1%] text-[clamp(1.5rem,5.4vw,3.75rem)]">{name || "Your name"}</p>
          <p className="mt-[4%] text-[clamp(0.8rem,1.6vw,1.15rem)] text-fg-muted">worked through every step of</p>
          <h1 className="head mt-[1%] text-[clamp(1.1rem,3.2vw,2.25rem)] leading-tight">{path.title}</h1>
          <p className="mt-[3%] max-w-[46em] text-[clamp(0.7rem,1.3vw,0.95rem)] text-fg-muted">
            {total} steps across {path.milestones.length} milestones: {contents(path)}.
          </p>
          <div className="mt-auto flex items-end justify-between gap-6 text-[clamp(0.7rem,1.2vw,0.9rem)]">
            <p className="max-w-[34em] text-fg-subtle">Issued by the learner from progress saved in their own browser. Not an accredited qualification.</p>
            <p className="shrink-0 text-right">
              <span className="head block">mdshelf</span>
              {new Date(last || Date.now()).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
        </div>
      </article>
    </div>
  );
}
