import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckYourself } from "@/components/bench/CheckYourself";
import { Figure } from "@/components/bench/figures";
import { SolvedDot } from "@/components/bench/Solved";
import { AskDesk } from "@/components/desk/AskDesk";
import { FurtherReading } from "@/components/reading/FurtherReading";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { getBenchProblem, getLesson, lessons } from "@/lib/bench/content";
import { getSubject, SUBJECTS } from "@/lib/bench/topics";
import { readingFor } from "@/lib/reading";
import { chapterLink, md, questionsView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return lessons().map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = getLesson((await params).id);
  return l ? { title: `${l.title}, a lesson with a figure to play with`, description: l.summary } : {};
}

export default async function LessonPage({ params }: Props) {
  const l = getLesson((await params).id);
  if (!l) notFound();
  const at = l.parts.findIndex((p) => p.kind === "figure");
  const text = (parts: typeof l.parts) => md(parts.map((p) => (p.kind === "text" ? p.body : "")).join("\n\n"));
  const [before, after] = await Promise.all([text(l.parts.slice(0, at)), text(l.parts.slice(at + 1))]);
  const figure = l.parts[at];
  const line = SUBJECTS.flatMap((s) => lessons().filter((x) => x.subject === s.id));
  const here = line.findIndex((x) => x.id === l.id);
  const [prev, next] = [line[here - 1], line[here + 1]];
  const tries = l.tries.map((t) => {
    const p = getBenchProblem(t);
    if (!p) throw new Error(`Lesson ${l.id} names a problem that does not exist: ${t}`);
    return p;
  });
  const reads = l.reads.map((r) => {
    const c = chapterLink(r);
    if (!c) throw new Error(`Lesson ${l.id} names a chapter that does not exist: ${r}`);
    return c;
  });
  return (
    <>
      <DetailHead title={l.title} facts={getSubject(l.subject)?.name}>
        {l.summary}
      </DetailHead>
      <DetailBody>
        {/* On a wide screen the figure stays beside the text. On a phone it comes where the text needs it. */}
        <div className="grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,34rem)_minmax(0,1fr)]">
          <div className="prose prose-left min-w-0" dangerouslySetInnerHTML={{ __html: before }} />
          <div className="min-w-0 lg:row-span-2">
            <div className="mx-auto max-w-[46rem] lg:sticky lg:top-32">{figure?.kind === "figure" && <Figure id={figure.id} />}</div>
          </div>
          <div className="prose prose-left min-w-0" dangerouslySetInnerHTML={{ __html: after }} />
        </div>

        <div className="mt-16 grid gap-x-14 gap-y-12 border-t border-line pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
          <section aria-labelledby="check" className="max-w-[44rem]">
            <h2 id="check" className="display mb-8 text-[clamp(1.75rem,3vw,2.5rem)]">
              Check yourself
            </h2>
            <CheckYourself lesson={l.id} questions={await questionsView(l.questions)} />
            <AskDesk page={`bench/lessons/${l.id}`} about="this lesson" className="mt-14" />
          </section>
          <aside className="space-y-10 lg:sticky lg:top-32 lg:self-start">
            {tries.length > 0 && (
              <div>
                <h2 className="head text-xl">Now write it</h2>
                <ul className="mt-3 divide-y divide-line border-y border-line">
                  {tries.map((p) => (
                    <li key={p.id}>
                      <Link href={`/bench/problems/${p.id}/`} className="group flex items-baseline gap-3 py-3">
                        <SolvedDot id={p.id} />
                        <span className="link-of-group flex-1 font-semibold">{p.title}</span>
                        <span className="text-fg-subtle">{p.difficulty}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {reads.length > 0 && (
              <div>
                <h2 className="head text-xl">In the library</h2>
                <ul className="mt-3 space-y-2">
                  {reads.map((c) => (
                    <li key={c.href}>
                      <Link href={c.href} className="link">
                        {c.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <FurtherReading items={readingFor(`bench/lessons/${l.id}`)} />
          </aside>
        </div>

        <nav className="mt-16 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-4 border-t border-line pt-6" aria-label="Lessons">
          {prev ? (
            <Link href={`/bench/lessons/${prev.id}/`} className="link">
              Before: {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/bench/lessons/${next.id}/`} className="link font-semibold">
              Next: {next.title}
            </Link>
          )}
        </nav>
      </DetailBody>
    </>
  );
}
