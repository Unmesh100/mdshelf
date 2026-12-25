/** Every book quiz. Each lives in its own file under content/quizzes; run scripts/workshop-index.mjs after adding one. */
import { typeset } from "@/lib/typography";
import { all } from "./content/quizzes/_index";
import type { Quiz } from "./types";

export const quizzes: Quiz[] = typeset(all, ["title", "about"]);

export function getQuiz(id: string): Quiz | undefined {
  return quizzes.find((q) => q.id === id);
}
