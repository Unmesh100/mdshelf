/**
 * The sites this project sends people to (trusted.json) and how to search them with context.dev.
 *
 * Shared by the desk (server/), the further reading (index.ts) and scripts/reading.mjs. That script
 * runs this file as it stands, so keep to types Node can strip and import no TypeScript from here.
 */
import type ContextDev from "context.dev";
import about from "./subjects.json" with { type: "json" };
import sites from "./trusted.json" with { type: "json" };

/** `large` marks the libraries (arXiv, AWS, Wikipedia…) that would crowd every small site out of one search. */
export type Site = { domain: string; name: string; subjects: string[]; large?: boolean };
export type Found = { url: string; title: string; site: string; passage: string };

export const trusted: Site[] = sites;

const on = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** The trusted site an address belongs to, if it belongs to one. */
export function siteOf(url: string): Site | undefined {
  const host = new URL(url).hostname;
  return trusted.find((site) => on(host, site.domain));
}

/**
 * What a page is about, in the words trusted.json uses. A page is named by its address without the
 * outer slashes, and the most exact entry wins: board/what-to-play-next before board.
 */
export function subjectsOf(page: string): string[] {
  const all: Record<string, string[]> = about;
  const key = Object.keys(all)
    .filter((k) => page === k || page.startsWith(`${k}/`))
    .sort((a, b) => b.length - a.length)[0];
  if (!key) throw new Error(`subjects.json says nothing about ${page}`);
  return all[key];
}

/** The address to show: no tracking, language or fragment, and the abstract of an arXiv paper rather than its file. */
export function clean(address: string): string {
  const url = new URL(address);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|ref$|source$|gclid|fbclid|gi$|hl$)/.test(key)) url.searchParams.delete(key);
  if (url.hostname === "arxiv.org") url.pathname = url.pathname.replace(/^\/(pdf|html)\/([^/]+?)(v\d+)?(\.pdf)?$/, "/abs/$2");
  return url.href;
}

/** One spelling for every way of writing an address, to compare by. */
export const plain = (address: string) => clean(address).replace(/\.md$/, "").replace(/\/$/, "");

/** Forums, glossaries, lists by tag or author, job adverts and search results: ways to a page rather than a page. */
const CHATTER = /^https?:\/\/(discuss|forum|forums|community)\.|\/(glossary|tags?|category|topics?|authors?|careers?|jobs)\/|[?&](q|query|s|search)=|full[-_]proceedings|huggingface\.co\/papers(\/|$)/;
const NO_TITLE = /^(https?:|Index of \/)/;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "”", nbsp: " ", "#39": "’", "#x27": "’", "#x20": " " };

/** A passage of a page as plain words: Markdown, markup and the trails of headings ("[Page > Section]") removed. */
export const tidy = (passage: string) =>
  passage
    .replace(/<!--[\s\S]*?-->|<[^>]+>/g, " ")
    .replace(/\[[^\]\n]* > [^\]\n]*\](?!\()/g, " ")
    .replace(/&(#?\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\[[^\]]*\]\s*/, "")
    .replace(/\\?\[\d+\\?\]/g, "")
    .replace(/^\s*(#{1,6}|[-*+>]|\d+\.)\s+/gm, "")
    .replace(/^[\s|:-]*$/gm, "")
    .replace(/\*\*|__|`+|\\(?=[[\]*_])/g, "")
    .replace(/[\u00a0\u202f]/g, " ")
    .replace(/\u2011/g, "-")
    .replace(/\s+/g, " ")
    .replace(/ ([.,])(?=\s|$)/g, "$1")
    // Words a PDF broke at the end of a line, and the authors and citations a scholar's index puts first.
    .replace(/([a-z])- (?!(?:and|or|to)\b)([a-z])/g, "$1$2")
    .replace(/^by [^—]{3,90} — /, "")
    .replace(/^[\s….,;:)]+/, "")
    .replace(/[\s(,;:–-]*(?:\.{3}|…)\s*$/, "…")
    .trim();

/** A page's title as a search gives it, with a clean end where it was cut short. */
export function titled(title: string): string {
  const whole = tidy(title).replace(/^[([]PDF[)\]] /, "");
  if (!/(\.{3}|…)$/.test(whole)) return whole;
  const kept = whole.replace(/[\s,:;.…-]+$/, "").replace(/\s+(\S{1,2}|with|and|for|the|from|into|that)$/i, "");
  return `${kept.replace(/[\s,:;(–-]+$/, "")}…`;
}

/** Text to be found as it is written, inside a pattern. */
export const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The name of a blog at the end of a title: "- Marc's Blog", "| AWS Architecture Blog". */
const BLOG_NAME = /\s+[|·•–—-]\s+(?:(?!\s[|·•–—-]\s).){0,40}\bblog$/i;

/** A title without the name of its site before or after it, since the site is always named beside it. */
export function bare(title: string, site: string): string {
  const name = `${escaped(site)}(?: (?:docs|documentation|wiki|blog|engineering|engineering blog))?`;
  return title.replace(new RegExp(`^${name}\\s+[|·•–—-]\\s+`, "i"), "").replace(new RegExp(`\\s+[|·•–—-]\\s+${name}$`, "i"), "").replace(BLOG_NAME, "") || title;
}

const EACH = 10;

type SearchOptions = {
  /** Only sites about these. Every trusted site when left out. */
  subjects?: string[];
  /** Bring back the passages that match, up to this many characters a page. Costs as much again as the search. */
  passages?: number;
  tags: string[];
  /** Told what every call cost, in credits. */
  spend: (credits: number) => void;
  signal?: AbortSignal;
};

/**
 * Pages on the trusted sites that answer any of the queries: the best of each answer first, then the
 * second best of each, and so on.
 */
export async function searchSites(client: ContextDev, queries: string[], { subjects, passages, tags, spend, signal }: SearchOptions): Promise<Found[]> {
  const mine = subjects ? trusted.filter((site) => site.subjects.some((s) => subjects.includes(s))) : trusted;
  const groups = [mine.filter((site) => !site.large), mine.filter((site) => site.large)].filter((group) => group.length);
  const answers = await Promise.all(
    queries.flatMap((query) =>
      groups.map(async (group) => {
        const { results, key_metadata } = await client.search(
          {
            query,
            index: { id: "web", includeDomains: group.map((site) => site.domain), languages: ["en"], ...(passages ? { highlights: { maxCharacters: passages } } : {}) },
            limit: EACH,
            tags,
          },
          { signal },
        );
        spend(key_metadata?.credits_consumed ?? 0);
        return results;
      }),
    ),
  );
  const seen = new Map<string, Found>();
  const titles = new Set<string>();
  for (let rank = 0; rank < EACH; rank++) {
    for (const results of answers) {
      const hit = results[rank];
      if (!hit || !URL.canParse(hit.url) || CHATTER.test(hit.url)) continue;
      const site = siteOf(hit.url);
      const title = bare(titled(hit.title), site?.name ?? "");
      // A page named after its site is the front door. The same paper is often kept in several places.
      if (!site || !title || title === site.name || NO_TITLE.test(title) || seen.has(plain(hit.url)) || titles.has(title.toLowerCase())) continue;
      const passage = (hit.highlights?.length ? hit.highlights : [hit.description ?? ""]).map(tidy).filter(Boolean).join(" … ");
      seen.set(plain(hit.url), { url: clean(hit.url), title, site: site.name, passage });
      titles.add(title.toLowerCase());
    }
  }
  return [...seen.values()];
}
