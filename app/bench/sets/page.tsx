import type { Metadata } from "next";
import Link from "next/link";
import { SetBest, WeekCard } from "@/components/bench/SetCards";
import { PageHead } from "@/components/lab/PageHead";
import { SETS } from "@/lib/bench/sets";
import { count } from "@/lib/format";

export const metadata: Metadata = {
  title: "Timed sets on the Bench",
  description: "A new set of problems every Monday, the same for everyone, and four assessments built around what different roles need.",
};

export default function SetsPage() {
  const [week, ...rest] = SETS;
  return (
    <>
      <PageHead title="Timed sets">Problems and short questions on one clock, and a report at the end that shows where the points went.</PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <WeekCard set={week} />
        <h2 className="display mt-16 text-[clamp(1.75rem,3vw,2.5rem)]">Assessments</h2>
        <p className="mt-3 max-w-[42rem] text-lg text-fg-muted">Each is built around what a role needs. Every time you start one, you get a new paper.</p>
        <ul className="mt-8 border-t border-line">
          {rest.map((s) => (
            <li key={s.id} className="border-b border-line">
              <Link href={`/bench/sets/${s.id}/`} className="row-link grid gap-x-14 gap-y-3 px-2 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_12rem]">
                <span className="head text-2xl">{s.name}</span>
                <span className="text-lg text-fg-muted">
                  {s.about}
                  <span className="mt-1 block text-base text-fg-subtle">
                    {s.problems.length ? `${count(s.problems.length, "problem")}, ` : ""}
                    {s.questions} questions, {s.minutes} minutes
                  </span>
                </span>
                <SetBest id={s.id} />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-[42rem] text-fg-muted">These sets are practice. They are our own idea of what each role involves, not questions that any company has asked. Your results stay in this browser, so there is no public ranking, but you can send a friend a link to the paper you took.</p>
      </section>
    </>
  );
}
