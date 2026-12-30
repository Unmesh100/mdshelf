import type ContextDev from "context.dev";
import reference from "../lib/reading/reference.json";
import { bare, clean, escaped, plain, searchSites, siteOf, subjectsOf, tidy, titled, trusted, type Found } from "../lib/reading/sites";
import topics from "../lib/reading/topics.json";
import { Refusal } from "./refusal";

/** What a question may use while it is being answered. */
export type Call = { client: ContextDev; spend: (credits: number) => void; signal: AbortSignal };

/** One kind of question the desk answers. */
export type Ask<Input, Reply> = {
  /** Checks what came in and gives it one shape, so that the same question is recognised the next time. */
  read: (body: Record<string, unknown>) => Input;
  /** The most it can cost, in context.dev credits. Held back before it runs and put right afterwards. */
  credits: number;
  /** How many days a reply is kept for the next reader who asks the same. */
  days: (reply: Reply) => number;
  run: (input: Input, call: Call) => Promise<Reply>;
};

type Priced = { key_metadata?: { credits_consumed: number } };
const paid = <T extends Priced>(call: Call, answer: T): T => (call.spend(answer.key_metadata?.credits_consumed ?? 0), answer);

const tags = (ask: string) => ["mdshelf", "desk", ask];

/** Spaces and hyphens as they are typed, rather than the no-break kinds models like, and 1,024 where they put a space in it. */
const typed = (text: string) =>
  text
    .replace(/(\d)[\u00a0\u202f](?=\d{3}(?!\d))/g, "$1,")
    .replace(/\s+/g, " ")
    .replace(/\u2011/g, "-")
    .trim();

function words(value: unknown, { least, most, short }: { least: number; most: number; short: string }): string {
  const text = typeof value === "string" ? typed(value) : "";
  if (text.length < least) throw new Refusal(400, short);
  if (text.length > most) throw new Refusal(400, `That is too long for the desk. Keep it under ${most} characters.`);
  return text;
}

function pageRef(value: unknown): string {
  if (typeof value !== "string" || !Object.hasOwn(topics, value)) throw new Refusal(400, "The desk does not know that page.");
  return value;
}

/* ------------------------------------------------------------------- search */

export type SearchReply = { found: Found[] };

/** Pages about a subject, from the sites in trusted.json only: the open web answers most of these with adverts. */
export const search: Ask<{ query: string }, SearchReply> = {
  read: (body) => ({ query: words(body.query, { least: 2, most: 200, short: "Type at least two letters to look something up." }) }),
  credits: 2,
  days: ({ found }) => (found.length ? 7 : 1),
  async run({ query }, { client, spend, signal }) {
    // The list holds whole universities, where "lease" is something a tenant signs. The last words settle which kind is meant.
    const found = await searchSites(client, [`${query} in software systems`], { tags: tags("search"), spend, signal });
    return { found: found.slice(0, 10) };
  },
};

/* ------------------------------------------------------------------- answer */

export type AnswerReply = {
  /** Each sentence with the page it comes from, counting from 0 in `pages`. None when the sites do not say. */
  sentences: { text: string; page: number }[];
  pages: Omit<Found, "passage">[];
  /** Other pages on the same question. */
  more: Omit<Found, "passage">[];
};

/** Which sites an answer may be written from: up to the twenty the API allows, taken in turn when a page has several subjects. */
function sourcesFor(page: string): string[] {
  const lists = subjectsOf(page).map((subject) => (reference as Record<string, string[]>)[subject]);
  const inTurn = Array.from({ length: 20 }, (_, i) => lists.map((list) => list[i])).flat();
  return [...new Set(inTurn.filter(Boolean))].slice(0, 20);
}

const titleOf = (page: string) => page.split("/").pop()!.replace(/^\d+-/, "").replaceAll("-", " ");

const SHAPE = { covered: true, sentences: [{ text: "One plain sentence.", page_url: "https://example.com/page", page_title: "Title of that page" }] };
type Shape = { covered?: boolean | null; sentences?: ({ text?: string | null; page_url?: string | null; page_title?: string | null } | null)[] | null };

