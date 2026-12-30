import { books } from "@/lib/content";
import { bookStyle } from "@/lib/format";

const HEIGHTS = ["78%", "94%", "70%", "100%", "84%", "64%"];

/** Six cloth spines standing on a board, the shelf from the home page in miniature. Decorative. */
export function ClothSpines({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      <div className="cloth-spines">
        {books.map((book, i) => (
          <span key={book.slug} className="cloth-spine" style={{ ...bookStyle(book.accent), height: HEIGHTS[i % HEIGHTS.length] }}>
            <span className="cloth-spine-title">{book.title}</span>
          </span>
        ))}
      </div>
      <div className="cloth-board" />
    </div>
  );
}
