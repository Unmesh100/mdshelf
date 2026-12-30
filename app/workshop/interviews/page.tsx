import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { InterviewScore } from "@/components/workshop/InterviewScore";
import { DESK_OPEN } from "@/lib/site";
import { interviews, KIND_NAMES, roundName } from "@/lib/workshop/interviews";

export const metadata: Metadata = {
  title: "Mock interviews in the Workshop",
  description: "Four kinds of interview round on a clock: coding with hidden tests, code review against a key, object design and system design, each with a debrief.",
};

const KINDS = [
  { kind: "coding", about: "Clarify, plan, code against hidden tests, then answer follow-ups, on one clock." },
  { kind: "review", about: "Comment on a pull request. Scored against a key of real issues, with a point lost for each false alarm." },
  { kind: "lld", about: "Design the classes in parts, then compare with a model answer and score yourself on a rubric." },
  { kind: "design", about: "From rough numbers to failure modes, in parts, with the Board open beside you." },
] as const;

export default function InterviewsPage() {
  return (
    <>
      <PageHead title="Mock interviews">
        Timed rounds that feel like the real thing, and a debrief after each: a score where it can be measured, a rubric where it cannot, and an optional AI interviewer using your own key.
      </PageHead>
      <SplitSections>
        {KINDS.map(({ kind, about }) => {
          const own = interviews.filter((i) => i.kind === kind);
          if (!own.length) return null;
          return (
            <SplitSection key={kind} id={`k-${kind}`} title={KIND_NAMES[kind]} about={about}>
              <ul className="border-t border-line">
                {own.map((i) => (
                  <li key={i.id} className="border-b border-line">
                    <Link href={`/workshop/interviews/${i.id}/`} className="row-link grid gap-x-6 gap-y-1 px-2 py-5 sm:grid-cols-[minmax(0,1fr)_10rem] sm:items-baseline">
                      <span>
                        <span className="head block text-xl">{roundName(i)}</span>
                        <span className="mt-1 block text-fg-muted">{i.summary}</span>
                      </span>
                      <span className="text-[0.9375rem] text-fg-subtle sm:text-right">
                        <span className="block">
                          {i.minutes} min, {i.level}
                        </span>
                        <InterviewScore id={i.id} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SplitSection>
          );
        })}
        {DESK_OPEN && (
          <aside className="slip max-w-[46rem]">
            <h2 className="head text-xl">Know which company it is?</h2>
            <p className="mt-1.5 text-lg text-fg-muted">See what its engineers write about, and practise the same ground here before you meet them.</p>
            <Link href="/workshop/companies/" className="btn mt-5">
              Look a company up
            </Link>
          </aside>
        )}
      </SplitSections>
    </>
  );
}
