"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { ArrowRight, CheckIcon, EyeIcon, EyeOffIcon } from "@/components/icons";
import { logIn, signUp, useAuth } from "@/lib/auth";
import { API_URL } from "@/lib/site";

/** Where someone lands once they are signed in. */
export const AFTER_SIGN_IN = "/";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** The sign-in and sign-up form: an email address and a password, or Google. */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { signedIn } = useAuth();
  const ids = useId();
  const nameId = `${ids}-name`;
  const emailId = `${ids}-email`;
  const passwordId = `${ids}-password`;
  const hintId = `${ids}-hint`;
  const errorId = `${ids}-error`;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
        <span className="auth-sent-mark" aria-hidden="true">
          <CheckIcon width={20} height={20} />
        </span>
        <h2 className="head mt-5 text-2xl">Check your email</h2>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-fg-muted">
          We sent a link to <span className="font-semibold text-fg">{sentTo}</span>. Open it to finish making your account. If an account with this address already exists, no email is sent:{" "}
          <Link href="/login/" className="link text-fg">
            sign in
          </Link>{" "}
          instead.
        </p>
        <Link href="/login/" className="btn mt-7 w-full">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h2 className="head text-xl">{signup ? "Start your account" : "Welcome back"}</h2>
      <p className="mt-1.5 text-[0.9375rem] text-fg-muted">
        {signup ? "Free to make. Use Google or an email address." : "Use Google, or the email address you signed up with."}
      </p>
      <a href={`${API_URL}/auth/google`} className="btn auth-google mt-6 w-full">
        <GoogleMark />
        Continue with Google
      </a>
      <p className="auth-divider" aria-hidden="true">
        or with your email
      </p>
      <form onSubmit={submit} className="space-y-4">
        {signup && (
          <div>
            <label htmlFor={nameId} className="auth-label">
              Name <span className="font-normal text-fg-subtle">(optional)</span>
            </label>
            <input id={nameId} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} className="field mt-2 h-12 w-full px-4" />
          </div>
        )}
        <div>
          <label htmlFor={emailId} className="auth-label">
            Email address
          </label>
          <input id={emailId} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" spellCheck={false} className="field mt-2 h-12 w-full px-4" />
        </div>
        <div>
          <label htmlFor={passwordId} className="auth-label">
            Password
          </label>
          <div className="relative mt-2">
            <input
              id={passwordId}
              type={showPassword ? "text" : "password"}
              required
              minLength={signup ? 8 : undefined}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={signup ? "new-password" : "current-password"}
              aria-describedby={signup ? hintId : undefined}
              className="field h-12 w-full pl-4 pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="auth-eye"
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          {signup && (
            <p id={hintId} className="mt-1.5 text-[0.9375rem] text-fg-subtle">
              At least 8 characters.
            </p>
          )}
        </div>
        {error && (
          <p id={errorId} role="alert" className="auth-error">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-ink auth-submit w-full disabled:pointer-events-none disabled:opacity-45">
          {busy ? "One moment…" : signup ? "Create account" : "Sign in"}
          <ArrowRight />
        </button>
      </form>
      <p className="auth-switch">
        {signup ? "Already have an account? " : "No account yet? "}
        <Link href={signup ? "/login/" : "/signup/"} className="link font-semibold text-fg">
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}
