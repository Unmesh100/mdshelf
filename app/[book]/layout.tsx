import { notFound } from "next/navigation";
import "katex/dist/katex.min.css";
import { BookRail } from "@/components/BookRail";
import { MobileNav } from "@/components/MobileNav";
import { books, getBook, getNavigation } from "@/lib/content";
import { bookStyle } from "@/lib/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return books.map((b) => ({ book: b.slug }));
}

export default async function BookLayout({ children, params }: { children: React.ReactNode; params: Promise<{ book: string }> }) {
  const book = getBook((await params).book);
  if (!book) notFound();
  const nav = getNavigation().find((b) => b.slug === book.slug)!;

  return (
    <div style={bookStyle(book.accent)}>
      <MobileNav book={nav} />
      <div className="flex">
        <BookRail book={nav} />
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
