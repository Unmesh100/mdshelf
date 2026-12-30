import type { Metadata } from "next";
import { AuthCallback } from "@/components/auth/AuthCallback";
import { AuthPage } from "@/components/auth/AuthPage";

export const metadata: Metadata = {
  title: "Signing in",
  robots: { index: false },
  // Tokens pass through this page's address: never hand that address to another site.
  referrer: "no-referrer",
};

export default function Callback() {
  return (
    <AuthPage title="Signing in" lead="This takes a moment.">
      <AuthCallback />
    </AuthPage>
  );
}
