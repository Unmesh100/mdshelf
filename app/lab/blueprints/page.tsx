import type { Metadata } from "next";
import Link from "next/link";
import { Glyph } from "@/components/lab/Glyph";
import { PageHead } from "@/components/lab/PageHead";
import { bookStyle } from "@/lib/format";
import { blueprints } from "@/lib/lab/catalog";
import { TONE_ACCENT } from "@/lib/lab/tones";

export const metadata: Metadata = {
  title: "Blueprints in the Lab",
  description: "Real products drawn at six sizes. Drag the scale and watch the architecture grow.",
};

export default function BlueprintsPage() {
  return (
    <>
      <PageHead title="Blueprints">
        What does this look like for a hundred people? For ten million? Drag the scale and see what to add, what to leave out, and how to tell it is time.
      </PageHead>
      <ul className="mx-auto grid max-w-[96rem] gap-1 px-5 pb-20 sm:grid-cols-2 sm:px-8 sm:pb-28 xl:grid-cols-3">
        {blueprints.map((b) => (
          <li key={b.id} style={bookStyle(TONE_ACCENT[b.tone])}>
            <Link href={`/lab/blueprints/${b.id}/`} className="group flex h-full min-h-[21rem] flex-col bg-book p-6 text-on-book focus-visible:relative sm:p-7">
              <Glyph name={b.icon} size={64} />
              <span className="display mt-auto pt-10 text-[clamp(1.75rem,2.6vw,2.25rem)]">
                <span className="link-of-group">{b.title}</span>
              </span>
              <span className="mt-2.5 leading-relaxed">{b.blurb}</span>
              <span className="mt-4 font-semibold">
                From {b.stages[0].mark} to {b.stages.at(-1)!.mark} {b.unit}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
