"use client";

import Link from "next/link";
import { useState } from "react";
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
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href="/signup/" className="btn-ink">
          Create an account to buy
        </Link>
        <Link href="/login/" className="link">
          I have an account
        </Link>
      </div>
    );
  }

  if (account?.isPaid) {
    return (
      <p className="text-lg" role="status">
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
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <button type="button" onClick={() => void buy()} disabled={busy} className="btn-ink disabled:pointer-events-none disabled:opacity-45">
        {busy ? "Opening Razorpay…" : `Pay ${PLAN.price}`}
      </button>
      <p className="mt-3 text-[0.9375rem] text-fg-subtle">Paid through Razorpay, by UPI, card or netbanking. Your payment details go to Razorpay and not to this site.</p>
      {error && (
        <p className="mt-3 text-bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
