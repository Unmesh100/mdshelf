import Link from "next/link";
import { BoardPreview } from "@/components/board/BoardPreview";
import { CoverArt } from "@/components/CoverArt";
import { Footer } from "@/components/Footer";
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

const WRAP = "mx-auto max-w-[96rem] px-5 sm:px-8";
const TITLE = "display text-[clamp(2rem,4.2vw,3.5rem)]";
const LEAD = "text-lg leading-relaxed text-fg-muted";

export default function HomePage() {
  const shelf = books.map((book) => ({ book, chapters: getChapters(book.slug) }));
  const chapters = shelf.reduce((n, s) => n + s.chapters.length, 0);
  const questions = quizzes.reduce((n, q) => n + q.questions.length, 0);

  return (
    <>
      <main id="main">
        <section className={`${WRAP} overflow-x-clip pb-16 pt-8 sm:pb-24 sm:pt-12`}>
          <div className="mb-9 grid items-end gap-x-16 gap-y-6 sm:mb-12 lg:grid-cols-[minmax(0,1fr)_26rem]">
            <h1 className="display max-w-[13ch] text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">Six books on building software</h1>
            <div>
              <p className={LEAD}>
                {chapters} long chapters with tested code and drawn figures, and four places to practise what they teach. Free and open source.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={`/${books[0].slug}/${shelf[0].chapters[0].slug}/`} className="btn-ink">
                  Read the first chapter
                </Link>
                <a href="#index" className="link font-semibold">
                  See all {chapters} chapters
                </a>
              </div>
            </div>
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
              cover: <CoverArt motif={book.motif} />,
            }))}
          />
        </section>

        <section className="bg-surface py-16 sm:py-24" aria-labelledby="lab">
          <div className={`${WRAP} grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]`}>
            <div>
              <h2 id="lab" className={TITLE}>
                Watch a system grow in the Lab
              </h2>
              <p className={`${LEAD} mt-5 max-w-[34rem]`}>
                Requests travel, queues fill and databases struggle. Each step changes one thing, so you see why every part is there.
              </p>
              <p className="mt-4 max-w-[34rem] text-fg-muted">
                {count(lessons.length, "lesson")}, {count(exercises.length, "exercise")} and {count(blueprints.length, "worked blueprint")}.
              </p>
              <Link href="/lab/" className="btn-ink mt-7">
                Open the Lab
              </Link>
            </div>
            <div className="min-w-0">
              <HeroStage />
            </div>
          </div>
        </section>

        <section className={`${WRAP} py-16 sm:py-24`} aria-labelledby="workshop">
          <div className="mb-10 grid items-end gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
            <h2 id="workshop" className={`${TITLE} max-w-[18ch]`}>
              Change the input and see the answer move
            </h2>
            <p className={LEAD}>
              The Workshop runs Python, JavaScript and SQL in your browser. It has {problems.length} problems like this one,{" "}
              {animations.length} animations, {workshopLabs.length} labs, {questions} quiz questions and {interviews.length} mock interviews.{" "}
              <Link href="/workshop/" className="link text-fg">
                Open the Workshop
              </Link>
            </p>
          </div>
          <QuietStretch />
        </section>

        <section className={`${WRAP} grid items-center gap-x-14 gap-y-10 pb-16 sm:pb-24 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]`} aria-labelledby="board">
          <Link href={`/board/${puzzles[0].id}/`} className="min-w-0 rounded-xl max-lg:order-last">
            <BoardPreview puzzle={puzzles[0]} />
          </Link>
          <div>
            <h2 id="board" className={TITLE}>
              Draw your own design on the Board
            </h2>
            <p className={`${LEAD} mt-5 max-w-[34rem]`}>
              {count(puzzles.length, "puzzle")}, from a pair of web servers to a language model with six impatient teams. Place the parts, connect them, then compare your drawing with a worked answer.
            </p>
            <Link href="/board/" className="btn-ink mt-7">
              Open the Board
            </Link>
          </div>
        </section>

        <section className="bg-surface py-16 sm:py-24" aria-labelledby="bench">
          <div className={`${WRAP} grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]`}>
            <div>
              <h2 id="bench" className={TITLE}>
                Build machine learning on the Bench
              </h2>
              <p className={`${LEAD} mt-5 max-w-[34rem]`}>
                Take hold of an idea, then write it yourself in Python. {benchLessons().length} lessons with figures like this one, {benchProblems().length} problems, {papers.length} famous papers to rebuild, {dataLabs().length} data labs and {projects().length} projects.
              </p>
              <Link href="/bench/" className="btn-ink mt-7">
                Open the Bench
              </Link>
            </div>
            <div className="min-w-0">
              <Figure id="way-down" />
            </div>
          </div>
        </section>

        <section id="index" className="border-t border-line py-16 sm:py-24" aria-labelledby="index-title">
          <div className={WRAP}>
            <h2 id="index-title" className={TITLE}>
              All {chapters} chapters
            </h2>
            <div className="mt-10 grid gap-x-10 gap-y-14 sm:mt-14 md:grid-cols-2 xl:grid-cols-3">
              {shelf.map(({ book, chapters: list }) => (
                <div key={book.slug} style={bookStyle(book.accent)}>
                  <h3>
                    <Link href={`/${book.slug}/`} className="display flex min-h-14 items-center rounded-md bg-book px-4 text-xl text-on-book">
                      {book.title}
                    </Link>
                  </h3>
                  <ol className="mt-2">
                    {list.map((ch) => (
                      <li key={ch.slug}>
                        <Link href={`/${book.slug}/${ch.slug}/`} className="row-link grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-baseline gap-x-2 rounded-md px-4 py-2 tabular-nums">
                          <span className="text-fg-subtle">{ch.number}</span>
                          <span>{ch.title}</span>
                          <span className="pl-3 text-[0.9375rem] text-fg-subtle">{ch.readingMinutes} min</span>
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
