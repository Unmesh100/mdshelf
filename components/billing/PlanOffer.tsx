import { CheckIcon } from "@/components/icons";
import { PLAN } from "@/lib/site";
import { PayButton } from "./PayButton";

const INCLUDED = [
  { title: "All six books", detail: "Every chapter, with tested code and drawn figures." },
  { title: "The Lab", detail: "System design lessons that move, step by step." },
  { title: "The Board", detail: "Design puzzles with worked answers." },
  { title: "The Workshop", detail: "Problems, labs, quizzes and mock interviews." },
  { title: "The Bench", detail: "Machine learning built from its parts." },
];

/** The plan itself: the price, what it opens, and the way to buy it. Used on the pricing page and on a locked page. */
export function PlanOffer() {
  return (
    <div className="plan-leaf">
      <p className="auth-kicker">Lifetime access</p>
      <p className="plan-price">
        <span className="spine tabular-nums">{PLAN.price}</span>
        <span className="plan-terms">
          <strong>{PLAN.terms}</strong>
          <span>yours for good</span>
        </span>
      </p>
      <ul className="plan-list">
        {INCLUDED.map((item) => (
          <li key={item.title}>
            <span className="plan-check" aria-hidden="true">
              <CheckIcon width={14} height={14} />
            </span>
            <div>
              <strong>{item.title}</strong>
              <p>{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="plan-buy">
        <PayButton />
      </div>
    </div>
  );
}
