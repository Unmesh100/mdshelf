"use client";

/**
 * Buying the plan with Dodo Payments. The account service makes the checkout
 * session and confirms the payment with Dodo; this file asks for that session,
 * sends the browser to Dodo's hosted checkout, and verifies the return.
 * Payment details are typed into Dodo's page and never reach this site.
 */
import { asMe, rememberAccount, type Account } from "./auth";

/** A checkout session made by the account service. `checkoutUrl` is on Dodo Payments. */
type Order = {
  orderId: string;
  sessionId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
};

/**
 * Start paying: ask the account service for a fresh Dodo Payments checkout
 * session, then send this window there. Dodo sends the browser back to the
 * site with ?payment_id=… when the checkout is done or cancelled.
 */
export async function pay(): Promise<void> {
  const order = await asMe<Order>("/billing/order", { method: "POST" });
  if (!order.checkoutUrl) throw new Error("The payment service did not return a checkout page. Try again in a moment.");
  window.location.assign(order.checkoutUrl);
}

/**
 * After Dodo sends the browser back, ask the account service to check the
 * payment with Dodo and give the plan, then refresh the account kept here.
 */
export async function verifyPayment(paymentId: string): Promise<Account> {
  const { user } = await asMe<{ user: Account }>("/billing/verify", { method: "POST", body: { payment_id: paymentId } });
  rememberAccount(user);
  return user;
}
