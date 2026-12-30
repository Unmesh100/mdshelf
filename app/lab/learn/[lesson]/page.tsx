import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AskDesk } from "@/components/desk/AskDesk";
import { LessonPlayer, StepBody } from "@/components/lab/LessonPlayer";
import { FurtherReading } from "@/components/reading/FurtherReading";
import { bookStyle } from "@/lib/format";
import { chapterLink, exercises, getLesson, getOutline, lessons } from "@/lib/lab/catalog";
import { describeScene } from "@/lib/lab/describe";
import { readingFor } from "@/lib/reading";

type Props = { params: Promise<{ lesson: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons.map((l) => ({ lesson: l.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = getLesson((await params).lesson);
  return found ? { title: `${found.lesson.title} in the Lab`, description: found.lesson.summary } : {};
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

      <div className="mx-auto grid max-w-[96rem] gap-x-16 gap-y-12 border-t border-line px-5 pb-32 pt-14 sm:px-8 lg:grid-cols-[1fr_22rem] lg:pb-24" style={bookStyle(module.accent)}>
        <div>
          <p className="head max-w-[42rem] text-2xl text-pretty">{lesson.summary}</p>
          <details className="group mt-8 border-y border-line">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-semibold [&::-webkit-details-marker]:hidden">
              Read this lesson as text
              <span className="text-base font-normal text-fg-subtle group-open:hidden">{lesson.steps.length} steps</span>
              <span className="hidden text-base font-normal text-fg-subtle group-open:inline">Close</span>
            </summary>
            <ol className="max-w-2xl pb-10">
              {lesson.steps.map((step, i) => (
                <li key={step.title} className="border-t border-line py-8 first:border-t-0 first:pt-4">
                  <h2 className="head text-xl">{step.title}</h2>
                  <StepBody step={step} />
                  <p className="mt-4 text-[0.875rem] leading-relaxed text-fg-subtle">{describeScene(step.scene)}</p>
                </li>
              ))}
            </ol>
          </details>
          <AskDesk page={`lab/learn/${lesson.id}`} about="this lesson" className="mt-12 max-w-[42rem]" />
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
                          <span className="mt-0.5 block text-fg-subtle">
                            {c.book}
                          </span>
                        </span>
                      </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {drills.length > 0 && (
            <div>
              <h2 className="head text-xl">Try it yourself</h2>
              <ul className="mt-3 border-t border-line">
                {drills.map((e) => (
                  <li key={e.id}>
                    <Link href={`/lab/practice/${e.id}/`} className="group flex items-center gap-3 border-b border-line py-3">
                      <span className="min-w-0 flex-1">
                        <span className="head link-of-group text-lg">{e.title}</span>
                        <span className="mt-0.5 block text-fg-muted">{e.blurb}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <FurtherReading items={readingFor(`lab/learn/${lesson.id}`)} />
        </aside>
      </div>
    </>
  );
}
