import fs from "node:fs";
import path from "node:path";
import booksJson from "./books.json";

export type Book = {
  slug: string;
  folder: string;
  title: string;
  short: string;
  description: string;
  /** The colour of its cloth; lib/cloth.ts holds the tones that go with it. */
  accent: string;
  /** The title as it is set on the spine, in two lines. */
  lines: string[];
  /** Cover art: patterns, scale, objects, learning, generative or pocket. */
  motif: string;
};

export type ChapterMeta = {
  book: string;
  slug: string;
  number: number;
  title: string;
  file: string;
  readingMinutes: number;
  figures: number;
};

export const books: Book[] = booksJson;

/** Each book is a folder of markdown chapters inside `content/`. */
const CONTENT_ROOT = path.resolve(process.cwd(), "content");

export function getBook(slug: string): Book | undefined {
  return books.find((b) => b.slug === slug);
}

function chapterSlug(file: string): string {
  return file
    .replace(/\.md$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function titleFromMarkdown(source: string, fallback: string): string {
  const h1 = source.match(/^#\s+(.+)$/m)?.[1]?.trim();
  if (!h1) return fallback;
  // "01. Two Pointers" -> "Two Pointers"
  return h1.replace(/^\d+\.\s*/, "");
}

/** Words a reader reads: no figure markup, HTML tags or table bars. */
function readableWords(prose: string): number {
  return prose
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/<[^>\n]+>/g, " ")
    .split(/[\s|]+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

const chapterCache = new Map<string, ChapterMeta[]>();

export function getChapters(bookSlug: string): ChapterMeta[] {
  const cached = chapterCache.get(bookSlug);
  if (cached) return cached;

  const book = getBook(bookSlug);
  if (!book) return [];
  const dir = path.join(CONTENT_ROOT, book.folder);
  const chapters = fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".md"))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((file, i): ChapterMeta => {
      const source = fs.readFileSync(path.join(dir, file), "utf8");
      const number = Number.parseInt(file, 10) || i + 1;
      const fallback = file.replace(/^\d+_/, "").replace(/\.md$/, "").replace(/_/g, " ");
      const prose = source.replace(/```[\s\S]*?```/g, "");
      const words = readableWords(prose);
      return {
        book: bookSlug,
        slug: chapterSlug(file),
        number,
        title: titleFromMarkdown(source, fallback),
        file,
        readingMinutes: Math.max(1, Math.round(words / 230)),
        figures: (prose.match(/!\[[^\]]*\]\(/g) ?? []).length,
      };
    });

  chapterCache.set(bookSlug, chapters);
  return chapters;
}

export function getChapter(bookSlug: string, slug: string) {
  const chapters = getChapters(bookSlug);
  const index = chapters.findIndex((c) => c.slug === slug);
  if (index === -1) return undefined;
  const meta = chapters[index];
  const book = getBook(bookSlug)!;
  const source = fs.readFileSync(path.join(CONTENT_ROOT, book.folder, meta.file), "utf8");
  return {
    meta,
    source,
    prev: index > 0 ? chapters[index - 1] : undefined,
    next: index < chapters.length - 1 ? chapters[index + 1] : undefined,
  };
}

/** The chapter's opening paragraph as plain text, cut at a sentence so it fits a search result (about 155 characters). */
export function openingLine(source: string, limit = 158): string {
  const para = source
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !/^(#|!|\||`|>|<|[-*+] |\d+\. |\$\$|:::)/.test(p));
  if (!para) return "";
  const text = para
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = text.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) ?? [text];
  let out = "";
  for (const sentence of sentences) {
    if ((out + sentence).trim().length > limit) break;
    out += sentence;
  }
  out = out.trim();
  if (out.length >= 50) return out;
  const cut = text.slice(0, limit - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

export function getImageDir(bookSlug: string): string {
  return path.join(CONTENT_ROOT, getBook(bookSlug)!.folder);
}

export type NavBook = Pick<Book, "slug" | "title" | "lines" | "accent"> & {
  minutes: number;
  chapters: Pick<ChapterMeta, "slug" | "number" | "title">[];
};

/** Lightweight navigation tree passed to client components. */
export function getNavigation(): NavBook[] {
  return books.map((b) => {
    const chapters = getChapters(b.slug);
    return {
      slug: b.slug,
      title: b.title,
      lines: b.lines,
      accent: b.accent,
      minutes: chapters.reduce((n, c) => n + c.readingMinutes, 0),
      chapters: chapters.map(({ slug, number, title }) => ({ slug, number, title })),
    };
  });
}
