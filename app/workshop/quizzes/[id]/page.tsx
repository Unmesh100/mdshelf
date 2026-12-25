import type { Metadata } from "next";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { notFound } from "next/navigation";
import { QuizPlayer } from "@/components/workshop/QuizPlayer";
import { getQuiz, quizzes } from "@/lib/workshop/quizzes";
import { quizView } from "@/lib/workshop/view";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return quizzes.map((q) => ({ id: q.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const q = getQuiz(id);
  return q ? { title: `${q.title} in the Workshop`, description: q.about } : {};
}

export default async function QuizPage({ params }: Props) {
  const { id } = await params;
  const q = getQuiz(id);
  if (!q) notFound();
  const view = await quizView(q);
  return (
    <>
      <DetailHead title={q.title}>{q.about}</DetailHead>
      <DetailBody>
        <QuizPlayer id={q.id} title={q.title} questions={view.questions.map((x) => ({ ...x, quiz: q.id }))} />
      </DetailBody>
    </>
  );
}
