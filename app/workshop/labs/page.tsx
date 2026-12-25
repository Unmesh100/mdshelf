import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { LabProgress } from "@/components/workshop/LabProgress";
import { LANG_NAMES } from "@/lib/workshop/langs";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { labs } from "@/lib/workshop/labs";

export const metadata: Metadata = {
  title: "Labs in the Workshop",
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
      <PageHead title="Labs">
        Several files, a guide beside them, and hidden checks for every task. Python, JavaScript and SQL all run in your browser.
      </PageHead>
      <SplitSections>
        {KINDS.map(({ kind, title, about }) => {
          const own = labs.filter((l) => l.kind === kind);
          if (!own.length) return null;
          return (
            <SplitSection key={kind} id={kind} title={title} about={about}>
              <ul className="border-t border-line">
                {own.map((l) => (
                  <li key={l.id} className="border-b border-line">
                    <Link href={`/workshop/labs/${l.id}/`} className="row-link grid gap-x-6 gap-y-1 px-2 py-5 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-baseline">
                      <span>
                        <span className="head block text-xl">{l.title}</span>
                        <span className="mt-1 block text-fg-muted">{l.summary}</span>
                      </span>
                      <span className="text-[0.9375rem] text-fg-subtle sm:text-right">
                        <span className="block">
                          {LANG_NAMES[l.lang]}, {l.level}
                        </span>
                        <LabProgress lab={l.id} total={l.steps.reduce((n, s) => n + s.tasks.length, 0)} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SplitSection>
          );
        })}
      </SplitSections>
    </>
  );
}
