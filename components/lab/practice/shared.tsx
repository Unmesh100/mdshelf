"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, CheckIcon, CloseIcon } from "@/components/icons";
import { rich } from "@/lib/lab/text";
import type { Exercise } from "@/lib/lab/types";
import { cn } from "@/lib/utils";

/** A lesson step with its names filled in on the server. */
export type StepLinks = Record<string, { href: string; lesson: string; step: string }>;
export type NextExercise = { id: string; title: string } | undefined;

const KIND = { incident: "Fix the incident", spot: "Spot the weak point", drill: "Do the math", quiz: "Quick check" };

export function ExerciseHead({ exercise, right }: { exercise: Exercise; right?: ReactNode }) {
  return (
    <>
      <div className="label flex items-center justify-between gap-3 text-fg-subtle">
        <Link href="/lab/practice/" className="flex items-center gap-2.5 transition-colors hover:text-fg">
          <span className="size-1.5 rounded-full bg-book" />
          {KIND[exercise.kind]}
        </Link>
        {right ?? (
          <span>
            {exercise.level} · {exercise.minutes} min
          </span>
        )}
      </div>
      <h1 className="mt-5 font-serif text-[2rem] leading-[1.05] tracking-[-0.015em] text-balance">{exercise.title}</h1>
    </>
  );
}

export const Paragraphs = ({ text, className }: { text: string[]; className?: string }) => (
  <div className={cn("lab-prose", className)}>
    {text.map((t) => (
      <p key={t}>{rich(t)}</p>
    ))}
  </div>
);

export type VerdictKind = "best" | "ok" | "bad" | "right" | "wrong";
const VERDICT: Record<VerdictKind, { word: string; color: string }> = {
  best: { word: "That fixes it", color: "var(--lab-good)" },
  ok: { word: "Helps, but not enough", color: "var(--lab-warn)" },
  bad: { word: "Not this one", color: "var(--lab-bad)" },
  right: { word: "Weak point found", color: "var(--lab-good)" },
  wrong: { word: "This part will hold", color: "var(--lab-warn)" },
};

export function Verdict({ kind, title, why, children }: { kind: VerdictKind; title: string; why: string[]; children?: ReactNode }) {
  const { word, color } = VERDICT[kind];
  const good = kind === "best" || kind === "right";
  return (
    <div className="lab-tones lab-swap" role="status">
      <p className="label flex items-center gap-2" style={{ color }}>
        <span className="grid size-5 place-items-center rounded-full text-bg" style={{ background: color }}>
          {good ? <CheckIcon width={12} height={12} strokeWidth={3} /> : kind === "ok" || kind === "wrong" ? <span className="text-[0.8rem] leading-none">~</span> : <CloseIcon width={11} height={11} strokeWidth={3} />}
        </span>
        {word}
      </p>
      <p className="mt-3 font-serif text-[1.5rem] leading-[1.12] tracking-[-0.01em]">{title}</p>
      <Paragraphs text={why} className="mt-3 !text-[0.95rem]" />
      {children}
    </div>
  );
}

export function SeeStep({ link, className }: { link: StepLinks[string] | undefined; className?: string }) {
  if (!link) return null;
  return (
    <Link href={link.href} className={cn("group flex items-center gap-3 border-y border-line py-3 text-[0.9rem] text-fg-muted transition-colors hover:text-fg", className)}>
      <span className="min-w-0 flex-1">
        <span className="label block text-fg-subtle">See it in {link.lesson}</span>
        <span className="mt-1 block font-serif text-[1.12rem] leading-tight text-fg">{link.step}</span>
      </span>
      <ArrowUpRight width={16} height={16} className="shrink-0 transition-transform duration-500 group-hover:rotate-45" />
    </Link>
  );
}

export function Takeaway({ text }: { text: string }) {
  return (
    <div className="mt-6 border-l-2 border-book pl-4">
      <p className="label text-book">Take away</p>
      <p className="lab-prose mt-1.5">{rich(text)}</p>
    </div>
  );
}

export function NextLink({ next }: { next: NextExercise }) {
  return (
    <Link href={next ? `/lab/practice/${next.id}/` : "/lab/practice/"} className="btn-ink min-w-0 flex-1 justify-between">
      <span className="min-w-0 truncate">
        <span className="opacity-60">{next ? "Next: " : "Back to "}</span>
        {next ? next.title : "all exercises"}
      </span>
      <span className="btn-arrow">
        <ArrowRight width={16} height={16} />
      </span>
    </Link>
  );
}
