import type { Metadata } from "next";
import Link from "next/link";
import { Figure } from "@/components/bench/figures";
import { Today } from "@/components/bench/Today";
import { Continue } from "@/components/workshop/Continue";
import { benchProblems, dataLabs, lessons } from "@/lib/bench/content";
import { benchNames } from "@/lib/bench/names";
import { papers } from "@/lib/bench/papers";
import { plans } from "@/lib/bench/plans";
import { projects } from "@/lib/bench/projects";
import { SETS } from "@/lib/bench/sets";
import { topicName } from "@/lib/bench/view";
import { REPO } from "@/lib/site";

export const metadata: Metadata = {
  title: "The Bench: build machine learning from its parts",
  description: "Build machine learning from its parts in your browser: NumPy problems, lessons with figures you can move, papers rebuilt step by step, and timed sets.",
};

export default function BenchHome() {
  const problems = benchProblems();
  const rooms = [
    { href: "/bench/problems/", name: `${problems.length} problems`, about: "From a distance between two points to a whole transformer block. You get a formula and a blank function, and hidden tests check what you write in NumPy." },
    { href: "/bench/lessons/", name: `${lessons().length} lessons`, about: "One idea each, with a figure you can take hold of. Vectors, slopes, chance and information first, then the inside of a language model." },
    { href: "/bench/papers/", name: `${papers.length} papers`, about: "What a famous paper said, in plain words, and the problems that rebuild it piece by piece: attention, residual networks, diffusion and more." },
    { href: "/bench/data/", name: `${dataLabs().length} data labs`, about: "Real data and a blank page. Clean it, fit a model, and send your guesses for rows you cannot see. A bronze, silver or gold medal says how good they were." },
    { href: "/bench/projects/", name: `${projects().length} projects`, about: "Programs that grow over four steps: a tool that finds gradients by itself, a small storyteller, a search over your notes, and an engine that serves a model." },
    { href: "/bench/arena/", name: "The arena", about: "Write a program that gathers nuts in a garden, and play it against opponents of rising skill. Then play it against your own older versions." },
    { href: "/bench/sets/", name: `${SETS.length} timed sets`, about: "Problems and questions on one clock. One is new every Monday and the same for everyone. Others are built around a role." },
    { href: "/bench/plans/", name: `${plans().length} plans`, about: "An order to work in for a machine learning engineer, a data scientist, a research engineer and an inference engineer, at the pace you choose." },
  ];

  return (
    <>
      <section className="mx-auto grid max-w-[96rem] items-start gap-x-14 gap-y-10 px-[var(--gutter)] pb-16 pt-10 sm:pb-24 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h1 className="display text-balance text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">Build machine learning from its parts</h1>
          <p className="lead mt-6 max-w-[34rem]">
            Write the pieces yourself, in Python with NumPy, and see them work. Everything runs in your browser. There is nothing to install, to sign up for or to pay.
          </p>
          <div className="mt-9">
            <Continue
              names={benchNames()}
              start={{
                text: "Take hold of a figure and see how two arrows agree, then write it in one line of Python. Everything you do is saved in this browser.",
                links: [
                  { href: `/bench/lessons/${lessons()[0].id}/`, label: "Start the first lesson" },
                  { href: "/bench/plans/", label: "Follow a plan" },
                ],
              }}
            />
          </div>
        </div>
        <div className="grid min-w-0 gap-10">
          <Figure id="way-down" />
          <Today problems={problems.map((p) => ({ id: p.id, title: p.title, summary: p.summary, difficulty: p.difficulty, topic: topicName(p) }))} />
        </div>
      </section>
      <section className="border-t border-line" aria-label="What is on the Bench">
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
            <div>
              <dt className="head text-xl">Python runs on your own device</dt>
              <dd className="mt-1.5 max-w-[46rem] text-fg-muted">The first run fetches Python and NumPy, which takes some seconds. After that your browser keeps them. The data labs add pandas and scikit-learn. There is no graphics card behind this, so the models are small enough to train while you watch.</dd>
            </div>
            <div>
              <dt className="head text-xl">It belongs with the books</dt>
              <dd className="mt-1.5 max-w-[46rem] text-fg-muted">
                Problems, lessons and labs lead to the chapters behind them, in{" "}
                <Link href="/learning-systems/" className="link">
                  Learning Systems
                </Link>{" "}
                and{" "}
                <Link href="/generative-systems/" className="link">
                  Generative Systems
                </Link>
                , and those chapters lead back here.
              </dd>
            </div>
            <div>
              <dt className="head text-xl">Something wrong, or missing?</dt>
              <dd className="mt-1.5 max-w-[46rem] text-fg-muted">
                Every problem has a link for questions and mistakes. The Bench is open source, and new problems are welcome{" "}
                <a href={REPO.url} className="link" target="_blank" rel="noopener noreferrer">
                  on GitHub
                </a>
                .
              </dd>
            </div>
          </dl>
        </div>
      </section>
    </>
  );
}
