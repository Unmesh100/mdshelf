/** Every mock interview. Each lives in its own file under content/interviews; run scripts/workshop-index.mjs after adding one. */
import { typeset } from "@/lib/typography";
import { all } from "./content/interviews/_index";
import type { Interview } from "./types";

export const interviews: Interview[] = typeset(all, ["title", "summary", "q", "a", "followUps", "rubric", "explain"]);

export function getInterview(id: string): Interview | undefined {
  return interviews.find((i) => i.id === id);
}

/** The title without its kind, for places that already say which kind it is. */
export const roundName = (i: Interview) => i.title.replace(/^[^:]+:\s*(.)/, (_, first: string) => first.toUpperCase());

export const KIND_NAMES = { coding: "Coding", review: "Code review", lld: "Object design", design: "System design" } as const;
