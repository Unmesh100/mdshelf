import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
import { Course, Resume } from "@/components/lab/Course";
import { HeroStage } from "@/components/lab/HeroStage";
import { blueprints, exercises, getOutline, lessons, sheets } from "@/lib/lab/catalog";

export const metadata: Metadata = {
  title: "The Lab — system design you can watch",
  description: "Interactive lessons that build real systems one animated step at a time, with exercises, blueprints and cheatsheets.",
};

export default function LabPage() {
  const outline = getOutline();
  const steps = lessons.reduce((n, l) => n + l.steps.length, 0);
  const more = [
    { href: "/lab/practice/", title: "Practice", count: `${exercises.length} exercises`, text: "Fix an outage, find the weak point, do the sums. Every choice shows you where it leads." },
    { href: "/lab/blueprints/", title: "Blueprints", count: `${blueprints.length} systems`, text: "Real products at six sizes. Drag the scale and watch the architecture grow into it." },
    { href: "/lab/cheatsheets/", title: "Cheatsheets", count: `${sheets.length} sheets`, text: "Each part of the course on one page, for the evening before the interview." },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-[100rem] items-center gap-x-14 gap-y-12 px-5 pb-20 pt-10 sm:px-8 sm:pb-28 sm:pt-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="label fade-up text-fg-subtle">(The Lab)</p>
          <h1 className="display mt-7 text-[clamp(3.4rem,8vw,7rem)]">
            <span className="line-mask">
              <span>Systems,</span>
            </span>
            <span className="line-mask">
              <span style={{ ["--d" as string]: 1 }}>
                <em>in motion.</em>
              </span>
            </span>
          </h1>
          <p className="fade-up mt-7 max-w-md text-lg leading-relaxed text-fg-muted text-pretty" style={{ ["--d" as string]: 2 }}>
            The library explains how systems work. Here you watch them: requests travel, queues fill, databases struggle, and each step fixes one thing and shows you the next.
          </p>
          <div className="fade-up mt-9" style={{ ["--d" as string]: 3 }}>
            <Resume outline={outline} />
          </div>
        </div>
        <div className="fade-up lg:col-span-7" style={{ ["--d" as string]: 2 }}>
          <HeroStage />
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="course">
        <div className="mx-auto max-w-[100rem] px-5 pt-20 sm:px-8 sm:pt-28">
          <div className="grid gap-6 pb-14 sm:pb-20 lg:grid-cols-12">
            <p className="label text-fg-subtle lg:col-span-4">(01) The course</p>
            <h2 id="course" className="display text-[clamp(2.6rem,6vw,5.4rem)] lg:col-span-8">
              {lessons.length} lessons, <em>{steps} small steps.</em>
            </h2>
          </div>
          <Course outline={outline} />
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="more">
        <div className="mx-auto max-w-[100rem] px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-6 lg:grid-cols-12">
            <p className="label text-fg-subtle lg:col-span-4">(02) Put it to use</p>
            <h2 id="more" className="display text-[clamp(2.6rem,6vw,5.4rem)] lg:col-span-8">
              Then <em>try it.</em>
            </h2>
          </div>
          <ul className="mt-14 grid gap-px border border-line bg-line lg:grid-cols-3">
            {more.map((m) => (
              <li key={m.href} className="bg-bg">
                <Link href={m.href} className="group flex h-full min-h-[17rem] flex-col p-7 transition-colors duration-500 hover:bg-surface sm:p-9">
                  <span className="label flex items-center justify-between text-fg-subtle">
                    {m.count}
                    <ArrowUpRight width={18} height={18} className="transition-all duration-500 group-hover:rotate-45 group-hover:text-accent" />
                  </span>
                  <span className="display mt-auto pt-12 text-[2.9rem]">{m.title}</span>
                  <span className="mt-3 max-w-sm leading-relaxed text-fg-muted">{m.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
