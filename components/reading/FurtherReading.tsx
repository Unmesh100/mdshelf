import { ArrowUpRight } from "@/components/icons";
import type { Reading } from "@/lib/reading";
import { cn } from "@/lib/utils";

/** The links under "Further reading". The width of a chapter and of a side column suit it alike. */
export function ReadingList({ items, className }: { items: Reading[]; className?: string }) {
  return (
    <ul className={cn("border-t border-line", className)}>
      {items.map((item) => (
        <li key={item.url} className="border-b border-line">
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="row-link row-flush group block py-4">
            <span className="block pr-6 text-pretty">
              <span className="head link-of-group text-lg">{item.title}</span>
              {/* It takes no width, so it stays beside the last word instead of starting a line by itself. */}
              <span className="inline-block w-0">
                <ArrowUpRight width={15} height={15} className="ml-1.5 inline-block align-baseline text-fg-subtle" />
              </span>
            </span>
            <span className="sr-only"> (opens in a new tab)</span>
            {item.note && <span className="mt-1 block font-read leading-relaxed text-fg-muted">{item.note}</span>}
            <span className="mt-1 block text-[0.9375rem] text-fg-subtle">{item.source}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** A heading and its links, or nothing at all on a page that has none. */
export function FurtherReading({ items, title = "Further reading", id = "further-reading", className }: { items: Reading[]; title?: string; id?: string; className?: string }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="head text-xl">
        {title}
      </h2>
      <ReadingList items={items} className="mt-3" />
    </section>
  );
}
