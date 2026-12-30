"use client";

/**
 * Buying the plan with Razorpay. The account service makes the order and
 * decides whether a payment counts; this file only opens Razorpay's own
 * checkout window and passes its answer back. Card and UPI details are typed
 * into Razorpay's window and never reach this site.
 */
import { asMe, loadAccount, type Account } from "./auth";

type Order = {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  name: string;
  description: string;
  prefill: { email: string; name: string };
};

/** What Razorpay's checkout hands back after a payment; the service checks the signature. */
type Paid = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };

type Checkout = { open: () => void; on: (event: "payment.failed", fn: (r: { error?: { description?: string } }) => void) => void };
type CheckoutOptions = {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { email: string; name: string };
  handler: (r: Paid) => void;
  modal: { ondismiss: () => void };
};
declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => Checkout;
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
let loading: Promise<void> | null = null;

/** Razorpay's checkout script, fetched the first time someone presses Pay and not before. */
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.onload = () => resolve();
    s.onerror = () => {
      s.remove();
      loading = null;
      reject(new Error("Razorpay could not be loaded. Check your connection, or an ad blocker, and try again."));
    };
    document.head.append(s);
  });
  return loading;
}

/**
 * Take someone through paying. Resolves with "paid" once the service has
 * confirmed the payment and the account in this browser is up to date, or with
 * "closed" when they shut the window without paying. Throws a readable Error otherwise.
 */
export async function pay(): Promise<"paid" | "closed"> {
  const [order] = await Promise.all([asMe<Order>("/billing/order", { method: "POST" }), loadCheckout()]);
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Razorpay could not be loaded. Try again.");

  return new Promise<"paid" | "closed">((resolve, reject) => {
    let confirming = false;
    const checkout = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: order.name,
      description: order.description,
      prefill: order.prefill,
      handler: (result) => {
        confirming = true;
        asMe<{ user: Account }>("/billing/verify", { method: "POST", body: result })
          .then(() => loadAccount())
          .then(() => resolve("paid"), reject);
      },
      // Also runs as the window closes after a payment, which is not a cancellation.
      modal: { ondismiss: () => void (confirming || resolve("closed")) },
    });
    // A failed attempt is shown, with a way to try again, inside Razorpay's own window.
    checkout.open();
  });
}
