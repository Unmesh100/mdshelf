/** Every judge problem. Each lives in its own file under content/problems; run scripts/workshop-index.mjs after adding one. */
import { typeset } from "@/lib/typography";
import { all } from "./content/problems/_index";
import type { Problem } from "./types";

export const problems: Problem[] = typeset(all, ["title", "summary", "hints"]);

export function getProblem(id: string): Problem | undefined {
  return problems.find((p) => p.id === id);
}

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
