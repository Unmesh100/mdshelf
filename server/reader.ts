import { createHash } from "node:crypto";
import { API_URL } from "../lib/site";
import { Refusal } from "./refusal";

export const hash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 32);

const REMEMBER = 5 * 60_000;
/** The account service sleeps when nobody has used it for a while, and needs about fifteen seconds to wake. */
const WAKING = 25_000;
const known = new Map<string, { reader: string; until: number }>();

/**
 * Who is asking, as a name that says nothing about them. The account service decides whether the token
 * is good and the plan is paid; its answer is kept for five minutes so that a run of questions asks it once.
 */
export async function readerOf(request: Request): Promise<string> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) throw new Refusal(401, "Sign in to ask the desk.");
  const key = hash(token);
  const seen = known.get(key);
  if (seen && seen.until > Date.now()) return seen.reader;

  let res: Response;
  try {
    res = await fetch(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(WAKING) });
  } catch {
    throw new Refusal(503, "Your account could not be checked just now. Try again in a moment.");
  }
  // The browser takes a 401 as the sign to renew its token and ask once more, so nothing else may answer with one.
  if (res.status === 401) throw new Refusal(401, "You have been signed out. Sign in again.");
  const user = res.ok ? ((await res.json().catch(() => null)) as { user?: { id?: string; isPaid?: boolean } } | null)?.user : null;
  if (!user?.id) throw new Refusal(503, "Your account could not be checked just now. Try again in a moment.");
  if (user.isPaid !== true) throw new Refusal(403, "The desk is part of the plan.");

  if (known.size > 500) known.clear();
  const reader = hash(user.id);
  known.set(key, { reader, until: Date.now() + REMEMBER });
  return reader;
}
