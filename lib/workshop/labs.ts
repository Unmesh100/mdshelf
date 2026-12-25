/** Every lab. Each lives in its own file under content/labs; run scripts/workshop-index.mjs after adding one. */
import { typeset } from "@/lib/typography";
import { all } from "./content/labs/_index";
import type { Lab } from "./types";

export const labs: Lab[] = typeset(all, ["title", "summary", "hints", "name"]);

export function getLab(id: string): Lab | undefined {
  return labs.find((l) => l.id === id);
}
