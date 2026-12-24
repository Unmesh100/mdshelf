import type { Metadata } from "next";
import { ExerciseList, PracticeTally } from "@/components/lab/ExerciseList";
import { PageHead } from "@/components/lab/PageHead";
import { EXERCISE_KINDS, exerciseCards } from "@/lib/lab/catalog";
import { pad } from "@/lib/format";

export const metadata: Metadata = {
  title: "Practice — The Lab",
  description: "Fix outages, find weak points, estimate from scratch and check what stuck.",
};

export default function PracticePage() {
  const cards = exerciseCards();
  return (
    <>
      <PageHead label="(Practice)" title={<>Break it, <em>then fix it.</em></>} right={<PracticeTally ids={cards.map((c) => c.id)} />}>
        Reading is half of it. Here you make the call: pick a fix, find the weak point, do the sums. Every answer shows you where it leads.
      </PageHead>
      {EXERCISE_KINDS.map(({ kind, title, about }, i) => {
        const own = cards.filter((c) => c.kind === kind);
        if (!own.length) return null;
        return (
          <section key={kind} className="border-t border-line" aria-labelledby={kind}>
            <div className="mx-auto max-w-[100rem] px-5 py-14 sm:px-8 sm:py-20">
              <div className="grid items-end gap-4 lg:grid-cols-12">
                <p className="label text-fg-subtle lg:col-span-3 lg:self-start lg:pt-3">
                  ({pad(i + 1)}) {own.length} exercises
                </p>
                <h2 id={kind} className="display text-[clamp(2.2rem,4.6vw,3.8rem)] lg:col-span-5">
                  {title}
                </h2>
                <p className="max-w-sm text-fg-muted lg:col-span-4 lg:justify-self-end">{about}</p>
              </div>
              <div className="mt-10">
                <ExerciseList cards={own} />
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
