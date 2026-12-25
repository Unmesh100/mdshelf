import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleEnhancer } from "@/components/ArticleEnhancer";
import { ReadingProgress } from "@/components/ReadingProgress";
import { MobileToc, Toc } from "@/components/Toc";
import { books, getBook, getChapter, getChapters, getImageDir } from "@/lib/content";
import { count } from "@/lib/format";
import { labForChapter } from "@/lib/lab/catalog";
import { renderMarkdown } from "@/lib/markdown";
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
    description: `Chapter ${data.meta.number} of ${bookMeta.title}: ${data.meta.title}.`,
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
            <h1 className="display text-[clamp(2.5rem,5.6vw,4.5rem)] leading-[0.98]">{meta.title}</h1>
            <p className="mt-5 max-w-[40rem] text-lg leading-relaxed text-fg-muted">
              Chapter {meta.number} of {total} in{" "}
              <Link href={`/${book.slug}/`} className="link text-fg">
                {book.title}
              </Link>
              . {count(meta.readingMinutes, "minute")}, {count(sections, "section")}, {count(meta.figures, "figure")}.
            </p>
            {(lab.length > 0 || practice.length > 0 || bench.length > 0) && (
              <div className="mt-7 grid gap-x-10 gap-y-6 rounded-lg bg-surface p-5 sm:grid-cols-2 sm:p-6 print:hidden">
                {lab.length > 0 && <Related title="Watch it in the Lab" items={lab} />}
                {practice.length > 0 && <Related title="Practise it in the Workshop" items={practice} />}
                {bench.length > 0 && <Related title="Build it on the Bench" items={bench} />}
              </div>
            )}
          </header>

          <MobileToc toc={toc} />

          <div id="article" className="prose" dangerouslySetInnerHTML={{ __html: html }} />
          <ArticleEnhancer containerId="article" />

          <div className="mx-auto max-w-[40rem]">
            <ChapterEnd book={book.slug} chapter={meta.slug} />
            <nav className="mt-12 grid gap-3" aria-label="Chapter navigation">
              {next ? (
                <Link href={`/${book.slug}/${next.slug}/`} className="block rounded-lg bg-book px-6 py-6 text-on-book transition-transform duration-150 active:scale-[0.99]">
                  <span className="block font-medium">Next, chapter {next.number}</span>
                  <span className="display mt-1 block text-[1.75rem] sm:text-[2.25rem]">{next.title}</span>
                </Link>
              ) : (
                <Link href="/" className="block rounded-lg bg-book px-6 py-6 text-on-book transition-transform duration-150 active:scale-[0.99]">
                  <span className="block font-medium">That was the last chapter of {book.title}</span>
                  <span className="display mt-1 block text-[1.75rem] sm:text-[2.25rem]">Choose another book</span>
                </Link>
              )}
              {prev && (
                <Link href={`/${book.slug}/${prev.slug}/`} className="row-link flex min-h-12 items-baseline gap-2 rounded-lg px-6 py-3">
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
      <h2 className="font-semibold">{title}</h2>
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
