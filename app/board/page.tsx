import type { Metadata } from "next";
import Link from "next/link";
import { TodaysPuzzle } from "@/components/board/TodaysPuzzle";
import { puzzles } from "@/lib/board/puzzles";

export const metadata: Metadata = {
  title: "The Board",
  description: "System design puzzles you solve by drawing: drag components onto a board, connect them, and compare with a worked answer.",
};

export default function BoardIndex() {
  return (
    <main id="main">
      <section className="mx-auto grid max-w-[96rem] items-center gap-x-16 gap-y-10 px-5 pb-14 pt-10 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-2">
        <div>
          <h1 className="display text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">Draw the system yourself</h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-fg-muted">
            Read a brief, drag components onto the board and connect them. When you are happy with your design, compare it with a worked answer.
          </p>
        </div>
        <TodaysPuzzle puzzles={puzzles.map(({ id, title, difficulty, description }) => ({ id, title, difficulty, description }))} />
      </section>

      <section className="border-t border-line" aria-labelledby="puzzles">
        <div className="mx-auto max-w-[96rem] px-5 py-14 sm:px-8 sm:py-20">
          <h2 id="puzzles" className="display text-[clamp(2rem,4.2vw,3.5rem)]">
            {puzzles.length} puzzles and a blank board
          </h2>
          <ul className="mt-8 divide-y divide-line border-y border-line sm:mt-10">
            {puzzles.map((p) => (
              <Row key={p.id} href={`/board/${p.id}/`} title={p.title} text={p.functional[0]} level={p.difficulty} />
            ))}
            <Row href="/board/blank/" title="Blank board" text="Sketch a system of your own" />
          </ul>
        </div>
      </section>
    </main>
  );
}

function Row({ href, title, text, level }: { href: string; title: string; text: string; level?: string }) {
  return (
    <li>
      <Link href={href} className="row-link grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 px-2 py-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_5rem]">
        <span className="head text-xl">{title}</span>
        <span className="text-lg text-fg-muted max-sm:col-span-2 max-sm:row-start-2">{text}</span>
        <span className="text-right text-fg-subtle">{level}</span>
      </Link>
    </li>
  );
}
