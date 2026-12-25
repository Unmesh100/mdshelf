import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { PathBar } from "@/components/workshop/PathView";
import { minutesOf, plans } from "@/lib/bench/plans";
import { hours } from "@/lib/format";
import { stepCount } from "@/lib/workshop/paths";

export const metadata: Metadata = {
  title: "Plans on the Bench",
  description: "Four routes through lessons, problems, data labs, projects and chapters, for four kinds of work in machine learning, with a pace you choose.",
};

export default function PlansPage() {
  return (
    <>
      <PageHead title="Plans">
        One order to work in for each of four jobs. Pick the hours you have in a week, and the plan tells you what to do next and when you will be done.
      </PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <ul className="border-t border-line">
          {plans().map((p) => (
            <li key={p.id} className="border-b border-line">
              <Link href={p.href} className="row-link grid gap-x-14 gap-y-3 px-2 py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_12rem]">
                <span className="display text-[clamp(1.5rem,2.4vw,2.125rem)]">{p.title}</span>
                <span className="text-lg text-fg-muted">
                  {p.about}
                  <span className="mt-1 block text-base text-fg-subtle">
                    {stepCount(p)} steps, about {hours(minutesOf(p))} hours
                  </span>
                </span>
                <PathBar path={p} />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-[42rem] text-fg-muted">
          The <Link href="/workshop/paths/" className="link">paths in the Workshop</Link> do the same for coding interviews, system design and the books.
        </p>
      </section>
    </>
  );
}
