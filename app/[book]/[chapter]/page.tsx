import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleEnhancer } from "@/components/ArticleEnhancer";
import { AskDesk } from "@/components/desk/AskDesk";
import { ArrowRight } from "@/components/icons";
import { FurtherReading } from "@/components/reading/FurtherReading";
import { ReadingProgress } from "@/components/ReadingProgress";
import { MobileToc, Toc } from "@/components/Toc";
import { books, getBook, getChapter, getChapters, getImageDir, openingLine } from "@/lib/content";
import { count } from "@/lib/format";
import { labForChapter } from "@/lib/lab/catalog";
import { renderMarkdown } from "@/lib/markdown";
import { readingFor } from "@/lib/reading";
import { ChapterEnd } from "@/components/workshop/ChapterEnd";
import { benchFor } from "@/lib/bench/for-chapter";
import { practiceFor } from "@/lib/workshop/for-chapter";

type Props = { params: Promise<{ book: string; chapter: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return books.flatMap((b) => getChapters(b.slug).map((c) => ({ book: b.slug, chapter: c.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { book, chapter } = await params;
  const data = getChapter(book, chapter);
  const bookMeta = getBook(book);
  if (!data || !bookMeta) return {};
  return {
    title: data.meta.title,
    description: openingLine(data.source) || `Chapter ${data.meta.number} of ${bookMeta.title}: ${data.meta.title}.`,
  };
}

export default async function ChapterPage({ params }: Props) {
  const { book: bookSlug, chapter } = await params;
  const book = getBook(bookSlug);
  const data = getChapter(bookSlug, chapter);
  if (!book || !data) notFound();

  const { meta, source, prev, next } = data;
  const total = getChapters(book.slug).length;
  const { html, toc } = await renderMarkdown(source, { book: book.slug, imageDir: getImageDir(book.slug) });
  const sections = toc.filter((t) => t.depth === 2).length;
  const lab = labForChapter(book.slug, meta.slug);
  const practice = practiceFor(book.slug, meta.slug);
  const bench = benchFor(book.slug, meta.slug);

  return (
    <>
      <ReadingProgress />
      <div className="flex">
        <article className="min-w-0 flex-1 px-5 pb-[calc(5rem+var(--badge))] pt-9 sm:px-10 sm:pt-14 lg:px-12">
          <header className="mx-auto mb-10 max-w-[52rem] sm:mb-14">
            {/* The chapter opener: its number in the book's cloth, as a printed book sets it. */}
            <p className="spine text-book text-[clamp(4.5rem,3rem+5vw,8rem)] leading-[0.8] tabular-nums" aria-hidden>
              {meta.number}
            </p>
            <h1 className="display mt-5 text-[clamp(2.5rem,1.2rem+3.6vw,4.75rem)] leading-[0.96]">
              <span className="sr-only">Chapter {meta.number}: </span>
              {meta.title}
            </h1>
            <p className="lead mt-6 max-w-[40rem]">
              Chapter {meta.number} of {total} in{" "}
              <Link href={`/${book.slug}/`} className="link text-fg">
                {book.title}
              </Link>
              . {count(sections, "section")}, {count(meta.figures, "figure")}.
            </p>
            {(lab.length > 0 || practice.length > 0 || bench.length > 0) && (
              <div className="mt-9 grid gap-x-10 gap-y-6 border-y border-line py-6 sm:grid-cols-2 print:hidden">
                {lab.length > 0 && <Related title="Watch it in the Lab" items={lab} />}
                {practice.length > 0 && <Related title="Practise it in the Workshop" items={practice} />}
                {bench.length > 0 && <Related title="Build it on the Bench" items={bench} />}
              </div>
            )}
          </header>

          <MobileToc toc={toc} />

          <div id="article" className="prose prose-opening" dangerouslySetInnerHTML={{ __html: html }} />
          <ArticleEnhancer containerId="article" />

          <div className="mx-auto max-w-[40rem]">
            <ChapterEnd book={book.slug} chapter={meta.slug} />
            <AskDesk page={`${book.slug}/${meta.slug}`} about="this chapter" className="mt-12" />
            <FurtherReading items={readingFor(`${book.slug}/${meta.slug}`)} className="mt-12" />
            <nav className="mt-12 grid gap-3" aria-label="Chapter navigation">
              {next ? (
                <Link href={`/${book.slug}/${next.slug}/`} transitionTypes={["turn-forward"]} className="turn cloth group block px-6 py-7 text-on-book">
                  <span className="flex items-center justify-between gap-4 font-medium">
                    Turn to chapter {next.number}
                    <ArrowRight className="turn-arrow" />
                  </span>
                  <span className="display mt-2 block text-[1.875rem] sm:text-[2.5rem]">{next.title}</span>
                </Link>
              ) : (
                <Link href="/" className="turn cloth group block px-6 py-7 text-on-book">
                  <span className="flex items-center justify-between gap-4 font-medium">
                    That was the last chapter of {book.title}
                    <ArrowRight className="turn-arrow" />
                  </span>
                  <span className="display mt-2 block text-[1.875rem] sm:text-[2.5rem]">Choose another book</span>
                </Link>
              )}
              {prev && (
                <Link href={`/${book.slug}/${prev.slug}/`} transitionTypes={["turn-back"]} className="row-link flex min-h-12 items-baseline gap-2 px-6 py-3">
                  <span className="text-fg-muted">Previous:</span>
                  <span className="font-medium">{prev.title}</span>
                </Link>
              )}
            </nav>
          </div>
        </article>

        <div className="sticky top-[var(--header-h)] hidden h-[calc(100dvh-var(--header-h))] w-[17rem] shrink-0 xl:block print:hidden">
          <div className="h-full pb-[calc(1.5rem+var(--badge))] pr-8 pt-14">{toc.length > 0 && <Toc toc={toc} />}</div>
        </div>
      </div>
    </>
  );
}

function Related({ title, items }: { title: string; items: { href: string; kind: string; title: string }[] }) {
  return (
    <div>
      <h2 className="text-[0.9375rem] font-semibold text-book">{title}</h2>
      <ul className="mt-1.5 space-y-0.5">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="group flex items-baseline gap-2 py-1 leading-snug">
              <span className="link">{item.title}</span>
              <span className="text-[0.9375rem] text-fg-subtle">{item.kind.toLowerCase()}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
