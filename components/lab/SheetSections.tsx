import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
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
      <p className={cn("border-l-2 pl-3 text-[0.88rem]", warn ? "border-accent" : "border-book")}>
        <span className={cn("label mr-2", warn ? "text-accent" : "text-book")}>{warn ? "Careful" : "Tip"}</span>
        {rich(warn ? block.warn : block.tip)}
      </p>
    );
  }
  if ("steps" in block) {
    return (
      <ol className="space-y-1.5">
        {block.steps.map((s, i) => (
          <li key={s} className="flex gap-3">
            <span className="label mt-[0.32em] w-4 shrink-0 text-book">{i + 1}</span>
            <span>{rich(s)}</span>
          </li>
        ))}
      </ol>
    );
  }
  if ("list" in block) {
    return (
      <ul className="space-y-1.5">
        {block.list.map((item) => {
          const text = typeof item === "string" ? item : item.text;
          return (
            <li key={text} className="flex gap-3">
              <span className="mt-[0.72em] h-px w-2.5 shrink-0 bg-book" aria-hidden />
              <span>
                <See step={typeof item === "string" ? undefined : item.see}>{rich(text)}</See>
              </span>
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
          <dt className="font-medium text-fg">{rich(k)}</dt>
          <dd>{rich(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

const Head = ({ section, index }: { section: SheetSection; index: number }) => (
  <div className="lab-print-head mb-8 grid gap-3 lg:grid-cols-12">
    <p className="label text-fg-subtle lg:col-span-3 lg:pt-3">({String(index + 1).padStart(2, "0")})</p>
    <div className="lg:col-span-9">
      <h2 id={sectionId(section.title)} className="display text-[clamp(2rem,4vw,3.2rem)]">
        {section.title}
      </h2>
      {section.note && <p className="mt-3 max-w-xl text-fg-muted">{rich(section.note)}</p>}
    </div>
  </div>
);

export function SheetSections({ sections }: { sections: SheetSection[] }) {
  return sections.map((section, index) => (
    <section key={section.title} className="border-t border-line py-14 sm:py-16 print:py-6">
      <Head section={section} index={index} />
      {section.kind === "path" && (
        <ol className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {section.steps.map((s, i) => (
            <li key={s.title} className="bg-bg">
              <Link href={stepLink(s.see).href} className="group block h-full p-5 transition-colors duration-500 hover:bg-surface">
                <span className="label text-book">{i + 1}</span>
                <span className="mt-3 block font-serif text-[1.35rem] leading-tight">
                  <span className="link-sweep">{s.title}</span>
                </span>
                <span className="mt-2 block text-[0.9rem] leading-relaxed text-fg-muted">{rich(s.text)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {section.kind === "numbers" && (
        <dl className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-3 xl:grid-cols-4">
          {section.items.map((item) => (
            <div key={item.n + item.text} className="flex flex-col-reverse justify-end bg-bg p-5">
              <dt className="mt-2 text-[0.88rem] leading-snug text-fg-muted">{rich(item.text)}</dt>
              <dd className="font-serif text-[2.1rem] leading-none tracking-[-0.02em] text-book">{item.n}</dd>
            </div>
          ))}
        </dl>
      )}
      {section.kind === "table" && <Table table={section.table} />}
      {section.kind === "cards" && (
        <div className="lab-print-cards grid gap-px border border-line bg-line md:grid-cols-2 xl:grid-cols-3">
          {section.cards.map((card, i, all) => (
            <article key={card.title} className={cn("flex flex-col bg-bg p-6", SPAN.md[spans(all.map((c) => !!c.wide), 2)[i]], SPAN.xl[spans(all.map((c) => !!c.wide), 3)[i]])}>
              <h3 className="font-serif text-[1.4rem] leading-tight tracking-[-0.01em]">{card.title}</h3>
              <div className="lab-prose mt-3.5 !text-[0.92rem]">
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
                      <Link key={ref} href={link.href} className="group label flex items-center gap-1.5 text-fg-subtle transition-colors hover:text-fg">
                        {link.lesson}
                        <ArrowUpRight width={12} height={12} className="transition-transform duration-500 group-hover:rotate-45" />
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
