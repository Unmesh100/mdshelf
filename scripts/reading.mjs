// Finds and checks the links under "Further reading" (lib/reading).
//
//   npm run reading                       which pages have too few links
//   npm run reading -- find <page...>     candidates for these pages, from the sites in trusted.json
//                      --ask "<query>"    with this query instead of the page's own in topics.json
//   npm run reading -- look <url...>      title, author, date and gist of a page, to write its note from
//   npm run reading -- check [page...]    opens every link and names the ones that are gone or have moved
//
// A page is named by its address on the site, such as systems-at-scale/04-caching-with-care, and
// lab/learn stands for every page under it. Add --json to find or look for the full answers.
//
// Run by hand: the site is built from lib/reading and never asks the network for it. Choosing the
// links and writing the notes stays a person's job. find and look need CONTEXT_DEV_API_KEY in
// .env.local. check uses it only for sites that turn scripts away.
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import ContextDev from "context.dev";
import { clean, plain, searchSites, subjectsOf } from "../lib/reading/sites.ts";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, "lib/reading", file), "utf8"));
const ENOUGH = 3;
const TAGS = ["mdshelf", "reading"];

if (fs.existsSync(path.join(root, ".env.local"))) process.loadEnvFile(path.join(root, ".env.local"));

const topics = read("topics.json");
const links = Object.assign({}, ...fs.readdirSync(path.join(root, "lib/reading/links")).filter((f) => /^[a-z].*\.json$/.test(f)).map((f) => read(`links/${f}`)));

let made;
/** One client, made when it is first needed: listing what is missing works without a key. */
function client() {
  if (!process.env.CONTEXT_DEV_API_KEY) throw new Error("CONTEXT_DEV_API_KEY is not set. Add it to .env.local (see .env.example).");
  return (made ??= new ContextDev({ apiKey: process.env.CONTEXT_DEV_API_KEY, timeout: 90_000, maxRetries: 3 }));
}

let spent = 0;
const spend = (credits) => (spent += credits);
const paid = (answer) => (spend(answer.key_metadata?.credits_consumed ?? 0), answer);

/** Runs the jobs a few at a time and keeps their order. */
async function pool(jobs, atOnce, run) {
  const done = new Array(jobs.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(atOnce, jobs.length) }, async () => {
      while (next < jobs.length) {
        const at = next++;
        done[at] = await run(jobs[at]);
      }
    }),
  );
  return done;
}

function pagesFor(names) {
  if (!names.length) return Object.keys(topics);
  return names.flatMap((name) => {
    const wanted = name.replace(/^\/|\/$/g, "");
    const found = Object.keys(topics).filter((page) => page === wanted || page.startsWith(`${wanted}/`));
    if (!found.length) throw new Error(`topics.json has no page called ${wanted}`);
    return found;
  });
}

const find = (page, queries = topics[page]) => searchSites(client(), queries, { subjects: subjectsOf(page), passages: 400, tags: TAGS, spend });

const FACTS = {
  type: "object",
  properties: {
    title: { type: ["string", "null"], description: "Its own title, without the name of the site" },
    author: { type: ["string", "null"], description: "Who wrote it: people's names, or the team if no person is named" },
    year: { type: ["integer", "null"], description: "The year it was first published, only if the page says so" },
    kind: { type: ["string", "null"], enum: ["paper", "story", "essay", "guide", "docs", "course", "book", "demo", "talk", "code", null] },
    gist: { type: ["string", "null"], description: "In two plain sentences: what it explains, and the most useful specific thing in it" },
  },
  required: ["title", "author", "year", "kind", "gist"],
};

/** What context.dev says went wrong with one page. Anything else that breaks stops the script. */
function reason(error) {
  if (error instanceof ContextDev.APIError) return error.error?.error_code ?? `HTTP ${error.status}`;
  throw error;
}

async function look(address) {
  const url = clean(address);
  try {
    const page = paid(
      await client().web.scrape({
        url,
        formats: { json: true },
        jsonParams: { schema: FACTS, instructions: "Use only what the page says. Leave a field null when the page does not say it." },
        sharedParams: { mainContentOnly: true },
        maxAgeMs: 2_592_000_000,
        tags: TAGS,
      }),
    );
    if (!page.json.success) return { url, error: page.json.error_code };
    const { author, publishedTime, canonicalUrl } = page.metadata;
    // Some pages name a canonical address that is out of date, so it only counts if it is another spelling of this one.
    const own = canonicalUrl && plain(canonicalUrl) === plain(page.url) ? canonicalUrl : page.url;
    return { url: clean(own), byline: author, published: publishedTime, ...page.json.data, title: page.json.data.title ?? page.metadata.title };
  } catch (error) {
    return { url, error: reason(error) };
  }
}

