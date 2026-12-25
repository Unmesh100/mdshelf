import type { Metadata } from "next";
import { DetailHead } from "@/components/workshop/DetailHead";
import Link from "next/link";
import { notFound } from "next/navigation";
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
  return a ? { title: `${a.title} in the Workshop`, description: a.summary } : {};
}

export default async function AnimationPage({ params }: Props) {
  const { id } = await params;
  const a = getAnimation(id);
  if (!a) notFound();
  const chapter = patternChapter(a.pattern);
  const practice = problems.filter((p) => p.pattern === a.pattern);
  return (
    <>
      <DetailHead title={a.title}>{a.summary}</DetailHead>
      <AnimationPlayer id={a.id} />
      <section className="mx-auto grid max-w-[96rem] gap-x-16 gap-y-10 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-2">
        {chapter && (
          <div>
            <h2 className="head text-2xl">Read the pattern</h2>
            <p className="mt-3 text-lg">
              <Link href={chapter.href} className="link">
                Chapter {chapter.number}: {chapter.title}
              </Link>
            </p>
          </div>
        )}
        {practice.length > 0 && (
          <div>
            <h2 className="head text-2xl">Then practise it</h2>
            <ul className="mt-3 space-y-2 text-lg">
              {practice.map((p) => (
                <li key={p.id}>
                  <Link href={`/workshop/problems/${p.id}/`} className="link">
                    {p.title}
                  </Link>
                  <span className="text-fg-subtle">, {p.difficulty.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
