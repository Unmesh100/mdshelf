/** Every mock interview. Each lives in its own file under content/interviews; run scripts/workshop-index.mjs after adding one. */
import { all } from "./content/interviews/_index";
import type { Interview } from "./types";

export const interviews: Interview[] = all;

export function getInterview(id: string): Interview | undefined {
  return interviews.find((i) => i.id === id);
}

export const KIND_NAMES = { coding: "Coding", review: "Code review", lld: "Object design", design: "System design" } as const;
