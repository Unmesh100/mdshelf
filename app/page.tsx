import Link from "next/link";
import { PLAN } from "@/lib/site";
import type { ReactNode } from "react";
import { BoardPreview } from "@/components/board/BoardPreview";
import { CoverArt } from "@/components/CoverArt";
import { Footer } from "@/components/Footer";
import { ArrowRight } from "@/components/icons";
import { HeroStage } from "@/components/lab/HeroStage";
import { QuietStretch } from "@/components/QuietStretch";
import { Shelf } from "@/components/Shelf";
import { Figure } from "@/components/bench/figures";
import { benchProblems, dataLabs, lessons as benchLessons } from "@/lib/bench/content";
import { papers } from "@/lib/bench/papers";
import { projects } from "@/lib/bench/projects";
import { puzzles } from "@/lib/board/puzzles";
import { books, getChapters } from "@/lib/content";
import { bookStyle, count, hours } from "@/lib/format";
import { blueprints, exercises, lessons } from "@/lib/lab/catalog";
import { animations } from "@/lib/workshop/animations";
import { interviews } from "@/lib/workshop/interviews";
import { labs as workshopLabs } from "@/lib/workshop/labs";
import { problems } from "@/lib/workshop/problems";
import { quizzes } from "@/lib/workshop/quizzes";
import "./lab/lab.css";
import "./workshop/workshop.css";

const WRAP = "mx-auto max-w-[96rem] px-[var(--gutter)]";
const GRID = "grid grid-cols-12 gap-x-[var(--gutter)]";

type Room = { slug: string; name: string; title: string; lead: string; facts: string; open: string; piece: ReactNode };

