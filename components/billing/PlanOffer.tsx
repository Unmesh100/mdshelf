import { PLAN } from "@/lib/site";
import { PayButton } from "./PayButton";

const INCLUDED = [
  "All six books, every chapter",
  "The Lab: system design lessons that move",
  "The Board: design puzzles with worked answers",
  "The Workshop: problems, labs, quizzes and mock interviews",
  "The Bench: machine learning built from its parts",
];

/** The plan itself: the price, what it opens, and the way to buy it. Used on the pricing page and on a locked page. */
export function PlanOffer() {
  return (
    <div>
      <p className="tabular-nums">
        <span className="spine text-[clamp(4rem,2.5rem+5vw,7rem)] leading-[0.85]">{PLAN.price}</span>
        <span className="ml-3 text-lg text-fg-muted">{PLAN.terms}, yours for good</span>
      </p>
      <ul className="mt-7 divide-y divide-line border-y border-line text-lg">
        {INCLUDED.map((line) => (
          <li key={line} className="py-3">
            {line}
          </li>
        ))}
      </ul>
      <div className="mt-7">
        <PayButton />
      </div>
    </div>
  );
}
