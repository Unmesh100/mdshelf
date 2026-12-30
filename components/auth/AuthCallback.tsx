"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { acceptTokens } from "@/lib/auth";
import { AFTER_SIGN_IN } from "./AuthForm";

/**
 * The last step of signing in with Google or of opening a confirmation link.
 * The tokens arrive after the `#` of the address, which browsers never send to
 * a server; they are taken out of the address bar before anything else happens.
 */
export function AuthCallback() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const got = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname);
    const accessToken = got.get("access_token");
    const refreshToken = got.get("refresh_token");
    if (!accessToken || !refreshToken) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
      setError(got.get("error_description")?.replace(/\+/g, " ") ?? "This sign-in link is not complete, or has been used already.");
      return;
    }
    acceptTokens({ accessToken, refreshToken, expiresAt: Number(got.get("expires_at")) || null }).then(
      () => router.replace(AFTER_SIGN_IN),
      (e: unknown) => setError(e instanceof Error ? e.message : "Signing in did not finish."),
    );
  }, [router]);

  if (!error) {
    return (
      <div role="status">
        <p className="text-lg text-fg-muted">Signing you in…</p>
        <span className="auth-progress" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div role="alert">
      <p className="auth-error">{error}</p>
      <Link href="/login/" className="btn-ink mt-6 w-full">
        Back to sign in
      </Link>
    </div>
  );
}