export default function HomePage() {
  const shelf = books.map((book) => ({ book, chapters: getChapters(book.slug) }));
  const chapters = shelf.reduce((n, s) => n + s.chapters.length, 0);
  const questions = quizzes.reduce((n, q) => n + q.questions.length, 0);
  const first = shelf[0];

  const rooms: Room[] = [
    {
      slug: "lab",
      name: "Lab",
      title: "Watch a system grow",
      lead: "Requests travel, queues fill and databases struggle. Each step changes one thing, so you see why every part is there.",
      facts: `${count(lessons.length, "lesson")}, ${count(exercises.length, "exercise")} and ${count(blueprints.length, "worked blueprint")}.`,
      open: "Open the Lab",
      piece: <HeroStage />,
    },
    {
      slug: "board",
      name: "Board",
      title: "Draw your own design",
      lead: "Place the parts, connect them, then lay your drawing beside a worked answer and see what you left out.",
      facts: `${count(puzzles.length, "puzzle")}, from a pair of web servers to a language model with six impatient teams.`,
      open: "Open the Board",
      piece: (
        <Link href={`/board/${puzzles[0].id}/`} className="group block">
          <span className="block transition-[translate] duration-500 ease-[var(--ease)] group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5" aria-hidden>
            <BoardPreview puzzle={puzzles[0]} />
          </span>
          <span className="mt-4 flex items-center justify-between gap-4 text-[1.0625rem]">
            <span>
              Try this puzzle: <span className="link-of-group font-semibold">{puzzles[0].title}</span>
            </span>
            <ArrowRight className="shrink-0 transition-[translate] duration-500 ease-[var(--ease)] group-hover:translate-x-1" />
          </span>
        </Link>
      ),
    },
    {
      slug: "workshop",
      name: "Workshop",
      title: "Change the input, watch the answer move",
      lead: "Python, JavaScript and SQL run in your browser. Write a solution, run it on the examples, then submit it to hidden tests.",
      facts: `${count(problems.length, "problem")}, ${count(animations.length, "animation")}, ${count(workshopLabs.length, "lab")}, ${questions} quiz questions and ${count(interviews.length, "mock interview")}.`,
      open: "Open the Workshop",
      piece: <QuietStretch />,
    },
    {
      slug: "bench",
      name: "Bench",
      title: "Build machine learning from its parts",
      lead: "Take hold of an idea with a figure you can drag, then write it yourself in Python, one small function at a time.",
      facts: `${count(benchLessons().length, "lesson")}, ${count(benchProblems().length, "problem")}, ${count(papers.length, "famous paper")} to rebuild, ${count(dataLabs().length, "data lab")} and ${count(projects().length, "project")}.`,
      open: "Open the Bench",
      piece: <Figure id="way-down" />,
    },
  ];

  return (
    <>
      <main id="main">
        {/* The shelf */}
        <section className={`${WRAP} overflow-x-clip pb-16 pt-7 sm:pt-10 min-[900px]:pb-20`} aria-labelledby="title">
          <div className={`${GRID} mb-7 items-end gap-y-5 sm:mb-9`}>
            <h1 id="title" className="display col-span-12 text-[clamp(2.75rem,1rem+3.9vw,4.75rem)] leading-[0.94] lg:col-span-8">
              <span className="intro-line" style={{ ["--l" as string]: 0 }}>
                <span>Six books on</span>
              </span>{" "}
              <span className="intro-line" style={{ ["--l" as string]: 1 }}>
                <span>building software</span>
              </span>
            </h1>
            <p className="lead col-span-12 max-w-[34rem] lg:col-span-4">
              {chapters} long chapters with tested code and drawn figures, and four rooms to practise what they teach.{" "}
              <Link href="/pricing/" className="link text-fg">
                {PLAN.price}, {PLAN.terms}
              </Link>
              , for all of it.
            </p>
          </div>
          <Shelf
            books={shelf.map(({ book, chapters: list }) => ({
              slug: book.slug,
              title: book.title,
              lines: book.lines,
              description: book.description,
              accent: book.accent,
              chapters: list.length,
              hours: hours(list.reduce((m, c) => m + c.readingMinutes, 0)),
              first: list[0].slug,
              cover: <CoverArt motif={book.motif} />,
            }))}
          />
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 min-[900px]:hidden" style={bookStyle(first.book.accent)}>
            <Link href={`/${first.book.slug}/${first.chapters[0].slug}/`} className="btn-ink">
              Start with {first.book.title} <ArrowRight />
            </Link>
            <p className="text-fg-muted">A thicker book takes longer to read.</p>
          </div>
        </section>

        {/* The rooms */}
        <section className="border-t border-line" aria-labelledby="rooms">
          <div className={`${WRAP} ${GRID} gap-y-6 pb-12 pt-16 sm:pt-24`}>
            <h2 id="rooms" className="display col-span-12 text-[length:var(--t-l)] lg:col-span-7">
              Read a chapter, then go and practise it
            </h2>
            <p className="lead col-span-12 max-w-[32rem] lg:col-span-4 lg:col-start-9 lg:self-end">
              Four rooms, all in your browser. There is nothing to install and nothing to sign up for, and your progress stays on this device.
            </p>
          </div>
          <ul>
            {rooms.map((room) => (
              <li key={room.slug} className="border-t border-line">
                <div className={`${WRAP} ${GRID} gap-y-9 py-12 sm:py-16 lg:py-20`}>
                  <div className="col-span-12 self-start lg:sticky lg:top-[calc(var(--header-h)+2.5rem)] lg:col-span-4">
                    <h3>
                      <span className="display block text-[clamp(3.25rem,1.6rem+5vw,7rem)] leading-[0.86]">{room.name}</span>
                      <span className="sr-only">: </span>
                      <span className="head mt-4 block text-[length:var(--t-m)] leading-tight">{room.title}</span>
                    </h3>
                    <p className="mt-4 max-w-[30rem] text-[1.0625rem] leading-relaxed text-fg-muted">{room.lead}</p>
                    <p className="mt-3 max-w-[30rem] text-[0.9375rem] leading-relaxed text-fg-subtle tabular-nums">{room.facts}</p>
                    <Link href={`/${room.slug}/`} className="btn-ink mt-7">
                      {room.open} <ArrowRight />
                    </Link>
                  </div>
                  <div className="col-span-12 min-w-0 lg:col-span-8">{room.piece}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* The contents of every book */}
        <section id="index" className="border-t border-line bg-surface" aria-labelledby="index-title">
          <div className={`${WRAP} py-16 sm:py-24`}>
            <div className={`${GRID} items-end gap-y-5`}>
              <h2 id="index-title" className="display col-span-12 text-[length:var(--t-l)] lg:col-span-7">
                Contents
              </h2>
              <p className="lead col-span-12 max-w-[32rem] lg:col-span-4 lg:col-start-9">
                {chapters} chapters, each one long sitting, with the code and figures to go with it.
              </p>
            </div>
            <div className="mt-12 grid gap-x-[var(--gutter)] gap-y-16 sm:mt-16 md:grid-cols-2 xl:grid-cols-3">
              {shelf.map(({ book, chapters: list }) => (
                <div key={book.slug} style={bookStyle(book.accent)}>
                  <h3>
                    <Link href={`/${book.slug}/`} transitionTypes={["open-book"]} className="contents-tab cloth spine flex min-h-[4.75rem] items-end justify-between gap-4 px-4 pb-3 pt-4 text-[2.125rem] text-on-book">
                      <span>{book.title}</span>
                      <span className="whitespace-nowrap pb-1 font-sans text-[0.875rem] font-semibold tracking-normal [font-stretch:100%] tabular-nums">{count(list.length, "chapter")}</span>
                    </Link>
                  </h3>
                  <ol className="mt-3">
                    {list.map((ch) => (
                      <li key={ch.slug}>
                        <Link href={`/${book.slug}/${ch.slug}/`} className="row-link grid grid-cols-[1.75rem_minmax(0,1fr)] items-baseline gap-x-1 px-3 py-[0.4375rem] tabular-nums">
                          <span className="num-flip text-fg-subtle">
                            <span>{ch.number}</span>
                            <span aria-hidden>→</span>
                          </span>
                          <span className="min-w-0">{ch.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
