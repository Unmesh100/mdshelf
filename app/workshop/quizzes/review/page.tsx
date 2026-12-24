import type { Metadata } from "next";
import Link from "next/link";
import { QuizPicker } from "@/components/workshop/QuizPicker";
import { books } from "@/lib/content";
import { allQuestions } from "@/lib/workshop/quiz-data";

export const metadata: Metadata = { title: "Review your mistakes — The Workshop", description: "Every question you have answered wrongly and not yet answered rightly, across all quizzes." };

export default async function Page() {
  const questions = await allQuestions();
  const have = new Set(questions.map((q) => q.book));
  return (
    <div className="mx-auto max-w-[100rem] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      <p className="label text-fg-subtle">
        <Link href="/workshop/quizzes/" className="hover:text-fg">
          Quizzes
        </Link>
      </p>
      <h1 className="display mt-5 text-[clamp(2.2rem,5vw,4rem)]">Review your mistakes</h1>
      <p className="mb-10 mt-4 max-w-2xl text-lg text-fg-muted">Every question you have answered wrongly and not yet answered rightly, across all quizzes.</p>
      <QuizPicker kind="review" questions={questions} books={books.filter((b) => have.has(b.slug)).map((b) => ({ slug: b.slug, short: b.short }))} />
    </div>
  );
}
