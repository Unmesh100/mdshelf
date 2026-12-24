import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/lab/PageHead";
import { PathBar } from "@/components/workshop/PathView";
import { allPaths, stepCount } from "@/lib/workshop/paths";

export const metadata: Metadata = {
  title: "Paths — The Workshop",
  description: "Ordered routes through the books, animations, problems, labs, quizzes and interviews, in milestones, with your progress.",
};

export default function PathsPage() {
  const paths = allPaths();
  return (
    <>
      <PageHead label="(Paths)" title={<>Know what to do <em>next.</em></>}>
        Each path is an order to work in: chapters, then practice that uses them, in milestones of a week or so. Steps tick themselves as you go.
      </PageHead>
      <section className="mx-auto grid max-w-[100rem] gap-4 px-5 pb-24 sm:px-8 md:grid-cols-2">
        {paths.map((p) => (
          <Link key={p.id} href={`/workshop/paths/${p.id}/`} className="group flex flex-col rounded-2xl border border-line-strong p-7 transition-colors hover:bg-surface">
            <span className="h-1 w-12 rounded-full" style={{ background: p.accent || "var(--accent)" }} aria-hidden />
            <p className="label mt-5 text-fg-subtle">
              About {p.weeks} weeks · {stepCount(p)} steps · {p.milestones.length} milestones
            </p>
            <p className="display mt-3 text-[2rem] group-hover:underline">{p.title}</p>
            <p className="mt-2 flex-1 text-fg-muted">{p.about}</p>
            <div className="mt-6">
              <PathBar path={p} />
            </div>
          </Link>
        ))}
      </section>
    </>
  );
}
