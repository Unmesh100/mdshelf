import type { Metadata } from "next";
import { ExerciseList, PracticeTally } from "@/components/lab/ExerciseList";
import { PageHead } from "@/components/lab/PageHead";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { EXERCISE_KINDS, exerciseCards } from "@/lib/lab/catalog";

export const metadata: Metadata = {
  title: "Practice in the Lab",
  description: "Fix outages, find weak points, estimate from scratch and check what stuck.",
};

export default function PracticePage() {
  const cards = exerciseCards();
  return (
    <>
      <PageHead title="Practice" right={<PracticeTally ids={cards.map((c) => c.id)} />}>
        Reading is half of it. Here you make the call: pick a fix, find the weak point, do the sums. Every answer shows you where it leads.
      </PageHead>
      <SplitSections>
        {EXERCISE_KINDS.map(({ kind, title, about }) => {
          const own = cards.filter((c) => c.kind === kind);
          if (!own.length) return null;
          return (
            <SplitSection key={kind} id={kind} title={title} about={about}>
              <ExerciseList cards={own} />
            </SplitSection>
          );
        })}
      </SplitSections>
    </>
  );
}
