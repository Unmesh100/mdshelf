import Link from "next/link";
import { books } from "@/lib/content";
import { bookStyle } from "@/lib/format";

/** A gap on the shelf where the page should be. */
export default function NotFound() {
  return (
    <main id="main" className="flex min-h-[calc(100dvh-var(--header-h))] flex-col justify-between overflow-x-clip pt-12 sm:pt-20">
      <div className="px-5 sm:px-8">
        <h1 className="display max-w-[14ch] text-[clamp(2.75rem,6vw,5.25rem)] leading-[0.97]">This page is not on the shelf</h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-fg-muted">
          The address may be mistyped, or the page may have moved. Every chapter is listed on the home page, and search finds the rest.
        </p>
        <Link href="/" className="btn-ink mt-7">
          Go to the home page
        </Link>
      </div>
      <div className="mt-16" aria-hidden>
        <div className="flex h-56 items-end gap-1 px-5 sm:h-72 sm:px-8">
          {books.map((b, i) => (
            <span key={b.slug} className={`w-10 bg-book sm:w-16 ${i === 3 ? "ml-16 sm:ml-28" : ""} ${["h-full", "h-[92%]", "h-[97%]", "h-[90%]", "h-full", "h-[94%]"][i % 6]}`} style={bookStyle(b.accent)} />
          ))}
        </div>
        <div className="h-2.5 bg-[var(--board)]" />
      </div>
    </main>
  );
}
