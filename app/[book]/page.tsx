import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { CoverArt } from "@/components/CoverArt";
import { Footer } from "@/components/Footer";
import { ArrowRight } from "@/components/icons";
import { getBook, getChapter, getChapters, openingLine } from "@/lib/content";
import { count } from "@/lib/format";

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
  const figures = chapters.reduce((sum, c) => sum + c.figures, 0);
  const summary = Object.fromEntries(chapters.map((c) => [c.slug, openingLine(getChapter(book.slug, c.slug)?.source ?? "", 130)]));

  return (
    <>
      <ViewTransition name={`cloth-${book.slug}`} share={{ "open-book": "cloth", default: "cloth-back" }} default="none">
        <section className="cloth relative grid overflow-hidden text-on-book lg:h-[min(42rem,calc(100svh-var(--header-h)-3rem))] lg:min-h-[30rem] lg:grid-cols-[minmax(0,1fr)_auto]">
          {/* The hinge: where the cover meets the spine. */}
          <span className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-black/25 to-transparent" aria-hidden />
          <div className="flex flex-col justify-between gap-10 px-[var(--gutter)] py-8 sm:py-10">
            <h1 className="spine text-[clamp(3.75rem,1rem+9.5vw,10.5rem)] leading-[0.92]">
              {book.lines.map((line) => (
                <span key={line} className="block">
                  {line}{" "}
                </span>
              ))}
            </h1>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,34rem)_auto] lg:items-end lg:gap-10">
              <p className="font-read text-lg leading-relaxed sm:text-xl sm:leading-relaxed">{book.description}</p>
              <div>
                <p className="mb-4 text-[0.9375rem] font-medium tabular-nums opacity-85">
                  {count(chapters.length, "chapter")}, {figures} figures
                </p>
                <Link
                  href={`/${book.slug}/${chapters[0].slug}/`}
                  transitionTypes={["turn-forward"]}
                  className="btn-ink whitespace-nowrap [--ink:var(--on-book)] [--on-ink:var(--book)] [--flood:var(--book-deep)] [--on-flood:var(--book-light)]"
                >
                  Read chapter 1 <ArrowRight />
                </Link>
              </div>
            </div>
          </div>
          <CoverArt motif={book.motif} className="block aspect-square h-full w-full max-lg:max-h-[60vw] lg:w-auto" />
        </section>
      </ViewTransition>

      <section className="mx-auto grid max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] px-[var(--gutter)] py-14 sm:py-20" aria-labelledby="contents">
        <div className="col-span-12 lg:sticky lg:top-[calc(var(--header-h)+2.5rem)] lg:col-span-4 lg:self-start">
          <h2 id="contents" className="display text-[length:var(--t-l)]">
            Contents
          </h2>
          <p className="lead mt-4 max-w-[24rem]">
            {count(chapters.length, "chapter")} and {figures} figures. Each chapter is one long sitting, with tested code to run.
          </p>
        </div>
        <ol className="col-span-12 mt-8 border-t border-line lg:col-span-8 lg:mt-0">
          {chapters.map((ch) => (
            <li key={ch.slug} className="border-b border-line">
              <Link
                href={`/${book.slug}/${ch.slug}/`}
                transitionTypes={["turn-forward"]}
                className="row-link grid grid-cols-[2.25rem_minmax(0,1fr)] items-baseline gap-x-2 px-2 py-4 tabular-nums sm:grid-cols-[3rem_minmax(0,1fr)] sm:px-3 sm:py-5"
              >
                <span className="num-flip text-lg text-fg-subtle">
                  <span>{ch.number}</span>
                  <span aria-hidden>→</span>
                </span>
                <span className="min-w-0">
                  <span className="head block text-lg sm:text-[1.375rem]">{ch.title}</span>
                  {summary[ch.slug] && <span className="mt-1 block max-w-[44rem] text-fg-muted">{summary[ch.slug]}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
      <Footer />
    </>
  );
}
