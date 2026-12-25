import type { Lang } from "./runner";

/** Names for people. Kept apart from the client code, so pages built on the server can use them too. */
export const LANG_NAMES: Record<Lang, string> = { python: "Python", javascript: "JavaScript", sql: "SQL" };
