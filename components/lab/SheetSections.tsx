import Link from "next/link";
import { stepLink } from "@/lib/lab/catalog";
import { rich } from "@/lib/lab/text";
import type { SheetBlock, SheetSection, SheetTable, StepRef } from "@/lib/lab/types";
import { cn } from "@/lib/utils";

/** Static class names, so Tailwind can see them. */
const SPAN = { md: ["", "md:col-span-1", "md:col-span-2"], xl: ["", "xl:col-span-1", "xl:col-span-2", "xl:col-span-3"] } as const;

/**
 * Column spans for cards in a grid of `cols` columns. A wide card takes two; the last card
 * in a row that isn't full stretches over what's left, so no row ends in an empty cell.
 */
function spans(wide: boolean[], cols: number): number[] {
  const out = wide.map((w) => Math.min(w ? 2 : 1, cols));
  let used = 0;
  out.forEach((span, i) => {
    if (used + span > cols) {
      out[i - 1] += cols - used;
      used = 0;
    }
    used = (used + span) % cols;
  });
  if (used) out[out.length - 1] += cols - used;
  return out;
}

export const sectionId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Cell text that links to the step explaining it, when there is one. */
function See({ step, children, className }: { step?: StepRef; children: React.ReactNode; className?: string }) {
  if (!step) return <>{children}</>;
  const link = stepLink(step);
  return (
    <Link href={link.href} title={`${link.lesson}: ${link.step}`} className={cn("underline decoration-line-strong decoration-1 underline-offset-4 transition-colors hover:decoration-book", className)}>
      {children}
    </Link>
  );
}

function Table({ table }: { table: SheetTable }) {
  return (
    <div className="scroll-thin overflow-x-auto">
      <table className="lab-sheet-table">
        <thead>
          <tr>
            {table.head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => {
            const cells = Array.isArray(row) ? row : row.cells;
            const see = Array.isArray(row) ? undefined : row.see;
            return (
              <tr key={cells.join("|")}>
                {cells.map((cell, i) => (
                  <td key={i} className="text-fg-muted">
                    {i === 0 ? <See step={see}>{rich(cell)}</See> : rich(cell)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Block({ block }: { block: SheetBlock }) {
  if ("p" in block) return <p>{rich(block.p)}</p>;
  if ("table" in block) return <Table table={block.table} />;
  if ("tip" in block || "warn" in block) {
    const warn = "warn" in block;
    return (
      <p className="rounded-lg bg-surface px-3.5 py-2.5">
        <b className={cn("font-semibold", warn && "text-warn")}>{warn ? "Careful:" : "Tip:"}</b>{" "}
        {rich(warn ? block.warn : block.tip)}
      </p>
    );
  }
  if ("steps" in block) {
    return (
      <ol className="list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-fg-subtle">
        {block.steps.map((s) => (
          <li key={s} className="pl-1">
            {rich(s)}
          </li>
        ))}
      </ol>
    );
  }
  if ("list" in block) {
    return (
      <ul className="list-disc space-y-1.5 pl-5 marker:text-fg-subtle">
        {block.list.map((item) => {
          const text = typeof item === "string" ? item : item.text;
          return (
            <li key={text}>
              <See step={typeof item === "string" ? undefined : item.see}>{rich(text)}</See>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <dl className="border-t border-line">
      {block.pairs.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-line py-1.5">
          <dt className="font-semibold text-fg">{rich(k)}</dt>
          <dd>{rich(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

const Head = ({ section }: { section: SheetSection }) => (
  <div className="lab-print-head mb-8">
    <h2 id={sectionId(section.title)} className="display text-[clamp(1.75rem,3.2vw,2.5rem)]">
      {section.title}
    </h2>
    {section.note && <p className="mt-3 max-w-[42rem] text-fg-muted">{rich(section.note)}</p>}
  </div>
);

export function SheetSections({ sections }: { sections: SheetSection[] }) {
  return sections.map((section) => (
    <section key={section.title} className="border-t border-line py-14 sm:py-16 print:py-6">
      <Head section={section} />
      {section.kind === "path" && (
        <ol className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {section.steps.map((s, i) => (
            <li key={s.title}>
              <Link href={stepLink(s.see).href} className="group block h-full border-t-2 border-book pt-3">
                <span className="head text-lg">
                  <span className="tabular-nums text-book">{i + 1}.</span> <span className="link-of-group">{s.title}</span>
                </span>
                <span className="mt-1.5 block leading-relaxed text-fg-muted">{rich(s.text)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {section.kind === "numbers" && (
        <dl className="grid gap-x-14 md:grid-cols-2 xl:grid-cols-3">
          {section.items.map((item) => (
            <div key={item.n + item.text} className="flex items-baseline justify-between gap-6 border-t border-line py-3.5">
              <dt className="leading-snug text-fg-muted">{rich(item.text)}</dt>
              <dd className="head shrink-0 text-right text-xl tabular-nums">{item.n}</dd>
            </div>
          ))}
        </dl>
      )}
      {section.kind === "table" && <Table table={section.table} />}
      {section.kind === "cards" && (
        <div className="lab-print-cards grid gap-x-12 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
          {section.cards.map((card, i, all) => (
            <article key={card.title} className={cn("flex min-w-0 flex-col border-t-2 border-fg pt-3", SPAN.md[spans(all.map((c) => !!c.wide), 2)[i]], SPAN.xl[spans(all.map((c) => !!c.wide), 3)[i]])}>
              <h3 className="head text-xl">{card.title}</h3>
              <div className="lab-prose mt-3">
                {card.blocks.map((block, i) => (
                  <div key={i}>
                    <Block block={block} />
                  </div>
                ))}
              </div>
              {card.see && (
                <p className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-5 print:hidden">
                  {card.see.map((ref) => {
                    const link = stepLink(ref);
                    return (
                      <Link key={ref} href={link.href} className="link text-[0.9375rem] text-fg-muted hover:text-fg">
                        {link.lesson}
                      </Link>
                    );
                  })}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  ));
}
