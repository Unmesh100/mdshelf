/** Every animated algorithm. Each lives in its own file under content/animations; run scripts/workshop-index.mjs after adding one. */
import { typeset } from "@/lib/typography";
import type { Animation } from "./anim";
import { all } from "./content/animations/_index";

// Each animation has its own input type; the player only passes inputs back to the animation that made them.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const animations: Animation<any>[] = typeset(all, ["title", "summary", "label"]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getAnimation(id: string): Animation<any> | undefined {
  return animations.find((a) => a.id === id);
}
