/**
 * The reference desk: the one part of the site that runs on a server.
 *
 * The site is static files and cannot keep a secret, so the context.dev key lives here. Readers with
 * the plan can ask for pages on a subject, a short answer with its sources, the text of a page, or what
 * a company's engineers write about (asks.ts). A question asked before is answered from the store, and
 * each reader and the whole site have an allowance for the day, so that nobody can run up the bill.
 *
 * netlify/functions/desk/ serves this on the live site, app/api/desk/[ask]/route.dev.ts in `npm run dev`.
 */
import ContextDev from "context.dev";
import { asks, type Ask } from "./asks";
import { hash, readerOf } from "./reader";
import { Refusal } from "./refusal";
import type { Store } from "./store";

const allowance = (name: string, usual: number) => {
  const set = Number(process.env[name]);
  return Number.isFinite(set) && set > 0 ? set : usual;
};

/** Credits a day, for one reader and for everybody together. The most each kind of question can cost is in asks.ts. */
const EACH_READER = allowance("DESK_READER_CREDITS", 100);
const EVERYBODY = allowance("DESK_DAILY_CREDITS", 1000);

/** The host stops a function after a minute. Stopping first, whatever took so long, leaves time to say so. */
const PATIENCE = 55_000;
const DAY = 86_400_000;
const LARGEST = 4000;

type Kept = { at: number; reply: unknown };

let made: ContextDev | undefined;
function client(): ContextDev {
  const apiKey = process.env.CONTEXT_DEV_API_KEY;
  if (!apiKey) throw new Refusal(503, "The desk is closed at the moment.");
  return (made ??= new ContextDev({ apiKey, timeout: 40_000, maxRetries: 1 }));
}

async function bodyOf(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.length > LARGEST) throw new Refusal(413, "That is too long for the desk.");
  try {
    const body: unknown = JSON.parse(text);
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Said below.
  }
  throw new Refusal(400, "The desk could not read that question.");
}

/** Takes the most a question can cost from today's allowances, and gives back a way to settle up at the real price. */
async function hold(store: Store, reader: string, credits: number) {
  const day = new Date().toISOString().slice(0, 10);
  const mine = `readers/${reader}`;
  const settle = (spent: number) => (spent === credits ? undefined : Promise.all([store.count(mine, day, spent - credits), store.count("everybody", day, spent - credits)]));
  const [used, all] = await Promise.all([store.count(mine, day, credits), store.count("everybody", day, credits)]);
  if (used > EACH_READER || all > EVERYBODY) {
    await settle(0);
    throw new Refusal(429, used > EACH_READER ? "You have asked a lot today. The desk opens again tomorrow." : "The desk has been busy and is closed for today. It opens again tomorrow.");
  }
  return settle;
}

async function reply(name: string, ask: Ask<unknown, unknown>, request: Request, store: Store): Promise<unknown> {
  const signal = AbortSignal.timeout(PATIENCE);
  const context = client();
  const input = ask.read(await bodyOf(request));
  const reader = await readerOf(request);

  const key = `replies/${name}/${hash(JSON.stringify(input).toLowerCase())}`;
  const kept = await store.read<Kept>(key);
  if (kept && Date.now() - kept.at < ask.days(kept.reply) * DAY) return kept.reply;

  const settle = await hold(store, reader, ask.credits);
  let spent = 0;
  try {
    const fresh = await ask.run(input, { client: context, spend: (credits) => (spent += credits), signal });
    await store.write(key, { at: Date.now(), reply: fresh } satisfies Kept);
    return fresh;
  } finally {
    // If this cannot be written the most it could have cost stays counted. That is no reason to lose the reply.
    await settle(spent)?.catch((error: unknown) => console.error(`desk/${name}: could not settle up`, error));
  }
}

/** What went wrong, in words for the reader. The log gets the code and the request's number, never the question or who asked. */
function refusalFor(name: string, error: unknown): Refusal {
  if (error instanceof Refusal) return error;
  if (error instanceof ContextDev.APIUserAbortError || error instanceof ContextDev.APIConnectionTimeoutError) return new Refusal(504, "That took too long to look up. Try again in a moment.");
  if (error instanceof ContextDev.APIError) {
    const code = (error.error as { error_code?: string } | undefined)?.error_code ?? "none";
    if (name === "company" && (code === "NOT_FOUND" || code === "WEBSITE_NOT_FOUND")) return new Refusal(404, "The desk could not find that company. Try its web address.");
    console.error(`desk/${name}: context.dev answered ${error.status ?? "nothing"} ${code}, request ${error.headers?.get("x-request-id") ?? "unknown"}`);
    if (error.status === 408 || error.status === 504) return new Refusal(504, "That took too long to look up. Try again in a moment.");
    if (error.status === 429) return new Refusal(503, "The desk is busy. Try again in a moment.");
    if (error.status === 401 || error.status === 402 || error.status === 403) return new Refusal(503, "The desk is closed at the moment.");
    if (name === "page") return new Refusal(502, "That page could not be opened.");
    return new Refusal(502, "The desk could not look that up. Try again in a moment.");
  }
  console.error(`desk/${name}:`, error);
  return new Refusal(500, "Something went wrong at the desk. Try again in a moment.");
}

const HEADERS = { "Cache-Control": "private, no-store" };

export async function desk(request: Request, store: Store): Promise<Response> {
  const name = new URL(request.url).pathname.replace(/\/$/, "").split("/").pop() ?? "";
  try {
    if (!Object.hasOwn(asks, name)) throw new Refusal(404, "The desk does not answer that.");
    if (request.method !== "POST") throw new Refusal(405, "Ask the desk with POST.");
    return Response.json(await reply(name, asks[name as keyof typeof asks] as Ask<unknown, unknown>, request, store), { headers: HEADERS });
  } catch (error) {
    const { status, message } = refusalFor(name, error);
    return Response.json({ error: { message } }, { status, headers: HEADERS });
  }
}
