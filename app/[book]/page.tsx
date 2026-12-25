import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverArt } from "@/components/CoverArt";
import { Footer } from "@/components/Footer";
import { getBook, getChapters } from "@/lib/content";
import { count, duration } from "@/lib/format";

type Props = { params: Promise<{ book: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = getBook((await params).book);
  return book ? { title: book.title, description: book.description } : {};
}

/** The book's own page: its cover opened flat across the screen, then its contents. */
export default async function BookPage({ params }: Props) {
  const book = getBook((await params).book);
  if (!book) notFound();
  const chapters = getChapters(book.slug);
  const minutes = chapters.reduce((sum, c) => sum + c.readingMinutes, 0);
  const figures = chapters.reduce((sum, c) => sum + c.figures, 0);

  return (
    <>
      <section className="grid overflow-hidden bg-book text-on-book md:h-[min(38rem,calc(100svh-var(--header-h)-4rem))] md:min-h-[30rem] md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col justify-between gap-10 px-5 py-8 sm:px-8 sm:py-10">
          <h1 className="display text-[clamp(3rem,8.4vw,7.5rem)] leading-[0.92]">
            {book.lines.map((line) => (
              <span key={line} className="block">
                {line}{" "}
              </span>
            ))}
          </h1>
          <div>
            <p className="max-w-[36rem] text-lg leading-relaxed sm:text-xl sm:leading-relaxed">{book.description}</p>
            <Link href={`/${book.slug}/${chapters[0].slug}/`} className="mt-6 inline-flex min-h-12 items-center rounded-[7px] bg-on-book px-5 font-semibold text-[color:var(--book)] transition-transform duration-150 active:scale-[0.97]">
              Read chapter 1
            </Link>
          </div>
        </div>
        <CoverArt motif={book.motif} className="block aspect-square h-full w-full max-md:max-h-[60vw] max-md:[object-fit:cover] md:w-auto" />
      </section>

      <section className="mx-auto max-w-[96rem] px-5 py-14 sm:px-8 sm:py-20 lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-x-14" aria-labelledby="contents">
        <div className="lg:sticky lg:top-[calc(var(--header-h)+2.5rem)] lg:self-start">
          <h2 id="contents" className="display text-[clamp(2rem,4.2vw,3.5rem)]">
            Contents
          </h2>
          <p className="mt-4 max-w-[24rem] text-lg leading-relaxed text-fg-muted">
            {count(chapters.length, "chapter")} and {figures} figures, about {duration(minutes)} of reading.
          </p>
        </div>
        <ol className="mt-8 border-t border-line lg:mt-0">
          {chapters.map((ch) => (
            <li key={ch.slug} className="border-b border-line">
              <Link href={`/${book.slug}/${ch.slug}/`} className="row-link grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-3 px-2 py-4 tabular-nums sm:grid-cols-[2.75rem_minmax(0,1fr)_5rem] sm:px-3">
                <span className="text-lg text-fg-subtle">{ch.number}</span>
                <span className="head text-lg sm:text-xl">{ch.title}</span>
                <span className="text-right text-fg-muted">{ch.readingMinutes} min</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <Footer />
    </>
  );
}
