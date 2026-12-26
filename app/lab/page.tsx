import type { Metadata } from "next";
import Link from "next/link";
import { Course, Resume } from "@/components/lab/Course";
import { HeroStage } from "@/components/lab/HeroStage";
import { blueprints, exercises, getOutline, lessons, sheets } from "@/lib/lab/catalog";

export const metadata: Metadata = {
  title: "The Lab: system design you can watch",
  description: "Interactive lessons that build real systems one animated step at a time, with exercises, blueprints and cheatsheets.",
};

export default function LabPage() {
  const outline = getOutline();
  const steps = lessons.reduce((n, l) => n + l.steps.length, 0);
  const more = [
    { href: "/lab/practice/", title: `${exercises.length} exercises`, text: "Fix an outage, find the weak point, do the sums. Every choice shows you where it leads." },
    { href: "/lab/blueprints/", title: `${blueprints.length} blueprints`, text: "Real products at six sizes. Drag the scale and watch the architecture grow into it." },
    { href: "/lab/cheatsheets/", title: `${sheets.length} cheatsheets`, text: "Each part of the course on one page, for the evening before the interview." },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-[96rem] items-center gap-x-14 gap-y-10 px-[var(--gutter)] pb-16 pt-10 sm:pb-24 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h1 className="display text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">Watch systems at work</h1>
          <p className="lead mt-6 max-w-[34rem]">
            The books explain how systems work. Here you watch them: requests travel, queues fill, databases struggle, and each step fixes one thing and shows you the next.
          </p>
          <div className="mt-8">
            <Resume outline={outline} />
          </div>
        </div>
        <div className="min-w-0">
          <HeroStage />
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="course">
        <div className="mx-auto max-w-[96rem] px-[var(--gutter)] py-14 sm:py-20">
          <h2 id="course" className="display max-w-[22ch] text-[clamp(2rem,4.2vw,3.5rem)]">
            The course: {lessons.length} lessons in {steps} small steps
          </h2>
          <div className="mt-10 sm:mt-14">
            <Course outline={outline} />
          </div>
        </div>
      </section>

      <section className="bg-surface" aria-labelledby="more">
        <div className="mx-auto grid max-w-[96rem] gap-x-14 gap-y-8 px-[var(--gutter)] py-14 sm:py-20 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <h2 id="more" className="display text-[clamp(2rem,4.2vw,3.5rem)]">
            Then try it yourself
          </h2>
          <ul className="divide-y divide-line border-y border-line">
            {more.map((m) => (
              <li key={m.href}>
                <Link href={m.href} className="row-link row-flush group grid gap-x-10 gap-y-1 py-6 sm:grid-cols-[14rem_minmax(0,1fr)] sm:items-baseline">
                  <span className="head text-2xl">
                    <span className="link-of-group">{m.title}</span>
                  </span>
                  <span className="text-lg text-fg-muted">{m.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
