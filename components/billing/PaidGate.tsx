"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { isOpenPath } from "@/lib/access";
import { loadAccount, useAuth } from "@/lib/auth";
import { PlanOffer } from "./PlanOffer";

// useLayoutEffect warns when a component is rendered on the server, where it does nothing anyway.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

let asked = false;

/**
 * Shows the page to those who may see it and the plan to everyone else.
 *
 * Both are always in the document; `data-access` on <html> picks one, and two
 * rules in globals.css do the hiding. A script in app/layout.tsx sets it before
 * the first paint, so nobody sees the wrong one flash by; this component keeps
 * it right as the reader moves between pages, signs in, pays or signs out.
 */
export function PaidGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { signedIn, account } = useAuth();
  const paid = signedIn && account?.isPaid === true;

  useBeforePaint(() => {
    document.documentElement.dataset.access = isOpenPath(pathname) || paid ? "open" : "locked";
  }, [pathname, paid]);

  // What this browser remembers about the plan may be out of date, so ask once for each visit.
  useEffect(() => {
    if (!signedIn || asked) return;
    asked = true;
    loadAccount().catch(() => {});
  }, [signedIn]);

  return (
    <>
      <div id="gated">{children}</div>
      <section id="paywall" aria-labelledby="paywall-title" className="min-h-[calc(100dvh-var(--header-h))] pb-24 pt-12 sm:pt-20">
        <div className="mx-auto grid w-full max-w-[96rem] grid-cols-12 gap-x-[var(--gutter)] gap-y-10 px-[var(--gutter)]">
          <div className="col-span-12 lg:col-span-6">
            <h1 id="paywall-title" className="display text-[length:var(--t-xl)]">
              This page is part of the plan
            </h1>
            <p className="lead mt-6 max-w-[34rem]">
              {signedIn ? "Your account does not have the plan yet. One payment opens every book and every room, for good." : "The books and the rooms are for readers with the plan. One payment opens all of them, for good."}
            </p>
          </div>
          <div className="col-span-12 max-w-[30rem] lg:col-span-5 lg:col-start-8 lg:pt-3">
            <PlanOffer />
          </div>
        </div>
      </section>
    </>
  );
}
