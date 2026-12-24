import type { Metadata } from "next";
import { PageHead } from "@/components/lab/PageHead";
import { MePage, type MeTotals } from "@/components/workshop/MePage";
import { books, getBook, getChapters } from "@/lib/content";
import { animations } from "@/lib/workshop/animations";
import { interviews } from "@/lib/workshop/interviews";
import { labs } from "@/lib/workshop/labs";
import { allPaths } from "@/lib/workshop/paths";
import { problems } from "@/lib/workshop/problems";
import { quizzes } from "@/lib/workshop/quizzes";

export const metadata: Metadata = {
  title: "Your progress",
  description: "Your streak, badges, paths, notes and settings, kept in this browser. Export or import them, and set up the optional AI helper.",
};

export default function Me() {
  const chapterTitles: MeTotals["chapterTitles"] = {};
  for (const b of books) for (const c of getChapters(b.slug)) chapterTitles[`${b.slug}/${c.slug}`] = { title: `${getBook(b.slug)?.short ?? b.slug} ${c.number}: ${c.title}`, href: `/${b.slug}/${c.slug}/` };
  const totals: MeTotals = {
    problems: problems.length,
    animations: animations.length,
    labTasks: labs.reduce((n, l) => n + l.steps.reduce((m, s) => m + s.tasks.length, 0), 0),
    quizzes: quizzes.map((q) => q.id),
    interviews: interviews.length,
    chapters: Object.keys(chapterTitles).length,
    patterns: getChapters("problem-patterns")
      .map((c) => ({ slug: c.slug, problems: problems.filter((p) => p.pattern === c.slug).map((p) => p.id) }))
      .filter((x) => x.problems.length),
    chapterTitles,
    interviewKinds: Object.fromEntries(interviews.map((i) => [i.id, i.kind])),
  };
  return (
    <>
      <PageHead label="(You)" title={<>Your shelf, <em>so far.</em></>}>
        Everything here is saved in this browser and nowhere else. There is no account to make.
      </PageHead>
      <div className="mx-auto max-w-[100rem] px-5 pb-24 sm:px-8">
        <MePage totals={totals} paths={allPaths()} />
      </div>
    </>
  );
}
