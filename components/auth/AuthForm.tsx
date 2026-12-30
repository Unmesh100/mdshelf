"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { logIn, signUp, useAuth } from "@/lib/auth";
import { API_URL } from "@/lib/site";

/** Where someone lands once they are signed in. */
export const AFTER_SIGN_IN = "/";

/** The sign-in and sign-up form: an email address and a password, or Google. */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { signedIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const signup = mode === "signup";

  useEffect(() => {
    // The account service sends people back here when Google sign-in did not finish.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    if (new URLSearchParams(location.search).get("error") === "google") setError("Signing in with Google did not finish. Try again, or use your email address.");
  }, []);

  useEffect(() => {
    if (signedIn) router.replace(AFTER_SIGN_IN);
  }, [signedIn, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (signup) {
        if ((await signUp(email, password, name.trim() || undefined)) === "confirm") setSentTo(email.trim());
      } else {
        await logIn(email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <div role="status">
        <h2 className="head text-xl">Check your email</h2>
        <p className="mt-3 text-lg text-fg-muted">
          We sent a link to <span className="text-fg">{sentTo}</span>. Open it to finish making your account. If an account with this address already exists, no email is sent:{" "}
          <Link href="/login/" className="link text-fg">
            sign in
          </Link>{" "}
          instead.
        </p>
      </div>
    );
  }

  return (
    <div>
      <a href={`${API_URL}/auth/google`} className="btn w-full">
        Continue with Google
      </a>
      <p className="my-6 flex items-center gap-4 text-[0.9375rem] text-fg-subtle" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        or with your email
        <span className="h-px flex-1 bg-line" />
      </p>
      <form onSubmit={submit} className="space-y-4" aria-describedby={error ? "auth-error" : undefined}>
        {signup && (
          <label className="block">
            <span className="font-semibold">
              Name <span className="font-normal text-fg-subtle">(optional)</span>
            </span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} className="field mt-2 h-12 px-4" />
          </label>
        )}
        <label className="block">
          <span className="font-semibold">Email address</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" spellCheck={false} className="field mt-2 h-12 px-4" />
        </label>
        <label className="block">
          <span className="font-semibold">Password</span>
          <input
            type="password"
            required
            minLength={signup ? 8 : undefined}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signup ? "new-password" : "current-password"}
            className="field mt-2 h-12 px-4"
          />
          {signup && <span className="mt-1.5 block text-[0.9375rem] text-fg-subtle">At least 8 characters.</span>}
        </label>
        {error && (
          <p id="auth-error" role="alert" className="text-bad">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-ink w-full disabled:pointer-events-none disabled:opacity-45">
          {busy ? "One moment…" : signup ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-6 text-fg-muted">
        {signup ? "Already have an account? " : "No account yet? "}
        <Link href={signup ? "/login/" : "/signup/"} className="link text-fg">
          {signup ? "Sign in" : "Create one"}
        </Link>
      </p>
    </div>
  );
}
