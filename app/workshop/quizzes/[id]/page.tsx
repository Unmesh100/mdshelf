import type { Metadata } from "next";
import Link from "next/link";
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
  return q ? { title: `${q.title} — The Workshop`, description: q.about } : {};
}

export default async function QuizPage({ params }: Props) {
  const { id } = await params;
  const q = getQuiz(id);
  if (!q) notFound();
  const view = await quizView(q);
  return (
    <div className="mx-auto max-w-[100rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="label text-fg-subtle">
        <Link href="/workshop/quizzes/" className="hover:text-fg">
          Quizzes
        </Link>
      </p>
      <h1 className="display mt-5 max-w-4xl text-[clamp(2.2rem,5vw,4rem)]">{q.title}</h1>
      <p className="mb-10 mt-4 max-w-2xl text-lg text-fg-muted">{q.about}</p>
      <QuizPlayer id={q.id} title={q.title} questions={view.questions.map((x) => ({ ...x, quiz: q.id }))} />
    </div>
  );
}
