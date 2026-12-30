import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { books } from "@/lib/content";
import { bookStyle, type BookStyle } from "@/lib/format";

export const metadata: Metadata = {
  title: "Not on the shelf",
  description: "There is no page at this address. Every book and room is still on the shelf.",
  robots: { index: false },
};

/** Heights of the spines on the shelf, as a share of the tallest. */
const TALL = ["100%", "93%", "97%", "91%", "100%", "95%"];

/** A gap on the shelf where the page should be, and the book beside it leaning into it. */
export default function NotFound() {
  return (
    <main id="main" data-open-page className="flex min-h-[calc(100dvh-var(--header-h))] flex-col justify-between overflow-x-clip pt-12 sm:pt-20">
      <div className="mx-auto grid w-full max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] gap-y-6 px-[var(--gutter)]">
        <h1 className="display col-span-12 text-[length:var(--t-xl)] lg:col-span-7">This page is not on the shelf</h1>
        <div className="col-span-12 lg:col-span-4 lg:col-start-9 lg:self-end">
          <p className="lead">The address may be mistyped, or the page may have moved. Every chapter is in the contents on the home page, and search finds the rest.</p>
          <Link href="/" className="btn-ink mt-7">
            Back to the shelf <ArrowRight />
          </Link>
        </div>
      </div>
      <div className="mt-16" aria-hidden>
        <div className="flex h-60 items-end gap-[3px] px-[var(--gutter)] sm:h-80">
          {books.map((b, i) => (
            <span
              key={b.slug}
              className={`cloth-spine block w-11 origin-bottom-left sm:w-16 ${i === 3 ? "ml-20 rotate-[-12deg] sm:ml-32" : ""}`}
              style={{ ...bookStyle(b.accent), height: TALL[i] } as BookStyle}
            />
          ))}
        </div>
        <div className="board" />
      </div>
    </main>
  );
}
