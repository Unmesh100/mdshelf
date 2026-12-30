/**
 * Further reading: the best things elsewhere on what a page is about, each with a line saying what is
 * waiting there. They are chosen by hand and kept in links/, one file for each book and room; see
 * scripts/reading.mjs for finding and checking them.
 *
 * A page is named by its address without the outer slashes, such as systems-at-scale/04-caching-with-care.
 */
import bench from "./links/bench.json";
import board from "./links/board.json";
import generative from "./links/generative-systems.json";
import lab from "./links/lab.json";
import learning from "./links/learning-systems.json";
import objects from "./links/objects-with-purpose.json";
import patterns from "./links/problem-patterns.json";
import apps from "./links/pocket-apps.json";
import systems from "./links/systems-at-scale.json";
import { siteOf } from "./sites";
import topics from "./topics.json";

const KINDS = {
  story: "Story",
  paper: "Paper",
  essay: "Essay",
  guide: "Guide",
  docs: "Documentation",
  course: "Course notes",
  book: "Book",
  demo: "Interactive piece",
  talk: "Talk",
  code: "Code",
} as const;

type Entry = {
  url: string;
  title: string;
  by?: string;
  year?: number;
  kind: string;
  /** What the reader finds there, in our own words. */
  note: string;
  /** The name of the site. Only for one that is not in trusted.json. */
  site?: string;
};

export type Reading = { url: string; title: string; note: string; /** "Paper by A and B, USENIX, 2013". */ source: string };

const pages: Record<string, Entry[]> = { ...patterns, ...systems, ...objects, ...learning, ...generative, ...apps, ...lab, ...bench, ...board };

function checked(page: string, { url, title, by, year, kind, note, site }: Entry): Reading {
  const wrong = (what: string) => new Error(`Further reading for ${page}: ${what} (${url})`);
  if (!Object.hasOwn(topics, page)) throw wrong("topics.json has no such page");
  if (!url.startsWith("https://")) throw wrong("the address has to start with https://");
  if (!Object.hasOwn(KINDS, kind)) throw wrong(`"${kind}" is not a kind of reading`);
  const from = site ?? siteOf(url)?.name;
  if (!from) throw wrong("the site is not in trusted.json, so the link has to name it");
  // "Guide by Sam Rose, 2023", not "Guide by Sam Rose, Sam Rose, 2023".
  const place = by && from.includes(by) ? [] : [from];
  return { url, title, note, source: [`${KINDS[kind as keyof typeof KINDS]}${by ? ` by ${by}` : ""}`, ...place, ...(year ? [year] : [])].join(", ") };
}

const ready = new Map(Object.entries(pages).map(([page, entries]) => [page, entries.map((entry) => checked(page, entry))]));

/** What to read after a page. A new page fails the build until topics.json says what it is about, which the desk needs as well. */
export function readingFor(page: string): Reading[] {
  if (!Object.hasOwn(topics, page)) throw new Error(`lib/reading/topics.json has no line for ${page}`);
  return ready.get(page) ?? [];
}
