import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "@/components/icons";
import { AnimationPlayer } from "@/components/workshop/AnimationPlayer";
import { animations, getAnimation } from "@/lib/workshop/animations";
import { problems } from "@/lib/workshop/problems";
import { patternChapter } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return animations.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const a = getAnimation(id);
  return a ? { title: `${a.title} — The Workshop`, description: a.summary } : {};
}

export default async function AnimationPage({ params }: Props) {
  const { id } = await params;
  const a = getAnimation(id);
  if (!a) notFound();
  const chapter = patternChapter(a.pattern);
  const practice = problems.filter((p) => p.pattern === a.pattern);
  return (
    <>
      <header className="mx-auto max-w-[100rem] px-5 pb-8 pt-10 sm:px-8 sm:pt-14">
        <p className="label text-fg-subtle">
          <Link href="/workshop/patterns/" className="hover:text-fg">
            Animated
          </Link>
          {chapter && <> · {chapter.title}</>}
        </p>
        <h1 className="display mt-5 max-w-4xl text-[clamp(2.2rem,5vw,4.2rem)]">{a.title}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-fg-muted">{a.summary}</p>
      </header>
      <AnimationPlayer id={a.id} />
      <section className="mx-auto grid max-w-[100rem] gap-10 px-5 py-14 sm:px-8 md:grid-cols-2">
        {chapter && (
          <div>
            <p className="label text-fg-subtle">Read the pattern</p>
            <Link href={chapter.href} className="mt-3 inline-flex items-center gap-2 text-lg hover:underline">
              Chapter {chapter.number}: {chapter.title} <ArrowUpRight className="size-4" />
            </Link>
          </div>
        )}
        {practice.length > 0 && (
          <div>
            <p className="label text-fg-subtle">Then practise it</p>
            <ul className="mt-3 space-y-2">
              {practice.map((p) => (
                <li key={p.id}>
                  <Link href={`/workshop/problems/${p.id}/`} className="hover:underline">
                    {p.title}
                  </Link>{" "}
                  <span className="text-[0.85rem] text-fg-subtle">· {p.difficulty}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
