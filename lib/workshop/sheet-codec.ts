/** Sheet shapes and sheet links, safe to use in the browser (no file system imports). */
import { decodeJson, encodeJson } from "./share";
import type { Difficulty } from "./types";

export type SheetSection = { title: string; problems: string[] };
export type ProblemSummary = { id: string; title: string; pattern: string; patternTitle: string; difficulty: Difficulty };

/** A sheet in a link: base64url of compact JSON, kept in the #hash so it never reaches a server. */
export type SharedSheet = { t: string; p: string[] };

export const encodeSheet = (s: SharedSheet): string => encodeJson(s);

export function decodeSheet(code: string): SharedSheet | null {
  const s = decodeJson<SharedSheet>(code);
  if (typeof s?.t !== "string" || !Array.isArray(s.p) || !s.p.every((x) => typeof x === "string")) return null;
  return { t: s.t.slice(0, 120), p: s.p.slice(0, 300) };
}
