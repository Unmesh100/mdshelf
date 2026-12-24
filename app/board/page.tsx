import type { Metadata } from "next";
import Link from "next/link";
import { DifficultyBadge } from "@/components/board/Brief";
import { TodaysPuzzle } from "@/components/board/TodaysPuzzle";
import { ArrowUpRight } from "@/components/icons";
import { puzzles } from "@/lib/board/puzzles";
import { pad } from "@/lib/format";

export const metadata: Metadata = {
  title: "The Board",
  description: "System design puzzles you solve by drawing: drag components onto a board, connect them, and compare with a worked answer.",
};

export default function BoardIndex() {
  return (
    <main id="main" className="mx-auto max-w-[100rem] px-5 pb-28 pt-10 sm:px-8 sm:pt-16">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-5">
          <p className="label fade-up text-fg-subtle">(The Board)</p>
          <h1 className="display fade-up mt-6 text-[clamp(3.2rem,7vw,6.4rem)]" style={{ ["--d" as string]: 1 }}>
            Draw it <em>yourself.</em>
          </h1>
          <p className="fade-up mt-7 max-w-md text-lg leading-relaxed text-fg-muted text-pretty" style={{ ["--d" as string]: 2 }}>
            Read a brief, drag components onto the board and connect them. When you are happy with your design, compare it with a worked answer.
          </p>
        </div>
        <div className="fade-up lg:col-span-7" style={{ ["--d" as string]: 3 }}>
          <TodaysPuzzle puzzles={puzzles.map(({ id, title, difficulty, description }) => ({ id, title, difficulty, description }))} />
        </div>
      </div>

      <h2 className="label mt-24 text-fg-subtle">All puzzles</h2>
      <ol className="mt-4 border-t border-line-strong">
        {puzzles.map((p, i) => (
          <Row key={p.id} href={`/board/${p.id}/`} mark={pad(i + 1)} title={p.title} text={p.functional[0]}>
            <DifficultyBadge level={p.difficulty} />
          </Row>
        ))}
        <Row href="/board/blank/" mark="+" title="Blank board" text="Sketch a system of your own" />
      </ol>
    </main>
  );
}

function Row({ href, mark, title, text, children }: { href: string; mark: string; title: string; text: string; children?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="group grid grid-cols-[2rem_1fr_auto] items-center gap-x-4 gap-y-1 border-b border-line py-5 sm:grid-cols-[3rem_1fr_1fr_8rem_1.5rem]">
        <span className="label text-fg-subtle transition-colors group-hover:text-accent">{mark}</span>
        <span className="font-serif text-[1.7rem] leading-tight">
          <span className="link-sweep">{title}</span>
        </span>
        <span className="text-[0.92rem] text-fg-muted max-sm:col-start-2 max-sm:row-start-2">{text}</span>
        <span className="max-sm:col-start-3 max-sm:row-start-1">{children}</span>
        <ArrowUpRight width={18} height={18} className="text-fg-subtle transition-transform duration-500 group-hover:rotate-45 max-sm:hidden" />
      </Link>
    </li>
  );
}
