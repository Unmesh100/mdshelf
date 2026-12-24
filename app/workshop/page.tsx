import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { Continue } from "@/components/workshop/Continue";
import { animations } from "@/lib/workshop/animations";
import { interviews } from "@/lib/workshop/interviews";
import { labs } from "@/lib/workshop/labs";
import { allPaths } from "@/lib/workshop/paths";
import { problems } from "@/lib/workshop/problems";
import { quizzes } from "@/lib/workshop/quizzes";
import { curatedSheets } from "@/lib/workshop/sheets";

export const metadata: Metadata = {
  title: "The Workshop",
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
    { href: "/workshop/problems/", name: "Problems", count: `${problems.length} problems`, about: "Write Python or JavaScript, run it on the examples, then submit to hidden tests. A growth meter times your code at doubling sizes and tells you how it scales." },
    { href: "/workshop/patterns/", name: "Animated", count: `${animations.length} animations`, about: "Each pattern played step by step, brute force beside the better way: the line running, the pointers moving, the variables changing. Try your own input." },
    { href: "/workshop/labs/", name: "Labs", count: `${labs.length} labs`, about: "Several files, a guide beside them and hidden checks for every task. Build step by step, hunt bugs, or take a project home as a zip." },
    { href: "/workshop/quizzes/", name: "Quizzes", count: `${questions} questions`, about: "Two questions for every chapter, with the reason for every answer. Practise, sit a timed exam, or review what you got wrong." },
    { href: "/workshop/interviews/", name: "Interviews", count: `${interviews.length} rounds`, about: "Coding, code review, object design and system design rounds on a clock, each with a debrief." },
    { href: "/workshop/paths/", name: "Paths", count: `${allPaths().length} paths`, about: "An order to work in across the books and the Workshop, in weekly milestones that tick themselves." },
    { href: "/workshop/sheets/", name: "Sheets", count: `${curatedSheets().length} curated`, about: "Lists of problems with a tick for each. Make your own and share it as a link." },
    { href: "/workshop/duel/", name: "Duels", count: "Two clocks", about: "Race a friend on the same problem. The results travel in a link." },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-[100rem] gap-10 px-5 pb-14 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <p className="label text-fg-subtle">(The Workshop)</p>
          <h1 className="display mt-6 text-[clamp(3rem,8vw,7rem)] leading-[0.92]">
            Code it, <em>right here.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-fg-muted">
            Python, JavaScript and SQL run in your browser, so there is nothing to install and nothing to sign up for. Your code and progress stay on this device.
          </p>
        </div>
        <div className="lg:col-span-5">
          <Continue names={names} />
        </div>
      </section>
      <section className="border-t border-line" aria-label="Rooms">
        <ul className="mx-auto grid max-w-[100rem] sm:grid-cols-2 xl:grid-cols-4">
          {rooms.map((r, k) => (
            <li key={r.href} className={`border-b border-line ${k % 4 !== 3 ? "xl:border-r" : ""} ${k % 2 === 0 ? "sm:border-r xl:border-r" : ""}`}>
              <Link href={r.href} className="group flex h-full flex-col p-6 transition-colors hover:bg-surface sm:p-8">
                <p className="label text-fg-subtle">{r.count}</p>
                <p className="display mt-4 text-[2.2rem]">{r.name}</p>
                <p className="mt-3 flex-1 text-[0.97rem] text-fg-muted">{r.about}</p>
                <ArrowRight className="mt-6 size-5 transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="mx-auto grid max-w-[100rem] gap-8 px-5 py-16 sm:px-8 lg:grid-cols-3">
        {[
          ["Nothing leaves your browser", "Code runs in a worker inside this tab: Python through Pyodide, SQL through SQLite compiled to WebAssembly. Progress, code and notes are saved in local storage, and you can export them from your page."],
          ["Tied to the books", "Every problem, animation, quiz question and lab links back to the chapter that teaches it, and every chapter lists the practice that goes with it."],
          ["An AI helper, if you want one", "Off by default. Add your own Anthropic API key on your page and an Ask AI panel appears beside problems, labs and interview debriefs. The key stays in your browser."],
        ].map(([t, d]) => (
          <div key={t}>
            <p className="font-medium">{t}</p>
            <p className="mt-2 text-fg-muted">{d}</p>
          </div>
        ))}
      </section>
    </>
  );
}
