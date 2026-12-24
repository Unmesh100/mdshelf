import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "@/components/icons";
import { BlueprintExplorer } from "@/components/lab/BlueprintExplorer";
import { bookStyle, pad } from "@/lib/format";
import { blueprints, chapterLink, stepLink } from "@/lib/lab/catalog";
import { describeScene } from "@/lib/lab/describe";
import { rich } from "@/lib/lab/text";
import { TONE_ACCENT } from "@/lib/lab/tones";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return blueprints.map((b) => ({ id: b.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const blueprint = blueprints.find((b) => b.id === id);
  return blueprint ? { title: `${blueprint.title}, from ${blueprint.stages[0].mark} to ${blueprint.stages.at(-1)!.mark} — The Lab`, description: blueprint.blurb } : {};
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
      <div className="mx-auto grid max-w-[100rem] gap-x-16 gap-y-12 border-t border-line px-5 pb-32 pt-14 sm:px-8 lg:grid-cols-[1fr_22rem] lg:pb-24" style={bookStyle(accent)}>
        <div>
          <p className="max-w-2xl font-serif text-[1.7rem] leading-snug text-balance">{blueprint.blurb}</p>
          <p className="mt-4 max-w-2xl text-[0.86rem] leading-relaxed text-fg-subtle">
            The loads, timings and monthly costs are rough estimates to show how a system grows. They are not quotes from any provider, and yours will differ.
          </p>
          <details className="group mt-8 border-y border-line">
            <summary className="label flex cursor-pointer list-none items-center justify-between py-4 text-fg-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
              Read all sizes as text
              <span className="text-fg-subtle group-open:hidden">{blueprint.stages.length} sizes</span>
              <span className="hidden text-fg-subtle group-open:inline">Close</span>
            </summary>
            <ol className="max-w-2xl pb-10">
              {blueprint.stages.map((s) => (
                <li key={s.mark} className="border-t border-line py-8 first:border-t-0 first:pt-4">
                  <p className="label text-book">
                    {s.mark} {blueprint.unit}
                  </p>
                  <h2 className="mt-2 font-serif text-[1.6rem] leading-tight">{s.title}</h2>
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
                  <p className="mt-4 text-[0.82rem] leading-relaxed text-fg-subtle">{describeScene(s.scene)}</p>
                </li>
              ))}
            </ol>
          </details>
        </div>
        {chapters.length > 0 && (
          <aside>
            <p className="label text-fg-subtle">In the library</p>
            <ul className="mt-3 border-t border-line">
              {chapters.map((c) => (
                <li key={c.href} style={bookStyle(c.accent)}>
                  <Link href={c.href} className="group flex items-baseline gap-3 border-b border-line py-3">
                    <span className="label w-6 text-book">{pad(c.number)}</span>
                    <span className="min-w-0 flex-1 font-serif text-[1.2rem] leading-tight">
                      <span className="link-sweep">{c.title}</span>
                      <span className="label mt-1 block text-fg-subtle">
                        {c.book} · {c.minutes} min
                      </span>
                    </span>
                    <ArrowUpRight width={16} height={16} className="self-center text-fg-subtle transition-transform duration-500 group-hover:rotate-45" />
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </>
  );
}
