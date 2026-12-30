"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, CheckIcon } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { pay } from "@/lib/billing";
import { PLAN } from "@/lib/site";

/** The way to buy the plan, whoever is looking: a visitor, someone signed in, or someone who already has it. */
export function PayButton() {
  const { signedIn, account } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!signedIn) {
    return (
      <div className="plan-actions">
        <Link href="/signup/" className="btn-ink w-full">
          Create an account to buy
          <ArrowRight />
        </Link>
        <Link href="/login/" className="link">
          I have an account
        </Link>
      </div>
    );
  }

  if (account?.isPaid) {
    return (
      <p className="plan-paid" role="status">
        <span className="plan-check" aria-hidden="true">
          <CheckIcon width={14} height={14} />
        </span>
        You have the plan. Everything is open.
      </p>
    );
  }

  const buy = async () => {
    setBusy(true);
    setError(null);
    try {
      await pay();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The payment did not go through. Try again.");
      setBusy(false);
    }
  };

  return (
    <div>
      <button type="button" onClick={() => void buy()} disabled={busy} className="btn-ink w-full disabled:pointer-events-none disabled:opacity-45">
        {busy ? "Opening Dodo Payments…" : `Pay ${PLAN.price}`}
        {!busy && <ArrowRight />}
      </button>
      <p className="plan-note">Paid securely through Dodo Payments, by UPI, card or netbanking. Dodo Payments is the merchant of record; your payment details go to Dodo and not to this site.</p>
      {error && (
        <p className="auth-error mt-3" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
