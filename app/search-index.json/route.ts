import { books, getChapter, getChapters } from "@/lib/content";
import { puzzles } from "@/lib/board/puzzles";
import { labEntries } from "@/lib/lab/search-entries";
import { extractHeadings } from "@/lib/markdown";
import type { SearchEntry } from "@/lib/search";

export const dynamic = "force-static";

/** Static JSON index of every chapter, section heading, Lab page and puzzle, fetched lazily by the search dialog. */
export function GET() {
  const entries: SearchEntry[] = [];
  for (const book of books) {
    for (const meta of getChapters(book.slug)) {
      const href = `/${book.slug}/${meta.slug}/`;
      const common = { book: book.slug, bookShort: book.short, accent: book.accent, chapter: meta.title, number: meta.number };
      entries.push({ kind: "chapter", title: meta.title, href, ...common });
      const { source } = getChapter(book.slug, meta.slug)!;
      for (const h of extractHeadings(source)) {
        entries.push({ kind: "section", title: h.text, href: `${href}#${h.id}`, ...common });
      }
    }
  }
  const board: SearchEntry[] = puzzles.map((p, i) => ({
    kind: "puzzle",
    title: p.title,
    href: `/board/${p.id}/`,
    book: "board",
    bookShort: "The Board",
    accent: "#dc4a1c",
    chapter: `The Board, ${p.difficulty.toLowerCase()}`,
    number: i + 1,
    words: [...p.functional, p.description].join(" "),
  }));
  return Response.json([...entries, ...labEntries(), ...board]);
}
