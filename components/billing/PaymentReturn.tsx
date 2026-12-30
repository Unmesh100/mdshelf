"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { verifyPayment } from "@/lib/billing";

type Notice = { kind: "working" | "done" | "error" | "info"; text: string };

/**
 * Dodo Payments sends the browser back with ?payment_id=… (and status, email)
 * after checkout. Ask the account service to confirm the payment, refresh the
 * account kept in this browser, clean the address bar and show the result.
 */
export function PaymentReturn() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    const params = new URLSearchParams(location.search);
    const paymentId = params.get("payment_id");
    const status = params.get("status")?.toLowerCase() ?? "";
    if (!paymentId && !params.has("status")) return;
    started.current = true;
    // The checkout parameters are not needed in the address bar once read.
    history.replaceState(null, "", location.pathname + location.hash);

    if (!paymentId) {
      if (/cancel/.test(status)) setNotice({ kind: "info", text: "Payment cancelled. Nothing was charged." });
      else if (/success|paid|succeed/.test(status)) setNotice({ kind: "info", text: "Payment received. Refresh in a moment to see the plan on your account." });
      else setNotice({ kind: "error", text: "The payment did not go through. Nothing was charged." });
      return;
    }

    setNotice({ kind: "working", text: "Confirming your payment…" });
    verifyPayment(paymentId).then(
      () => setNotice({ kind: "done", text: "Payment received. Every book and every room is open on your account." }),
      (e: unknown) => {
        const message = e instanceof Error ? e.message : "We could not confirm the payment.";
        setNotice({
          kind: "error",
          text: message === "Sign in to do that." ? "Sign in with the account you paid with, then open The plan to finish." : message,
        });
      },
    );
  }, []);

  useEffect(() => {
    if (!notice || (notice.kind !== "done" && notice.kind !== "info")) return;
    const t = setTimeout(() => setNotice(null), 9000);
    return () => clearTimeout(t);
  }, [notice]);

  if (!notice) return null;
  const error = notice.kind === "error";
  return (
    <aside className="payment-notice" role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"}>
      <span className="payment-notice-mark" aria-hidden="true">
        {notice.kind === "done" ? (
          <CheckIcon width={16} height={16} />
        ) : notice.kind === "working" ? (
          <span className="payment-spinner" />
        ) : (
          <span className="payment-dot" />
        )}
      </span>
      <p className="payment-notice-text">{notice.text}</p>
      {notice.kind !== "working" && (
        <button type="button" onClick={() => setNotice(null)} className="payment-notice-close" aria-label="Dismiss">
          <CloseIcon width={16} height={16} />
        </button>
      )}
    </aside>
  );
}
