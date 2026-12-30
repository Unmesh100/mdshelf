"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PayButton } from "@/components/billing/PayButton";
import { loadAccount, logOut, useAuth } from "@/lib/auth";
import { PLAN } from "@/lib/site";

/** On "Your progress": the way to buy the plan and to sign out, or the two ways in. */
export function AccountPanel() {
  const { signedIn, account } = useAuth();
  const [error, setError] = useState<string | null>(null);

  // The plan can change on the server, so ask again each time this page is opened.
  useEffect(() => {
    if (!signedIn) return;
    loadAccount().then(
      () => setError(null),
      (e: unknown) => setError(e instanceof Error ? e.message : "Your account could not be loaded."),
    );
  }, [signedIn]);

  if (!signedIn) {
    return (
      <div>
        <p className="max-w-[40rem] text-lg text-fg-muted">You are not signed in. The books and rooms open for an account that has the plan.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/login/" className="btn-ink">
            Sign in
          </Link>
          <Link href="/signup/" className="btn">
            Create an account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <p className="mb-5 text-bad" role="alert">
          {error}
        </p>
      )}
      {account && !account.isPaid && (
        <div>
          <h3 className="head text-lg">Get the plan</h3>
          <p className="mb-4 mt-1 max-w-[40rem] text-fg-muted">
            {PLAN.price}, {PLAN.terms}, opens every book and every room for good.
          </p>
          <PayButton />
        </div>
      )}
      <button type="button" onClick={() => void logOut()} className={account && !account.isPaid ? "btn mt-7" : "btn"}>
        Sign out
      </button>
    </div>
  );
}
