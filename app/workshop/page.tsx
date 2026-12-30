import type { Metadata } from "next";
import Link from "next/link";
import { QuietStretch } from "@/components/QuietStretch";
import { Continue } from "@/components/workshop/Continue";
import { DESK_OPEN } from "@/lib/site";
import { animations } from "@/lib/workshop/animations";
import { interviews } from "@/lib/workshop/interviews";
import { labs } from "@/lib/workshop/labs";
import { allPaths } from "@/lib/workshop/paths";
import { problems } from "@/lib/workshop/problems";
import { quizzes } from "@/lib/workshop/quizzes";
import { curatedSheets } from "@/lib/workshop/sheets";

export const metadata: Metadata = {
  title: "The Workshop: write and run code in your browser",
  description: "Write and run code in your browser: judged problems with a growth meter, animated algorithms, multi-file labs, quizzes, timed mock interviews, sheets, paths and duels.",
};

export default function WorkshopHome() {
  const names: Record<string, { title: string; href: string }> = {};
  for (const p of problems) names[`problem:${p.id}`] = { title: p.title, href: `/workshop/problems/${p.id}/` };
  for (const l of labs) names[`lab:${l.id}`] = { title: l.title, href: `/workshop/labs/${l.id}/` };
  for (const q of quizzes) names[`quiz:${q.id}`] = { title: q.title, href: `/workshop/quizzes/${q.id}/` };
  for (const i of interviews) names[`interview:${i.id}`] = { title: i.title, href: `/workshop/interviews/${i.id}/` };
  for (const a of animations) names[`animation:${a.id}`] = { title: a.title, href: `/workshop/patterns/${a.id}/` };
  const questions = quizzes.reduce((n, q) => n + q.questions.length, 0);

  const rooms = [
    { href: "/workshop/problems/", name: `${problems.length} problems`, about: "Write Python or JavaScript, run it on the examples, then submit it to hidden tests. A growth meter times your code at doubling sizes and tells you how it scales." },
    { href: "/workshop/patterns/", name: `${animations.length} animations`, about: "Each pattern played step by step, brute force beside the better way: the line running, the pointers moving, the variables changing. Try your own input." },
    { href: "/workshop/labs/", name: `${labs.length} labs`, about: "Several files, a guide beside them and hidden checks for every task. Build step by step, hunt bugs, or take a project home as a zip." },
    { href: "/workshop/quizzes/", name: `${questions} quiz questions`, about: "Two for every chapter, with the reason for every answer. Practise, sit a timed exam, or review what you got wrong." },
    { href: "/workshop/interviews/", name: `${interviews.length} mock interviews`, about: "Coding, code review, object design and system design rounds on a clock, each with a debrief." },
    ...(DESK_OPEN ? [{ href: "/workshop/companies/", name: "Company briefs", about: "Name a company you are about to talk to and see what its engineers write about, sorted by subject, beside our own pages on the same ground." }] : []),
    { href: "/workshop/paths/", name: `${allPaths().length} paths`, about: "An order to work in across the books and the Workshop, in weekly milestones that tick themselves." },
    { href: "/workshop/sheets/", name: `${curatedSheets().length} sheets`, about: "Lists of problems with a tick for each. Make your own and share it as a link." },
    { href: "/workshop/duel/", name: "Duels", about: "Race a friend on the same problem. The results travel in a link." },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-[96rem] items-center gap-x-14 gap-y-10 px-[var(--gutter)] pb-16 pt-10 sm:pb-24 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h1 className="display text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">Write code and run it here</h1>
          <p className="lead mt-6 max-w-[34rem]">
            Python, JavaScript and SQL run in your browser, so there is nothing to install and nothing to sign up for. Your code and progress stay on this device.
          </p>
          <div className="mt-9">
            <Continue names={names} />
          </div>
        </div>
        <div className="min-w-0">
          <QuietStretch />
        </div>
      </section>
      <section className="border-t border-line" aria-label="What is in the Workshop">
        <ul className="mx-auto max-w-[96rem] divide-y divide-line px-[var(--gutter)]">
          {rooms.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="row-link row-flush group grid gap-x-10 gap-y-1 py-6 sm:grid-cols-[17rem_minmax(0,1fr)] sm:items-baseline lg:grid-cols-[24rem_minmax(0,1fr)]">
                <span className="display text-[clamp(1.5rem,2.4vw,2.125rem)] tabular-nums">
                  <span className="link-of-group">{r.name}</span>
                </span>
                <span className="max-w-[46rem] text-lg text-fg-muted">{r.about}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="bg-surface" aria-labelledby="how">
        <div className="mx-auto grid max-w-[96rem] gap-x-14 gap-y-8 px-[var(--gutter)] py-14 sm:py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <h2 id="how" className="display text-[clamp(2rem,4.2vw,3.5rem)]">
            How it works
          </h2>
          <dl className="space-y-7 text-lg">
            {[
              ["Your work stays in your browser", "Code runs in a worker inside this tab: Python through Pyodide, SQL through SQLite compiled to WebAssembly. Progress, code and notes are saved in local storage, and you can export them from your page."],
              ["Everything is tied to the books", "Every problem, animation, quiz question and lab links back to the chapter that teaches it, and every chapter lists the practice that goes with it."],
              ["An AI helper, if you want one", "It is off until you add your own Anthropic API key on your page. Then an Ask AI panel appears beside problems, labs and interview debriefs. The key stays in your browser."],
              ...(DESK_OPEN ? [["A desk that looks things up", "It finds what a company’s engineers have written before you interview there, and checks facts for the AI helper on about a hundred sites we trust. What is looked up goes to our server and on to context.dev, without your name."]] : []),
            ].map(([t, d]) => (
              <div key={t}>
                <dt className="head text-xl">{t}</dt>
                <dd className="mt-1.5 max-w-[46rem] text-fg-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
