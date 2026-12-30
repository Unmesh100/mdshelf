/**
 * Which pages anyone may open. Everything else (the books and the four rooms)
 * needs an account with the paid plan.
 *
 * The lock is kept by the browser: this is a site of static files, so it stops
 * a visitor and not someone determined. Whether an account is paid is decided
 * by the account service alone.
 *
 * Open: the home page, signing in, the account page and the plan's own page.
 * The pattern is also run, as text, by the script in app/layout.tsx that
 * decides before the first paint, so keep it free of flags and lookbehinds.
 */
export const OPEN_PATHS = /^\/(?:$|(?:login|signup|auth|me|pricing)(?:\/|$))/;

export const isOpenPath = (pathname: string) => OPEN_PATHS.test(pathname);

/** Where the browser keeps the account (see lib/auth.ts). The early script reads these too. */
export const ACCOUNT_KEYS = { tokens: "account-session", account: "account-user" } as const;
