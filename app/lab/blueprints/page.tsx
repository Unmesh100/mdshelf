import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "@/components/icons";
import { Glyph } from "@/components/lab/Glyph";
import { PageHead } from "@/components/lab/PageHead";
import { bookStyle } from "@/lib/format";
import { blueprints } from "@/lib/lab/catalog";
import { TONE_ACCENT } from "@/lib/lab/tones";

export const metadata: Metadata = {
  title: "Blueprints — The Lab",
  description: "Real products drawn at six sizes. Drag the scale and watch the architecture grow.",
};

export default function BlueprintsPage() {
  return (
    <>
      <PageHead label="(Blueprints)" title={<>One product, <em>six sizes.</em></>} right={<span>{blueprints.length} systems</span>}>
        What does this look like for a hundred people? For ten million? Drag the scale and see what to add, what to leave out, and how to tell it is time.
      </PageHead>
      <section className="border-t border-line">
        <ul className="mx-auto grid max-w-[100rem] gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
          {blueprints.map((b) => (
            <li key={b.id} style={bookStyle(TONE_ACCENT[b.tone])} className="bg-bg">
              <Link href={`/lab/blueprints/${b.id}/`} className="group relative flex h-full flex-col overflow-hidden px-5 pb-8 pt-9 sm:px-8 sm:pb-10 sm:pt-11">
                <span className="flex items-start justify-between">
                  <Glyph name={b.icon} size={34} className="text-book" />
                  <ArrowUpRight width={20} height={20} className="text-fg-subtle transition-all duration-500 group-hover:rotate-45 group-hover:text-book" />
                </span>
                <span className="mt-10 font-serif text-[2.1rem] leading-none tracking-[-0.015em]">
                  <span className="link-sweep">{b.title}</span>
                </span>
                <span className="mt-3 leading-relaxed text-fg-muted">{b.blurb}</span>
                <span className="mt-6 flex flex-wrap gap-1.5">
                  {b.traits.map((t) => (
                    <span key={t} className="rounded-full border border-line-strong px-2.5 py-1 text-[0.76rem] text-fg-muted">
                      {t}
                    </span>
                  ))}
                </span>
                <span className="mt-auto pt-10">
                  <span className="relative block h-px bg-line-strong">
                    <span className="absolute inset-0 origin-left scale-x-[0.04] bg-book transition-transform duration-1000 [transition-timing-function:var(--ease)] group-hover:scale-x-100" />
                  </span>
                  <span className="label mt-3 flex justify-between text-fg-subtle">
                    {b.stages.map((s) => (
                      <span key={s.mark}>{s.mark}</span>
                    ))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
