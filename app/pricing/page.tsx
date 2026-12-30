import type { Metadata } from "next";
import { PlanOffer } from "@/components/billing/PlanOffer";
import { PLAN } from "@/lib/site";

export const metadata: Metadata = {
  title: "The plan",
  description: `One plan for all of mdshelf: ${PLAN.price}, ${PLAN.terms}. Six books and four rooms to practise in, with no renewals.`,
};

export default function Pricing() {
  return (
    <main id="main" className="min-h-[calc(100dvh-var(--header-h))] pb-24 pt-12 sm:pt-20">
      <div className="mx-auto grid w-full max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] gap-y-10 px-[var(--gutter)]">
        <div className="col-span-12 lg:col-span-6">
          <h1 className="display text-[length:var(--t-xl)]">One plan, everything</h1>
          <p className="lead mt-6 max-w-[34rem]">
            There is one price and nothing to renew. Pay once and every book and every room is open to your account, on any device you sign in on.
          </p>
          <p className="mt-5 max-w-[34rem] text-fg-muted">Making an account is free. Your progress, code and notes stay in your browser as before.</p>
        </div>
        <div className="col-span-12 max-w-[30rem] lg:col-span-5 lg:col-start-8 lg:pt-3">
          <PlanOffer />
        </div>
      </div>
    </main>
  );
}
