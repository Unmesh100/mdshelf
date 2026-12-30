import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthPage } from "@/components/auth/AuthPage";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Make an mdshelf account with Google or your email address. The account is free.",
  robots: { index: false },
};

export default function Signup() {
  return (
    <AuthPage title="Create an account" lead="Making an account is free. The books and rooms open once the account has the plan, which you can buy straight after. Your progress stays in this browser.">
      <AuthForm mode="signup" />
    </AuthPage>
  );
}