/** The address without its country and language: many sites send each visitor to a version of their own. */
const anywhere = (address) => plain(address).replace(/^(https?:\/\/)(?:www\.)?([^/]+)\/(?:[a-z]{2}(?:-[a-z]{2})?\/){0,2}/i, "$1$2/");
const moved = (from, to) => (anywhere(from) === anywhere(to) ? undefined : `MOVED to ${clean(to)}`);

/** What is wrong with a link, if anything. Asks the site itself first, which is free. Many turn scripts away, so context.dev then looks again. */
async function check(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "Mozilla/5.0 (compatible; link check)" } });
    await res.body?.cancel();
    if (res.ok) return moved(url, res.url);
  } catch {
    // Refused, or too slow. Ask again below.
  }
  if (!process.env.CONTEXT_DEV_API_KEY) return "REFUSED to open for a script, and there is no key to look again with";
  try {
    const page = paid(await client().web.scrape({ url, formats: { markdown: true }, maxAgeMs: 0, tags: TAGS }));
    return page.markdown.success ? moved(url, page.url) : `GONE? ${page.markdown.error_code}`;
  } catch (error) {
    return `GONE? ${reason(error)}`;
  }
}

const { values: options, positionals } = parseArgs({ allowPositionals: true, options: { json: { type: "boolean" }, ask: { type: "string", multiple: true } } });
const [command, ...names] = positionals;

switch (command) {
  case undefined: {
    const short = Object.keys(topics).filter((page) => (links[page]?.length ?? 0) < ENOUGH);
    const total = Object.values(links).flat().length;
    console.log(`${total} links on ${Object.keys(links).length} pages. ${short.length ? `Fewer than ${ENOUGH} on ${short.length}:` : "Every page has enough."}`);
    for (const page of short) console.log(`  ${page} (${links[page]?.length ?? 0})`);
    break;
  }
  case "find": {
    if (!names.length) throw new Error("Name at least one page, such as lab/learn/caching.");
    const pages = pagesFor(names);
    const found = await pool(pages, 2, (page) => find(page, options.ask));
    if (options.json) console.log(JSON.stringify(Object.fromEntries(pages.map((page, i) => [page, found[i]])), null, 1));
    else
      for (const [i, page] of pages.entries()) {
        console.log(`\n${page}`);
        for (const { title, url, site, passage } of found[i]) console.log(`  ${title} (${site})\n    ${url}\n    ${passage.slice(0, 220)}`);
      }
    break;
  }
  case "look": {
    const seen = await pool(names, 4, look);
    if (options.json) console.log(JSON.stringify(seen, null, 1));
    else for (const p of seen) console.log(p.error ? `\n${p.url}\n  could not be read: ${p.error}` : `\n${p.title}\n  ${p.url}\n  ${[p.author ?? p.byline, p.year ?? p.published?.slice(0, 4), p.kind].filter(Boolean).join(", ")}\n  ${p.gist}`);
    break;
  }
  case "check": {
    // The same link can be on several pages. It is opened once.
    const on = Map.groupBy(
      pagesFor(names).flatMap((page) => (links[page] ?? []).map(({ url }) => ({ page, url }))),
      ({ url }) => url,
    );
    const urls = [...on.keys()];
    const wrong = await pool(urls, 8, check);
    for (const [i, url] of urls.entries()) if (wrong[i]) console.log(`${wrong[i]}\n  ${url}\n  on ${on.get(url).map(({ page }) => page).join(", ")}`);
    console.log(`${urls.length} links checked, ${wrong.filter(Boolean).length} to look at.`);
    process.exitCode = wrong.some((w) => w?.startsWith("GONE")) ? 1 : 0;
    break;
  }
  default:
    throw new Error(`Unknown command "${command}". Use find, look or check.`);
}
if (spent) console.error(`\n${spent} context.dev credits spent.`);