/** A short answer to a question about one of our pages, with the source of every sentence. */
export const answer: Ask<{ page: string; question: string }, AnswerReply> = {
  read: (body) => ({
    page: pageRef(body.page),
    question: words(body.question, { least: 8, most: 300, short: "Ask it as a whole question, so the desk knows what to look for." }),
  }),
  credits: 12,
  days: ({ sentences }) => (sentences.length ? 30 : 1),
  async run({ page, question }, call) {
    const task = [
      `A software engineer has just read about "${titleOf(page)}" and asks the question between the marks.`,
      `<question>${question.replace(/[<>]/g, " ")}</question>`,
      "Answer from the allowed sources only, in two to five short, plain sentences written for a working engineer. Give the direct answer first, then what it depends on. After each sentence name the page that supports it.",
      "Use more than one page where they add something. If the sources do not answer the question, or it is not about building software, set covered to false and leave sentences empty.",
    ].join("\n\n");
    const [reply, others] = await Promise.all([
      call.client.web.answers(
        { mode: "fast", task, json_format: SHAPE, controls: { sources: sourcesFor(page) }, timeoutOpts: { milliseconds: 28_000, behavior: "return-partial" }, tags: tags("answer") },
        { signal: call.signal, maxRetries: 0 },
      ),
      searchSites(call.client, [`${question} (${titleOf(page)})`], { subjects: subjectsOf(page), tags: tags("answer"), spend: call.spend, signal: call.signal }),
    ]);
    const { json_content, sources, partial } = paid(call, reply);
    const { covered, sentences: said } = json_content as Shape;

    // A sentence counts only if the page it names was really read, and is on a site we trust.
    const read = new Set(sources.filter((url) => URL.canParse(url)).map(plain));
    const pages: AnswerReply["pages"] = [];
    const sentences: AnswerReply["sentences"] = [];
    for (const line of (covered !== false && said) || []) {
      if (!line?.text || !line.page_url || !URL.canParse(line.page_url) || !read.has(plain(line.page_url))) continue;
      const site = siteOf(line.page_url);
      if (!site) continue;
      let at = pages.findIndex((p) => plain(p.url) === plain(line.page_url!));
      if (at < 0) at = pages.push({ url: clean(line.page_url), title: bare(typed(line.page_title ?? ""), site.name) || site.name, site: site.name }) - 1;
      sentences.push({ text: typed(line.text), page: at });
    }
    if (partial && !sentences.length) throw new Refusal(504, "That took too long to look up. Try again, or ask something narrower.");

    const used = new Set(pages.map((p) => plain(p.url)));
    const more = others.filter((o) => !used.has(plain(o.url))).slice(0, sentences.length ? 3 : 5);
    return { sentences, pages, more: more.map(({ url, title, site }) => ({ url, title, site })) };
  },
};

/* --------------------------------------------------------------------- page */

export type PageReply = { url: string; title: string; site: string; text: string; cut: boolean };

const LONGEST = 24_000;

