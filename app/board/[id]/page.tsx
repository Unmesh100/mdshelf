import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Board } from "@/components/board/Board";
import { getPuzzle, puzzles } from "@/lib/board/puzzles";
import { openingLine } from "@/lib/content";
import { readingFor } from "@/lib/reading";

type Props = { params: Promise<{ id: string }> };

const BLANK = "blank";

export const dynamicParams = false;

export function generateStaticParams() {
  return [...puzzles.map((p) => ({ id: p.id })), { id: BLANK }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const puzzle = getPuzzle((await params).id);
  return puzzle ? { title: `${puzzle.title} (puzzle)`, description: openingLine(puzzle.description) } : { title: "Blank board" };
}

export default async function BoardPage({ params }: Props) {
  const { id } = await params;
  const puzzle = getPuzzle(id);
  if (!puzzle && id !== BLANK) notFound();
  return (
    <main id="main">
      <Board id={id} puzzle={puzzle} reading={puzzle ? readingFor(`board/${id}`) : []} />
    </main>
  );
}
