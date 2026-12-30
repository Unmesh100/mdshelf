/**
 * What the company brief knows about this site: which of our pages cover the ground a company's engineers
 * write about, and which are closest to what the company does. A page that does not exist fails the build.
 */
import { getPuzzle } from "@/lib/board/puzzles";
import { blueprints, chapterLink, exercises, lessonHref, lessons, moduleOf } from "@/lib/lab/catalog";
import { TONE_ACCENT } from "@/lib/lab/tones";
import { getInterview, roundName } from "./interviews";

export type OwnPage = { href: string; title: string; /** "Systems at Scale, chapter 4" or "Lab lesson". */ where: string; accent: string };

/** Patterns travel to the browser as text, so they are kept as text here. */
export type Ground = { name: string; words: string; pages: OwnPage[] };

const WORKSHOP = "#1f7a52";
const BOARD = "#2443d6";

function ownPage(ref: string): OwnPage {
  const [room, kind, id] = ref.split("/");
  if (room === "lab" && kind === "learn") {
    const lesson = lessons.find((l) => l.id === id);
    if (lesson) return { href: lessonHref(id), title: lesson.title, where: "Lab lesson", accent: moduleOf(id).accent };
  } else if (room === "lab" && kind === "blueprints") {
    const plan = blueprints.find((b) => b.id === id);
    if (plan) return { href: `/lab/blueprints/${id}/`, title: plan.title, where: "Blueprint", accent: TONE_ACCENT[plan.tone] };
  } else if (room === "lab" && kind === "practice") {
    const exercise = exercises.find((e) => e.id === id);
    if (exercise) return { href: `/lab/practice/${id}/`, title: exercise.title, where: "Lab practice", accent: moduleOf(exercise.lesson).accent };
  } else if (room === "board") {
    const puzzle = getPuzzle(kind);
    if (puzzle) return { href: `/board/${kind}/`, title: puzzle.title, where: "Board puzzle", accent: BOARD };
  } else if (room === "interview") {
    const round = getInterview(kind);
    if (round) return { href: `/workshop/interviews/${kind}/`, title: roundName(round), where: "Mock interview", accent: WORKSHOP };
  } else {
    const { href, title, number, book, accent } = chapterLink(ref);
    return { href, title, where: `${book}, chapter ${number}`, accent };
  }
  throw new Error(`Company brief: no page "${ref}"`);
}

const ground = (name: string, words: RegExp, ...refs: string[]): Ground => ({ name, words: words.source, pages: refs.map(ownPage) });

/**
 * What engineers write about. A post goes to the ground its title has the most words for; on a tie, to the one
 * listed first. The last is for posts about scale and nothing else, since almost every post mentions it.
 */
export const GROUNDS: Ground[] = [
  ground("Payments and money", /\bpay(ment|ments|out|outs|ins?)?\b|\bUPI\b|ledger|billing|checkout|idempoten|settlement|reconcil|\bmoney\b|rate card|\border management/, "lab/learn/payments", "lab/learn/idempotency", "lab/practice/charged-twice"),
  ground("Fraud and risk", /fraud|\brisk\b|\bradar\b|abuse|anomal/, "board/a-payment-in-a-blink", "interview/card-fraud-design", "learning-systems/05-measuring-what-matters"),
  ground("Language models and agents", /\bLLMs?\b|generative|\bgen ?ai\b|\bGPT|\bagents?\b|agentic|\bRAG\b|retrieval|prompt|copilot|\bMCP\b|\bAI\b|chatbot|natural language|claude|openai|gemini/, "generative-systems/03-answers-from-documents", "generative-systems/04-models-that-use-tools", "lab/blueprints/assistant"),
  ground("Recommendations and search", /recommend|ranking|personali[sz]|\bsearch\b|elasticsearch|relevance|embedding|\bfeed\b|discover/, "board/what-to-play-next", "learning-systems/10-suggesting-recipes", "lab/learn/news-feed"),
  ground("Machine learning in production", /machine[- ]learning|deep learning|\bML\b|\bMLOps\b|(?<!\bdata )\bmodels?\b|feature (store|develop)|predict|forecast|michelangelo|\bLTV\b|data science/, "learning-systems/06-serving-predictions", "learning-systems/03-features-without-leaks", "learning-systems/07-watching-for-drift"),
  ground("Caching and delivery", /\bcach(e|es|ing)\b|cacheobserver|\bredis\b|memcache|\bCDN\b|\bedge\b|reads per second/, "systems-at-scale/04-caching-with-care", "lab/learn/caching", "interview/listing-cache-design"),
  ground("Databases and storage", /databas|postgres|mysql|\bSQL|\bTiDB\b|cassandra|dynamo|mongo|rocksdb|datastore|data ?(store|model)|storage|\bindex|partition|shard|replicat|time ?series|write-ahead|migrat|\bblob\b|hudi|record/, "systems-at-scale/03-choosing-where-data-lives", "systems-at-scale/06-splitting-and-copying", "lab/learn/replication"),
  ground("When things fail", /outage|incident|reliab|resilien|failover|fault|disaster|recovery|post-?mortem|chaos|high availability|\buptime\b|retr(y|ies)|load shedding|priorit|degradation|downtime/, "systems-at-scale/07-when-things-fail", "lab/learn/retries", "lab/learn/failover"),
  ground("Shipping code", /deploy|\bCI\b|\bCD\b|release|rollout|canary|build (systems?|pipelines?|times?)|(fast|faster|slow|secure) builds|\btests?\b|typescript|monorepo|\bcode\b|refactor|tech debt/, "lab/learn/deploys", "pocket-apps/08-shipping-without-regret", "lab/practice/friday-release"),
  ground("Queues, events and data pipelines", /kafka|\bqueues?\b|\bMQ\b|\w+MQ\b|pub\/?sub|\bevents?\b|stream(?!ing (service|platform))|pipeline|\bflink\b|\bspark\b|\bbatch|big data|data platform|lineage|relay|messages?\b|ingestion|analytics|metric data/, "systems-at-scale/05-work-that-can-wait", "lab/learn/event-logs", "lab/learn/stream-processing"),
  ground("Seeing inside", /observab|monitor|prometheus|logging|\blogs\b|tracing|\bmetrics?\b|alert|on-?call|topology/, "lab/learn/observability", "lab/practice/slow-neighbour"),
  ground("Services and their edges", /microservice|monolith|architect|\bAPIs?\b|gateway|graphql|\bg?RPC\b|\bservices\b|proxy|data plane|service mesh|state machine|backend/, "lab/learn/services", "lab/learn/api-styles", "lab/learn/sagas"),
  ground("Live updates, maps and routes", /real-?time|websocket|multiplayer|location|\bgeo|\bmaps?\b|routing|dispatch|deliver(y|ies)\b|\bETA\b|where is my|tracking/, "lab/learn/realtime", "lab/learn/nearby", "systems-at-scale/10-tracking-parcels"),
  ground("Phone apps", /android|\biOS\b|\bmobile\b|\bapps?\b|flutter|react native|\bswift\b|kotlin|offline/, "pocket-apps/02-layers-that-stay-apart", "pocket-apps/04-working-without-a-signal", "pocket-apps/06-battery-and-background-work"),
  ground("Security and identity", /securit|authenticat|authori[sz]|\bidentity\b|encrypt|privacy|secrets?\b|zero trust|vulnerab|misconfigur/, "lab/learn/authentication", "lab/learn/authorization", "lab/learn/encryption"),
  ground("Machines and scale", /\bscal(e|es|ed|ing|ability|able)\b|kubernetes|\bk8s\b|infrastruct|capacity|autoscal|\bcompute\b|bare ?metal|spot instances|fleet|cluster|throughput|latenc|performance|\bfast(er)?\b|\bQPS\b|load balanc|rate[- ]limit|traffic|\bcost\b|million|billion|trillion|petabyte/, "systems-at-scale/02-rough-numbers", "lab/learn/scaling", "lab/learn/rate-limiting"),
];

