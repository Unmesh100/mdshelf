import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { PathBar } from "@/components/workshop/PathView";
import { allPaths } from "@/lib/workshop/paths";

export const metadata: Metadata = {
  title: "Paths in the Workshop",
  description: "Ordered routes through the books, animations, problems, labs, quizzes and interviews, in milestones, with your progress.",
};

export default function PathsPage() {
  const paths = allPaths();
  return (
    <>
      <PageHead title="Paths">
        Each path is an order to work in: chapters, then practice that uses them, in milestones of a week or so. Steps tick themselves as you go.
      </PageHead>
      <section className="mx-auto max-w-[96rem] px-5 pb-24 sm:px-8">
        <ul className="border-t border-line">
          {paths.map((p) => (
            <li key={p.id} className="border-b border-line">
              <Link href={`/workshop/paths/${p.id}/`} className="row-link grid gap-x-14 gap-y-3 px-2 py-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_12rem]">
                <span className="display text-[clamp(1.5rem,2.4vw,2.125rem)]">{p.title}</span>
                <span className="text-lg text-fg-muted">
                  {p.about} About {p.weeks} weeks.
                </span>
                <PathBar path={p} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
