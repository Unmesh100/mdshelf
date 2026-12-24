import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "@/components/icons";
import { LessonPlayer, StepBody } from "@/components/lab/LessonPlayer";
import { bookStyle, pad } from "@/lib/format";
import { chapterLink, exercises, getLesson, getOutline, lessons } from "@/lib/lab/catalog";
import { describeScene } from "@/lib/lab/describe";

type Props = { params: Promise<{ lesson: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map((l) => ({ lesson: l.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = getLesson((await params).lesson);
  return found ? { title: `${found.lesson.title} — The Lab`, description: found.lesson.summary } : {};
}

export default async function LessonPage({ params }: Props) {
  const found = getLesson((await params).lesson);
  if (!found) notFound();
  const { lesson, module, prev, next } = found;
  const brief = (l: typeof prev) => l && { id: l.id, title: l.title };
  const drills = exercises.filter((e) => e.lesson === lesson.id);
  const chapters = (lesson.reads ?? []).map(chapterLink);

  return (
    <>
      <LessonPlayer
        key={lesson.id}
        lesson={lesson}
        module={{ title: module.title, accent: module.accent }}
        position={[module.lessons.indexOf(lesson) + 1, module.lessons.length]}
        outline={getOutline()}
        prev={brief(prev)}
        next={brief(next)}
      />

      <div className="mx-auto grid max-w-[100rem] gap-x-16 gap-y-12 border-t border-line px-5 pb-32 pt-14 sm:px-8 lg:grid-cols-[1fr_22rem] lg:pb-24" style={bookStyle(module.accent)}>
        <div>
          <p className="max-w-2xl font-serif text-[1.7rem] leading-snug text-balance">{lesson.summary}</p>
          <details className="group mt-8 border-y border-line">
            <summary className="label flex cursor-pointer list-none items-center justify-between py-4 text-fg-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
              Read this lesson as text
              <span className="text-fg-subtle group-open:hidden">{lesson.steps.length} steps</span>
              <span className="hidden text-fg-subtle group-open:inline">Close</span>
            </summary>
            <ol className="max-w-2xl pb-10">
              {lesson.steps.map((step, i) => (
                <li key={step.title} className="border-t border-line py-8 first:border-t-0 first:pt-4">
                  <p className="label text-book">{pad(i + 1)}</p>
                  <h2 className="mt-2 font-serif text-[1.6rem] leading-tight">{step.title}</h2>
                  <StepBody step={step} />
                  <p className="mt-4 text-[0.82rem] leading-relaxed text-fg-subtle">{describeScene(step.scene)}</p>
                </li>
              ))}
            </ol>
          </details>
        </div>

        <aside className="space-y-10">
          {chapters.length > 0 && (
            <div>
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
            </div>
          )}
          {drills.length > 0 && (
            <div>
              <p className="label text-fg-subtle">Try it yourself</p>
              <ul className="mt-3 border-t border-line">
                {drills.map((e) => (
                  <li key={e.id}>
                    <Link href={`/lab/practice/${e.id}/`} className="group flex items-center gap-3 border-b border-line py-3">
                      <span className="min-w-0 flex-1 font-serif text-[1.2rem] leading-tight">
                        <span className="link-sweep">{e.title}</span>
                        <span className="mt-1 block font-sans text-[0.85rem] text-fg-muted">{e.blurb}</span>
                      </span>
                      <ArrowUpRight width={16} height={16} className="text-fg-subtle transition-transform duration-500 group-hover:rotate-45" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
