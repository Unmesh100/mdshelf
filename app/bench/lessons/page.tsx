import type { Metadata } from "next";
import Link from "next/link";
import { LessonDot, LessonMeter } from "@/components/bench/Solved";
import { PageHead } from "@/components/lab/PageHead";
import { SplitSection, SplitSections } from "@/components/SplitSection";
import { lessons } from "@/lib/bench/content";
import { SUBJECTS } from "@/lib/bench/topics";

export const metadata: Metadata = {
  title: "Lessons on the Bench",
  description: "The maths behind machine learning, and the insides of a language model, as short lessons with a figure you can take hold of.",
};

export default function LessonsPage() {
  const all = lessons();
  return (
    <>
      <PageHead title="Lessons">
        Each lesson is one idea and one figure you can take hold of: drag a point, pull a slider, and watch what gives. The first seven parts are the maths. The last goes inside a language model.
      </PageHead>
      <SplitSections>
        {SUBJECTS.map((s) => {
          const own = all.filter((l) => l.subject === s.id);
          if (!own.length) return null;
          return (
            <SplitSection
              key={s.id}
              id={s.id}
              title={s.name}
              about={
                <>
                  {s.about}
                  <span className="mt-5 block max-w-[12rem]">
                    <LessonMeter ids={own.map((l) => l.id)} />
                  </span>
                </>
              }
            >
              <ul className="border-t border-line">
                {own.map((l) => (
                  <li key={l.id} className="border-b border-line">
                    <Link href={`/bench/lessons/${l.id}/`} className="row-link grid grid-cols-[1rem_minmax(0,1fr)_auto] items-baseline gap-x-4 px-2 py-4">
                      <LessonDot id={l.id} />
                      <span>
                        <span className="head block text-xl">{l.title}</span>
                        <span className="mt-1 block text-fg-muted">{l.summary}</span>
                      </span>
                      <span className="tabular-nums text-fg-subtle">{l.minutes} min</span>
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
