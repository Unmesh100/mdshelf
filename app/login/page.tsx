import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { AuthPage } from "@/components/auth/AuthPage";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your mdshelf account with Google or your email address.",
  robots: { index: false },
};

export default function Login() {
  return (
    <AuthPage title="Sign in" lead="Sign in to open the books and rooms your plan covers. Your progress stays in this browser, as it always has.">
      <AuthForm mode="login" />
    </AuthPage>
  );
}
