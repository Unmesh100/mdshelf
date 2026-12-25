import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { LabProgress } from "@/components/workshop/LabProgress";
import { projects } from "@/lib/bench/projects";
import { count } from "@/lib/format";

export const metadata: Metadata = {
  title: "Projects on the Bench",
  description: "Build the machinery of machine learning in NumPy, step by step: an autograd engine, a language model, answers from your own notes, and a serving engine.",
};

export default function ProjectsPage() {
  return (
    <>
      <PageHead title="Projects">Bigger builds, a step at a time. Each one gives you a working program of a few hundred lines that you wrote yourself, with checks along the way and a zip to take home.</PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <ul className="border-t border-line">
          {projects().map((p) => (
            <li key={p.id} className="border-b border-line">
              <Link href={`/bench/projects/${p.id}/`} className="row-link grid gap-x-14 gap-y-3 px-2 py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_12rem]">
                <span className="display text-[clamp(1.5rem,2.4vw,2.125rem)]">{p.title}</span>
                <span className="text-lg text-fg-muted">
                  {p.summary}
                  <span className="mt-1 block text-base text-fg-subtle">
                    {count(p.steps.length, "step")}, {p.level.toLowerCase()}
                  </span>
                </span>
                <LabProgress lab={p.id} total={p.steps.reduce((n, s) => n + s.tasks.length, 0)} bar />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
