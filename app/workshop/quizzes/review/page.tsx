import type { Metadata } from "next";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { QuizPicker } from "@/components/workshop/QuizPicker";
import { books } from "@/lib/content";
import { allQuestions } from "@/lib/workshop/quiz-data";

export const metadata: Metadata = { title: "Review your mistakes in the Workshop", description: "Every question you have answered wrongly and not yet answered rightly, across all quizzes." };

export default async function Page() {
  const questions = await allQuestions();
  const have = new Set(questions.map((q) => q.book));
  return (
    <>
      <DetailHead title="Review your mistakes">Every question you have answered wrongly and not yet answered rightly, across all quizzes.</DetailHead>
      <DetailBody>
        <QuizPicker kind="review" questions={questions} books={books.filter((b) => have.has(b.slug)).map((b) => ({ slug: b.slug, short: b.short }))} />
      </DetailBody>
    </>
  );
}
