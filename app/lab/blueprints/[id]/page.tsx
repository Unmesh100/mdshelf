import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AskDesk } from "@/components/desk/AskDesk";
import { BlueprintExplorer } from "@/components/lab/BlueprintExplorer";
import { FurtherReading } from "@/components/reading/FurtherReading";
import { bookStyle } from "@/lib/format";
import { blueprints, chapterLink, stepLink } from "@/lib/lab/catalog";
import { describeScene } from "@/lib/lab/describe";
import { rich } from "@/lib/lab/text";
import { TONE_ACCENT } from "@/lib/lab/tones";
import { readingFor } from "@/lib/reading";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return blueprints.map((b) => ({ id: b.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const blueprint = blueprints.find((b) => b.id === id);
  return blueprint ? { title: `${blueprint.title}, from ${blueprint.stages[0].mark} to ${blueprint.stages.at(-1)!.mark} in the Lab`, description: blueprint.blurb } : {};
}

export default async function BlueprintPage({ params }: Props) {
  const { id } = await params;
  const blueprint = blueprints.find((b) => b.id === id);
  if (!blueprint) notFound();
  const refs = [...Object.values(blueprint.parts).map((p) => p.see), ...blueprint.stages.flatMap((s) => [...s.adds, ...s.also].map((a) => a.see))];
  const accent = TONE_ACCENT[blueprint.tone];
  const chapters = (blueprint.reads ?? []).map(chapterLink);

  return (
    <>
      <BlueprintExplorer key={id} blueprint={blueprint} links={Object.fromEntries(refs.map((ref) => [ref, stepLink(ref)]))} accent={accent} />
      <div className="mx-auto grid max-w-[96rem] gap-x-16 gap-y-12 border-t border-line px-5 pb-32 pt-14 sm:px-8 lg:grid-cols-[1fr_22rem] lg:pb-24" style={bookStyle(accent)}>
        <div>
          <p className="head max-w-[42rem] text-2xl text-pretty">{blueprint.blurb}</p>
          <p className="mt-4 max-w-[42rem] text-fg-muted">
            The loads, timings and monthly costs are rough estimates to show how a system grows. They are not quotes from any provider, and yours will differ.
          </p>
          <details className="group mt-8 border-y border-line">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              Read all sizes as text
              <span className="text-base font-normal text-fg-subtle group-open:hidden">{blueprint.stages.length} sizes</span>
              <span className="hidden text-base font-normal text-fg-subtle group-open:inline">Close</span>
            </summary>
            <ol className="max-w-2xl pb-10">
              {blueprint.stages.map((s) => (
                <li key={s.mark} className="border-t border-line py-8 first:border-t-0 first:pt-4">
                  <h2 className="head text-xl">{s.title}</h2>
                  <p className="mt-0.5 font-semibold text-book">
                    {s.mark} {blueprint.unit}
                  </p>
                  <div className="lab-prose mt-4">
                    {s.story.map((t) => (
                      <p key={t}>{rich(t)}</p>
                    ))}
                    <ul className="list-disc pl-5">
                      {s.adds.map((a) => (
                        <li key={a.part}>
                          <strong>{a.name ?? blueprint.parts[a.part]?.name}:</strong> {rich(a.why)}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p className="mt-4 text-[0.875rem] leading-relaxed text-fg-subtle">{describeScene(s.scene)}</p>
                </li>
              ))}
            </ol>
          </details>
          <AskDesk page={`lab/blueprints/${id}`} about="this design" className="mt-12 max-w-[42rem]" />
        </div>
        <aside className="space-y-10">
          {chapters.length > 0 && (
            <div>
              <h2 className="head text-xl">In the library</h2>
              <ul className="mt-3 border-t border-line">
                {chapters.map((c) => (
                  <li key={c.href} style={bookStyle(c.accent)}>
                    <Link href={c.href} className="group grid grid-cols-[0.5rem_minmax(0,1fr)] gap-x-4 border-b border-line py-3.5">
                      <span className="rounded-[2px] bg-book" aria-hidden />
                      <span>
                        <span className="head link-of-group text-lg">{c.title}</span>
                        <span className="mt-0.5 block text-fg-subtle">{c.book}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <FurtherReading items={readingFor(`lab/blueprints/${id}`)} title="How others built it" />
        </aside>
      </div>
    </>
  );
}