/** The words of one page on a trusted site, for the AI helper to read. */
export const page: Ask<{ url: string }, PageReply> = {
  read(body) {
    const url = typeof body.url === "string" && URL.canParse(body.url) ? clean(body.url) : "";
    if (!/^https?:/.test(url) || !siteOf(url)) throw new Refusal(400, "The desk only opens pages on the sites it trusts.");
    return { url };
  },
  credits: 1,
  days: () => 7,
  async run({ url }, call) {
    const got = paid(
      call,
      await call.client.web.scrape(
        { url, formats: { markdown: true }, sharedParams: { mainContentOnly: true }, maxAgeMs: 2_592_000_000, timeoutOpts: { milliseconds: 25_000, behavior: "fail" }, tags: tags("page") },
        { signal: call.signal },
      ),
    );
    const text = got.markdown.success ? got.markdown.data : null;
    if (!text) throw new Refusal(502, "That page could not be opened.");
    // A page may send its visitors on, but not to a site that is not on the list.
    if (!siteOf(got.url)) throw new Refusal(502, "That page leads to a site the desk does not know.");
    const site = siteOf(url)!.name;
    // A PDF seldom says what it is called, but its first heading does.
    const title = bare(tidy(got.metadata.title || (/^#{1,2} .+$/m.exec(text)?.[0] ?? "")), site) || site;
    // Under the address that was asked for: a page that has moved is still the one a search found.
    return { url, title, site, text: text.slice(0, LONGEST), cut: text.length > LONGEST };
  },
};

/* ------------------------------------------------------------------ company */

export type CompanyReply = {
  domain: string;
  name: string;
  /** What it does, in a sentence or two, as context.dev sums it up. */
  about: string;
  /** Its own colour as #rrggbb, when it has one that is a colour rather than black, white or grey. */
  colour: string | null;
  fields: string[];
  careers: string | null;
  /** What its engineers have written, newest and closest first as the search gave them. */
  posts: { url: string; title: string; site: string; about: string }[];
};

const ADDRESS = /^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#].*)?$/i;

/** How far a colour is from grey, from 0 to 1. */
function strength(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** Sites many people write on, where the first part of the path says who. */
const SHARED = /^(medium\.com|dev\.to)$/;
/** Sites that give each writer an address of their own, where the first part of it says who. */
const LENT = /\.(github\.io|medium\.com|substack\.com|hashnode\.dev)$/;

/** Whether the company itself publishes a page, going by its address: far more people write about a company than for it. */
function theirs({ hostname, pathname }: URL, domain: string): boolean {
  const host = hostname.replace(/^www\./, "");
  if (host === domain || host.endsWith(`.${domain}`)) return true;
  const name = escaped(domain.split(".")[0]);
  if (SHARED.test(host)) return new RegExp(`^/${name}(-[a-z-]+)?/`).test(pathname);
  const labels = host.split(".");
  return new RegExp(`^${name}-?(eng|engineering|tech|techblog|blog|labs?|hq|dev|developers?|ai|io|inc)?$`).test(LENT.test(host) ? labels[0] : labels.at(-2)!);
}

const CRAFT = /architect|scal(e|ing)|latenc|throughput|databas|postgres|mysql|\bquer(y|ies)\b|schema|data (model|lake|platform|pipeline)|cache|caching|kafka|kubernetes|infrastruct|microservice|monolith|migrat|\bservers?\b|outage|incident|reliab|fault|consensus|algorithm|pipeline|continuous integration|distributed|machine learning|recommend|real-time|open[- ]sourc|\bAPIs?\b|\bLLMs?\b|observab|\btracing\b|deploy|\bevent[- ]driven/gi;
/** Engineers telling how something of theirs was made. */
const TOLD = /\b(how|why) (we|our)\b|\bwe\b[^.!?]{0,40}\b(re)?(built|build|wrote|write|designed|moved|migrated|replaced|trained|scaled|decided|managed|think|used?)\b/i;
/** News of a product, which a company's main blog is full of. */
const NEWS = /^(announcing|introducing|meet|now available|what(’|')?s new)\b/i;
/** A part of an address that names the engineers' corner: "engineering", "tech-blog". A longer one is the title of something. */
const WORKSHOP = /^([a-z]+-)?(eng|engineering|tech|techblog|technology|developers?|dev|code|labs?|research|ai|architecture)(-[a-z]+)?$/i;
const BLOG = /^(blogs?|posts?|stories|articles?|newsroom)$/i;
/** Lists of posts, jobs, people, reports and answers to customers, rather than something an engineer wrote. */
const NOT_A_POST = /^(support|help|docs|status|community|investors?)\.|\/(tags?|tagged|topics?|subpage|category|categories|authors?|archive|latest|page|careers?|jobs?|about|search|events?|press|legal|uncategorized|[a-z-]*life-at[a-z-]*|people|culture)(\/|$)|\.pdf$/i;
/** The blog itself or a list from it, by its own name: "Stripe Engineering Blog", "Tag: Infrastructure". */
const FRONT_PAGE = /\b(blog|engineering at \w+)$|^\S+ (engineering|tech|technology)$|^(tag|topic|category|author|archive)s?:/i;
const OLD = 8;

/** The title of a post without the name of the blog behind it. */
const headline = (title: string, company: string) =>
  titled(title.split(new RegExp(` \\| | [-–—] (?=[^-–—]*(?:blog|engineering|tech|medium|${escaped(company)})[^-–—]*$)`, "i"))[0]);

/** Its first two sentences. The rest of a company's description of itself is an advert. */
const inShort = (text: string) => /^.{60,}?[.!?](?=\s)(?:\s.{20,220}?[.!?](?=\s|$))?/.exec(text)?.[0] ?? text;

/** What Medium prints around a post, which the search takes for the post. */
const FURNITURE = /\s*(Press enter or|Follow\. Responses|Responses \(\d|To respond to this story|\d+ min read).*$/;

/** The first words of a post as the search gives them: often cut off at one end or both. */
function opening(text: string): string {
  const all = tidy(text).replace(FURNITURE, "").replace(/\s*(\.{3}|…)\s*$/, " …");
  const whole = all.endsWith(" …") ? (/^.{50,}[.!?](?=\s)/.exec(all)?.[0] ?? all.replace(" …", "…")) : all;
  return /^[a-z]/.test(whole) ? `…${whole}` : whole;
}

/** What a company does and what its engineers write about, for someone preparing to talk to them. */
export const company: Ask<{ who: string }, CompanyReply> = {
  read(body) {
    const who = words(body.who, { least: 2, most: 80, short: "Type a company's name or its address, such as stripe.com." });
    const host = ADDRESS.exec(who)?.[1].toLowerCase().replace(/^www\./, "");
    return { who: host ?? who.toLowerCase() };
  },
  credits: 18,
  days: ({ posts }) => (posts.length ? 14 : 3),
  async run({ who }, call) {
    const label = tags("company");
    const wait = { timeoutOpts: { milliseconds: 20_000 }, tags: label };
    const { brand } = paid(call, await call.client.brand.lookup(ADDRESS.test(who) ? { type: "by_domain", domain: who, ...wait } : { type: "by_name", name: who, ...wait }, { signal: call.signal }));
    if (!brand?.domain || !brand.name || brand.is_nsfw) throw new Refusal(404, "The desk could not find that company. Try its web address.");
    const { domain, name } = brand;

    const look = async (query: string, domains?: string[]) => {
      const { results } = paid(call, await call.client.search({ query, index: { id: "web", languages: ["en"], ...(domains ? { includeDomains: domains } : {}) }, limit: 20, tags: label }, { signal: call.signal }));
      return results.filter((r) => URL.canParse(r.url)).map((r) => ({ ...r, at: new URL(r.url) }));
    };
    const [own, open] = await Promise.all([look("engineering blog: how we built and scaled our systems", [domain]), look(`${name} engineering blog how we built our system`)]);

    // Engineers often write at an address of their own. Whatever the open search turned up of theirs is asked again by itself.
    const known = trusted.filter((site) => new RegExp(`\\b${escaped(name)}\\b`, "i").test(site.name)).map((site) => site.domain);
    const isKnown = (host: string) => known.some((d) => host === d || host.endsWith(`.${d}`));
    const away = open.filter(({ at }) => theirs(at, domain) && !isKnown(at.hostname) && !`.${at.hostname}`.endsWith(`.${domain}`)).map(({ at }) => at.hostname);
    const homes = known.length || away.length ? [...new Set([...known, ...away])].slice(0, 5) : [domain];
    const deeper = await Promise.all([look(`${name} engineering: scaling, databases, reliability and incidents`, homes), look(`${name} engineering: machine learning, search, payments, mobile and real-time systems`, homes)]);
    // "How Figma's multiplayer works", though not "How Notion uses Notion".
    const theirOwn = new RegExp(`\\b(how|why) ${escaped(name)}\\b(?! uses ${escaped(name)})`, "i");
    const told = (title: string, slug: string, about: string) => {
      const craft = (text: string) => new Set(text.toLowerCase().match(CRAFT)).size;
      return craft(`${title} ${slug.replaceAll("-", " ")}`) > 0 || TOLD.test(title) || theirOwn.test(title) || TOLD.test(about) || craft(about) > 1;
    };

    const posts = new Map<string, CompanyReply["posts"][number]>();
    for (const { at, ...hit } of [...deeper.flat(), ...open, ...own]) {
      const host = at.hostname.replace(/^www\./, "");
      if (NOT_A_POST.test(at.hostname + at.pathname) || (!isKnown(at.hostname) && !theirs(at, domain))) continue;
      const year = Number(/\/(20\d\d)\//.exec(at.pathname)?.[1] ?? Infinity);
      if (year < new Date().getFullYear() - OLD) continue;
      const parts = at.pathname.split("/").filter(Boolean);
      const slug = parts.pop()?.toLowerCase() ?? "";
      const title = headline(hit.title, name);
      if (slug.length < 8 || slug.startsWith("@") || title.length < 12 || FRONT_PAGE.test(title)) continue;
      // Their main site is also the shop window: a page there has to sit with the engineers, or in a blog and sound like one of them.
      const main = host === domain || host.endsWith(`.${domain}`);
      const place = [...host.split("."), ...parts];
      if (main && !place.some((part) => WORKSHOP.test(part)) && (!place.some((part) => BLOG.test(part)) || NEWS.test(title) || !told(title, slug, hit.description ?? ""))) continue;
      // The same post can live at two addresses, and long titles come cut short.
      const same = title.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40);
      if ([...posts.values()].some((post) => post.title.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 40) === same)) continue;
      if (!posts.has(slug)) posts.set(slug, { url: clean(hit.url), title, site: SHARED.test(host) ? `${host}/${parts[0]}` : host, about: opening(hit.description ?? "") });
    }

    // #0000ee is how a browser paints a link nobody has styled, not a colour anyone chose.
    const colours = [brand.colors?.primary, ...(brand.colors?.palette ?? []).map((c) => c.hex)].filter((c): c is string => /^#(?!0000ee)[0-9a-f]{6}$/i.test(c ?? ""));
    return {
      domain,
      name,
      about: inShort(typed(brand.description ?? brand.slogan ?? "")),
      colour: colours.find((c) => strength(c) > 0.25)?.toLowerCase() ?? null,
      fields: [...new Set((brand.industries ?? []).map((i) => i.subindustry ?? i.industry))].slice(0, 4),
      careers: brand.links?.careers ?? null,
      posts: [...posts.values()].slice(0, 24),
    };
  },
};

export const asks = { search, answer, page, company };
