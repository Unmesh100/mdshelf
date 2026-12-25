import type { Metadata } from "next";
import { DetailBody, DetailHead } from "@/components/workshop/DetailHead";
import { QuizPicker } from "@/components/workshop/QuizPicker";
import { books } from "@/lib/content";
import { allQuestions } from "@/lib/workshop/quiz-data";

export const metadata: Metadata = { title: "Mock exam in the Workshop", description: "A timed exam drawn at random from the books you choose. Answers and a breakdown by chapter at the end." };

export default async function Page() {
  const questions = await allQuestions();
  const have = new Set(questions.map((q) => q.book));
  return (
    <>
      <DetailHead title="Mock exam">A timed exam drawn at random from the books you choose. Answers and a breakdown by chapter at the end.</DetailHead>
      <DetailBody>
        <QuizPicker kind="mock" questions={questions} books={books.filter((b) => have.has(b.slug)).map((b) => ({ slug: b.slug, short: b.short }))} />
      </DetailBody>
    </>
  );
}
