import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SetRoom, type SetQuestion } from "@/components/bench/SetRoom";
import { benchProblems, lessons } from "@/lib/bench/content";
import { getSet, SETS } from "@/lib/bench/sets";
import { getSubject } from "@/lib/bench/topics";
import { topicName } from "@/lib/bench/view";
import { getBook } from "@/lib/content";
import { quizzes } from "@/lib/workshop/quizzes";
import { questionsView, quizView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return SETS.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = getSet((await params).id);
  return s ? { title: `${s.name}, a timed set on the Bench`, description: s.about } : {};
}

export default async function SetPage({ params }: Props) {
  const s = getSet((await params).id);
  if (!s) notFound();
  const questions: SetQuestion[] = [];
  for (const l of lessons().filter((x) => (s.subjects as string[]).includes(x.subject)))
    for (const q of await questionsView(l.questions))
      questions.push({ id: `${l.id}:${q.id}`, q: q.q, options: q.options, answer: q.answer, explain: q.explain, topic: getSubject(l.subject)!.name, see: { title: l.title, href: `/bench/lessons/${l.id}/` } });
  for (const quiz of quizzes.filter((x) => s.quizzes.includes(x.book)))
    for (const q of (await quizView(quiz)).questions)
      questions.push({ id: `${quiz.id}:${q.id}`, q: q.q, options: q.options, answer: q.answer, explain: q.explain, topic: getBook(quiz.book)?.title ?? quiz.title, see: { title: q.seeTitle, href: q.seeHref } });
  const problems = benchProblems()
    .filter((p) => (s.topics as string[]).includes(p.topic))
    .map((p) => ({ id: p.id, title: p.title, difficulty: p.difficulty, topic: topicName(p) }));
  return <SetRoom set={s} problems={problems} questions={questions} />;
}
