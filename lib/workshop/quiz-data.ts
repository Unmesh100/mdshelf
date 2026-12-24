import type { PlayQuestion } from "@/components/workshop/QuizPlayer";
import { quizzes } from "./quizzes";
import { quizView } from "./view";

/** Every question of every quiz, rendered, tagged with its quiz and book. */
export async function allQuestions(): Promise<(PlayQuestion & { book: string })[]> {
  const views = await Promise.all(quizzes.map(quizView));
  return views.flatMap((v) => v.questions.map((q) => ({ ...q, quiz: v.id, book: v.book })));
}
