import type { Metadata } from "next";
import { ClothSpines } from "@/components/ClothSpines";
import { PlanOffer } from "@/components/billing/PlanOffer";
import { bookStyle } from "@/lib/format";
import { PLAN } from "@/lib/site";

export const metadata: Metadata = {
  title: "The plan",
  description: `One plan for all of mdshelf: ${PLAN.price}, ${PLAN.terms}. Six books and four rooms to practise in, with no renewals.`,
};

const STEPS = [
  { n: "01", title: "Make a free account", body: "Use Google or an email address. Making one costs nothing." },
  { n: "02", title: "Pay once through Dodo Payments", body: `${PLAN.price}, by UPI, card or netbanking. Nothing renews.` },
  { n: "03", title: "Everything opens", body: "All six books and all four rooms, on every device you sign in from." },
];

export default function Pricing() {
  return (
    <main id="main" className="pricing-page" style={bookStyle("#2443d6")}>
      <div className="pricing-grid">
        <div className="pricing-copy">
          <p className="auth-kicker">The plan</p>
          <h1 className="display pricing-title">One plan, everything</h1>
          <p className="lead pricing-lead">
            There is one price and nothing to renew. Pay once and every book and every room is open to your account, on any device you sign in on.
          </p>
          <p className="pricing-note">Making an account is free. Your progress, code and notes stay in your browser as before.</p>
          <ol className="pricing-steps">
            {STEPS.map((step) => (
              <li key={step.n}>
                <span>{step.n}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <ClothSpines className="pricing-shelf" />
        </div>
        <div className="pricing-offer">
          <PlanOffer />
        </div>
      </div>
    </main>
  );
}
