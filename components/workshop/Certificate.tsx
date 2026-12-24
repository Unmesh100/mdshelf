"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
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
];

/** What the path was made of, such as "10 chapters, 1 quiz and 1 design puzzle". */
function contents(path: Path): string {
  const kinds = path.milestones.flatMap((m) => m.steps.map((s) => s.kind));
  const parts = COUNTED.map(([kind, one, many]) => [kinds.filter((k) => k === kind).length, one, many] as const)
    .filter(([n]) => n > 0)
    .map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : (parts[0] ?? "");
}

/** A printable certificate for a finished path, issued from progress saved in this browser. */
export function Certificate({ paths }: { paths: Path[] }) {
  const id = useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => null);
  const name = useSyncExternalStore(subscribeHash, () => localStorage.getItem("workshop-name") ?? "", () => "");
  const p = useWorkshop();
  if (id === null) return null;
  const path = paths.find((x) => x.id === id);
  if (!path) return <p className="text-lg text-fg-muted">There is no path called &ldquo;{id}&rdquo;.</p>;
  const { done, total } = pathProgress(path, p);
  if (done < total) {
    return (
      <p className="text-lg text-fg-muted">
        This certificate appears when every step of <Link href={`/workshop/paths/${path.id}/`} className="underline">{path.title}</Link> is done. You have done {done} of {total}.
      </p>
    );
  }
  const last = Math.max(0, ...p.days.map((d) => new Date(`${d}T12:00:00`).getTime()));
  return (
    <div>
      <div className="mb-6 flex gap-3 print:hidden">
        <Btn tone="ink" onClick={() => window.print()}>
          Print or save as PDF
        </Btn>
        {!name && <span className="self-center text-[0.9rem] text-fg-muted">Add your name on <Link href="/me/" className="underline">your page</Link> first.</span>}
      </div>
      <article className="mx-auto aspect-[1.414] w-full max-w-4xl rounded-sm border-[6px] border-double border-fg bg-bg p-[6%] text-center print:max-w-none print:border-4">
        <p className="label text-fg-subtle">mdshelf · The Workshop</p>
        <p className="mt-[5%] font-serif text-[clamp(1rem,2vw,1.3rem)] italic text-fg-muted">This is to record that</p>
        <p className="display mt-[2%] text-[clamp(2rem,6vw,4.4rem)]">{name || "Your name"}</p>
        <p className="mt-[3%] font-serif text-[clamp(1rem,2vw,1.3rem)] italic text-fg-muted">worked through every step of the path</p>
        <p className="display mt-[2%] text-[clamp(1.5rem,4vw,2.8rem)]">{path.title}</p>
        <p className="mx-auto mt-[3%] max-w-xl text-[clamp(0.8rem,1.5vw,1rem)] text-fg-muted">
          {total} steps across {path.milestones.length} milestones: {contents(path)}.
        </p>
        <p className="label mt-[6%] text-fg-subtle">{new Date(last || Date.now()).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</p>
        <p className="mt-2 text-[0.72rem] text-fg-subtle">Issued by the learner from progress saved in their own browser. Not an accredited qualification.</p>
      </article>
    </div>
  );
}