/** What companies do, in the words context.dev uses for it, and the exercises closest to it. */
export const TRADES: Ground[] = [
  ground("Money", /Bank|Payment|Fintech|Financial|Capital Markets|Credit|Crypto|BNPL|Insur|Accounting|WealthTech|Lending|Blockchain/, "lab/learn/payments", "board/a-payment-in-a-blink", "interview/card-fraud-design"),
  ground("Delivery and transport", /Delivery|Logistics|Shipping|Freight|Supply Chain|Restaurant|Food Distribution|Mobility|Fleet|Transit|Transport|Telematics|Warehouse/, "lab/blueprints/food-delivery", "systems-at-scale/10-tracking-parcels", "learning-systems/08-promising-a-delivery-time"),
  ground("Shops", /commerce|Marketplace|Retail|Direct-to-Consumer|Fashion|CPG|Point-of-Sale/, "lab/blueprints/shop", "systems-at-scale/09-selling-the-last-seat", "lab/practice/empty-baskets"),
  ground("Bookings", /Ticketing|Events|Venue|Travel|Hotel|Booking|Rental|Stays|Tourism|Real Estate|Cruise/, "systems-at-scale/09-selling-the-last-seat", "board/spread-the-load", "lab/practice/ticket-night"),
  ground("Video, music and pictures", /Streaming|Video|Film|Broadcast|Podcast|Creator|Media|News|Publications/, "lab/blueprints/video", "board/what-to-play-next", "board/pictures-everywhere"),
  ground("Talking to each other", /Communications|VoIP|Telecom|Wireless|Dating|Social|Influencer|Virtual Worlds/, "lab/blueprints/chat-app", "board/chat-for-millions", "lab/learn/realtime"),
  ground("Games", /Gaming|Esports|Betting|Fantasy/, "lab/learn/realtime", "lab/learn/latency", "systems-at-scale/08-fair-use-limits"),
  ground("Artificial intelligence", /Artificial Intelligence/, "lab/blueprints/assistant", "board/one-model-many-voices", "interview/support-answers-design"),
  ground("Tools for developers", /Cloud|Developer Tools|Data Infrastructure|Edge Computing|Network|IT Services|Hardware/, "interview/listing-cache-design", "board/a-growing-cache", "lab/learn/rate-limiting"),
  ground("Software for work and learning", /Software|Education|Learning|Training|Courses|Tutoring|Health|Medical|Legal|Compliance|Contract|Property Management|Hospitality Management|Government|Cybersecurity|Consulting/, "board/live-support", "lab/learn/authorization", "interview/support-answers-design"),
];

/** For a company whose trade matches nothing above. */
export const ANY_TRADE: OwnPage[] = ["board/spread-the-load", "lab/learn/estimation", "interview/short-links-design"].map(ownPage);
