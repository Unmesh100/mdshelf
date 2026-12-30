"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

/** In the header: "Sign in" for a visitor, and their own name, leading to their account, once signed in. */
export function AccountButton() {
  const { signedIn, account } = useAuth();
  const first = account?.name?.split(/\s+/)[0];
  return (
    <Link
      href={signedIn ? "/me/#account" : "/login/"}
      className="icon-btn !w-auto max-w-[9rem] px-2.5 text-[0.9375rem] font-semibold max-sm:hidden"
      aria-label={signedIn ? `Your account${account ? `, ${account.email}` : ""}` : undefined}
    >
      <span className="truncate">{signedIn ? (first ?? "Account") : "Sign in"}</span>
    </Link>
  );
}

/** In the menu, where there is room for both ways in and for the way out. */
export function AccountLinks({ onNavigate }: { onNavigate: () => void }) {
  const { signedIn } = useAuth();
  return signedIn ? (
    <li>
      <Link href="/me/#account" onClick={onNavigate} className="link">
        Your account
      </Link>
    </li>
  ) : (
    <>
      <li>
        <Link href="/login/" onClick={onNavigate} className="link">
          Sign in
        </Link>
      </li>
      <li>
        <Link href="/signup/" onClick={onNavigate} className="link">
          Create an account
        </Link>
      </li>
    </>
  );
}
