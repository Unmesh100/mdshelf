"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon, CloseIcon } from "@/components/icons";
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
      <h1 className="head text-[1.625rem] leading-tight tracking-tight text-balance">{exercise.title}</h1>
      <p className="mt-1.5 flex justify-between gap-4 text-[0.9375rem] text-fg-subtle">
        <span className="font-semibold text-book">{KIND[exercise.kind]}</span>
        {right ?? <span>{exercise.minutes} min</span>}
      </p>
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
      <p className="flex items-center gap-2.5 font-semibold" style={{ color }}>
        <span className="grid size-6 place-items-center rounded-[6px] text-bg" style={{ background: color }}>
          {good ? <CheckIcon width={14} height={14} strokeWidth={3} /> : kind === "bad" ? <CloseIcon width={13} height={13} strokeWidth={3} /> : <span className="h-[3px] w-2.5 rounded-[1px] bg-current" />}
        </span>
        {word}
      </p>
      <p className="head mt-3 text-xl">{title}</p>
      <Paragraphs text={why} className="mt-3" />
      {children}
    </div>
  );
}

export function SeeStep({ link, className }: { link: StepLinks[string] | undefined; className?: string }) {
  if (!link) return null;
  return (
    <Link href={link.href} className={cn("group block border-y border-line py-3.5", className)}>
      <span className="block text-[0.9375rem] text-fg-subtle">See it in {link.lesson}</span>
      <span className="head link-of-group text-lg">{link.step}</span>
    </Link>
  );
}

export function Takeaway({ text }: { text: string }) {
  return (
    <div className="mt-6 rounded-lg bg-surface p-4">
      <p className="font-semibold">Take away</p>
      <p className="lab-prose mt-1">{rich(text)}</p>
    </div>
  );
}

export function NextLink({ next }: { next: NextExercise }) {
  return (
    <Link href={next ? `/lab/practice/${next.id}/` : "/lab/practice/"} className="btn-ink min-w-0 flex-1 justify-between">
      <span className="min-w-0 truncate">
        <span className="opacity-75">{next ? "Next: " : "Back to "}</span>
        {next ? next.title : "all exercises"}
      </span>
    </Link>
  );
}
