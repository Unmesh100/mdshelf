import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { InterviewScore } from "@/components/workshop/InterviewScore";
import { interviews, KIND_NAMES } from "@/lib/workshop/interviews";

export const metadata: Metadata = {
  title: "Mock interviews — The Workshop",
  description: "Four kinds of interview round on a clock: coding with hidden tests, code review against a key, object design and system design, each with a debrief.",
};

const KINDS = [
  { kind: "coding", about: "Clarify, plan, code against hidden tests, then answer follow-ups, on one clock." },
  { kind: "review", about: "Comment on a pull request. Scored against a key of real issues, with a point lost for each false alarm." },
  { kind: "lld", about: "Design the classes in beats, then compare with a model answer and score yourself on a rubric." },
  { kind: "design", about: "From rough numbers to failure modes, in beats, with the Board open beside you." },
] as const;

export default function InterviewsPage() {
  return (
    <>
      <PageHead label="(Interviews)" title={<>Practise the <em>room.</em></>}>
        Timed rounds that feel like the real thing, and a debrief after each: a score where it can be measured, a rubric where it cannot, and an optional AI interviewer using your own key.
      </PageHead>
      {KINDS.map(({ kind, about }) => {
        const own = interviews.filter((i) => i.kind === kind);
        if (!own.length) return null;
        return (
          <section key={kind} className="border-t border-line" aria-labelledby={`k-${kind}`}>
            <div className="mx-auto grid max-w-[100rem] gap-8 px-5 py-12 sm:px-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 id={`k-${kind}`} className="display text-[clamp(1.8rem,3vw,2.6rem)]">
                  {KIND_NAMES[kind]}
                </h2>
                <p className="mt-3 max-w-sm text-fg-muted">{about}</p>
              </div>
              <ul className="divide-y divide-line border-y border-line lg:col-span-8">
                {own.map((i) => (
                  <li key={i.id}>
                    <Link href={`/workshop/interviews/${i.id}/`} className="group grid gap-x-6 gap-y-1 py-5 hover:bg-surface sm:grid-cols-[minmax(0,1fr)_6rem_8rem] sm:items-center sm:px-2">
                      <span>
                        <span className="block text-lg font-medium group-hover:underline">{i.title}</span>
                        <span className="mt-1 block text-[0.92rem] text-fg-muted">{i.summary}</span>
                      </span>
                      <span className="text-[0.88rem] text-fg-subtle">
                        {i.minutes} min · {i.level}
                      </span>
                      <InterviewScore id={i.id} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </>
  );
}
