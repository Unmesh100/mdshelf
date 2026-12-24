import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { LabProgress } from "@/components/workshop/LabProgress";
import { LANG_NAMES } from "@/components/workshop/ui";
import { labs } from "@/lib/workshop/labs";

export const metadata: Metadata = {
  title: "Labs — The Workshop",
  description: "Build things step by step in the browser, hunt down bugs, and take bigger projects home as a zip with their checks.",
};

const KINDS = [
  { kind: "lab", title: "Labs", about: "Build something real, one step at a time, with checks that tell you when each part works." },
  { kind: "bug", title: "Bug hunts", about: "Working code with a bug report attached. Find the cause, fix it, prove it with the checks." },
  { kind: "project", title: "Projects", about: "Bigger builds. Download your files with a script that runs the checks on your own machine." },
] as const;

export default function LabsPage() {
  return (
    <>
      <PageHead label="(Labs)" title={<>Build it, <em>step by step.</em></>}>
        Several files, a guide beside them, and hidden checks for every task. Python, JavaScript and SQL all run in your browser.
      </PageHead>
      {KINDS.map(({ kind, title, about }) => {
        const own = labs.filter((l) => l.kind === kind);
        if (!own.length) return null;
        return (
          <section key={kind} className="border-t border-line" aria-labelledby={kind}>
            <div className="mx-auto max-w-[100rem] px-5 py-14 sm:px-8">
              <div className="grid items-end gap-4 lg:grid-cols-12">
                <h2 id={kind} className="display text-[clamp(2rem,4vw,3.2rem)] lg:col-span-7">
                  {title}
                </h2>
                <p className="max-w-sm text-fg-muted lg:col-span-5 lg:justify-self-end">{about}</p>
              </div>
              <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {own.map((l) => (
                  <Link key={l.id} href={`/workshop/labs/${l.id}/`} className="group flex flex-col rounded-2xl border border-line-strong p-6 transition-colors hover:bg-surface">
                    <p className="label text-fg-subtle">
                      {LANG_NAMES[l.lang]} · {l.level} · {l.steps.length} steps
                    </p>
                    <p className="display mt-3 text-[1.7rem] group-hover:underline">{l.title}</p>
                    <p className="mt-2 flex-1 text-fg-muted">{l.summary}</p>
                    <div className="mt-6">
                      <LabProgress lab={l.id} total={l.steps.reduce((n, s) => n + s.tasks.length, 0)} bar />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
