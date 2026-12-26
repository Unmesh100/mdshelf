import { ViewTransition } from "react";

const KINDS = { "turn-forward": "turn-forward", "turn-back": "turn-back", "open-book": "open-book", default: "page" };

/**
 * The page that is leaving and the one arriving. Templates remount on navigation, so
 * wrapping one in this gives every move between pages its exit and its entrance: a leaf
 * laid over the old page, a page turn when a chapter link asks for one, or a quiet fade
 * while a book's cloth opens out of the shelf (`transitionTypes`).
 *
 * The page carries the paper colour, so the leaf hides what it covers.
 */
export function PageTurn({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter={KINDS} exit={KINDS} default="none">
      <div className="bg-bg">{children}</div>
    </ViewTransition>
  );
}
