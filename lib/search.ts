export type SearchKind = "chapter" | "section" | "lesson" | "step" | "concept" | "exercise" | "blueprint" | "sheet" | "puzzle" | "problem" | "animated" | "practice-lab" | "quiz" | "interview" | "data-lab" | "paper" | "timed-set" | "plan" | "arena";

export type SearchEntry = {
  kind: SearchKind;
  title: string;
  href: string;
  /** Volume slug, "lab", "board", "workshop" or "bench". */
  book: string;
  bookShort: string;
  accent: string;
  chapter: string;
  number: number;
  /** Extra words this entry should be found by. */
  words?: string;
};

/** The interactive parts (the Lab, the Board, the Workshop and the Bench), shown apart from the books in search results. */
export const isLab = (entry: SearchEntry) => ["lab", "board", "workshop", "bench"].includes(entry.book);

export const KIND_LABEL: Record<SearchKind, string> = {
  chapter: "Chapter",
  section: "Section",
  lesson: "Lesson",
  step: "Step",
  concept: "Concept",
  exercise: "Practice",
  blueprint: "Blueprint",
  sheet: "Cheatsheet",
  puzzle: "Puzzle",
  problem: "Problem",
  animated: "Animated",
  "practice-lab": "Lab",
  quiz: "Quiz",
  interview: "Interview",
  "data-lab": "Data lab",
  paper: "Paper",
  "timed-set": "Timed set",
  plan: "Plan",
  arena: "Arena",
};

/** What people type → what it is called here. Checked in addition to the word itself. */
const ALIASES: Record<string, string[]> = {
  // The books use plain titles; these lead the usual names to them.
  rate: ["fair use"],
  ratelimit: ["fair use", "rate limit"],
  ratelimiter: ["fair use", "rate limit"],
  replication: ["copying"],
  replica: ["copying"],
  replicas: ["copying"],
  queues: ["can wait", "message queue"],
  retry: ["when things fail", "retries"],
  retries: ["when things fail"],
  timeout: ["when things fail"],
  estimation: ["rough numbers"],
  estimate: ["rough numbers"],
  sync: ["shared shopping list", "without a signal"],
  crdt: ["shared shopping list"],
  offline: ["without a signal"],
  rag: ["answers from documents"],
  retrieval: ["answers from documents"],
  agent: ["use tools"],
  agents: ["use tools"],
  finetuning: ["your way"],
  "fine-tuning": ["your way"],
  lora: ["your way", "low-rank"],
  kv: ["key-value", "keys and values", "share the keys"],
  quantization: ["fewer bits", "smaller numbers", "quantis"],
  quantisation: ["fewer bits", "smaller numbers", "quantiz"],
  dpo: ["preferred"],
  svd: ["layers of a picture", "singular"],
  pca: ["principal", "longest shadow"],
  backprop: ["blame flows", "gradients by themselves"],
  diffusion: ["pictures from noise"],
  eval: ["judging"],
  evals: ["judging"],
  evaluation: ["judging", "measuring"],
  llm: ["token", "prompts"],
  inheritance: ["parts instead of parents"],
  composition: ["parts instead of parents"],
  strategy: ["rules you can swap"],
  observer: ["letting others know"],
  factory: ["making things properly"],
  builder: ["making things properly"],
  undo: ["undo"],
  flags: ["shipping"],
  ab: ["measuring", "experiment"],
  leakage: ["without leaks"],
  push: ["notifications", "real-time"],
  battery: ["battery"],
  pagination: ["talking to the server"],
  lb: ["load balanc"],
  db: ["database"],
  dbs: ["database"],
  mq: ["message queue"],
  pubsub: ["pub/sub", "event log"],
  kafka: ["event log", "message queue", "partition"],
  rabbitmq: ["message queue"],
  sqs: ["message queue"],
  redis: ["cache", "caching"],
  memcached: ["cache", "caching"],
  s3: ["object storage", "object store"],
  blob: ["object storage"],
  postgres: ["database", "relational"],
  mysql: ["database", "relational"],
  mongodb: ["document"],
  cassandra: ["quorum", "key-value", "wide-column"],
  dynamodb: ["key-value", "quorum"],
  lsm: ["how databases write", "sorted"],
  wal: ["write-ahead"],
  acid: ["transaction"],
  mvcc: ["isolation", "transaction"],
  cap: ["quorum", "partition"],
  raft: ["leader", "consensus"],
  paxos: ["leader", "consensus"],
  zookeeper: ["leader", "coordinat"],
  etcd: ["leader", "coordinat"],
  consensus: ["agreeing", "leader"],
  snowflake: ["unique id"],
  uuid: ["unique id"],
  jwt: ["token", "who is asking"],
  oauth: ["who is asking", "sign-on"],
  sso: ["single sign-on"],
  login: ["who is asking", "authenticat"],
  authn: ["who is asking", "authenticat"],
  authentication: ["who is asking"],
  authz: ["what may they do", "authoriz"],
  authorization: ["what may they do"],
  permissions: ["what may they do", "authoriz"],
  rbac: ["role", "what may they do"],
  mfa: ["second factor"],
  "2fa": ["second factor"],
  https: ["tls", "encryption"],
  ssl: ["tls", "encryption"],
  kms: ["key service", "envelope"],
  websocket: ["real-time", "realtime"],
  websockets: ["websocket", "real-time"],
  sse: ["server-sent"],
  realtime: ["real-time"],
  throttle: ["rate limit"],
  throttling: ["rate limit"],
  dedupe: ["idempoten", "doing it once"],
  deduplication: ["idempoten", "doing it once"],
  idempotency: ["doing it once"],
  "429": ["rate limit"],
  dlq: ["dead-letter"],
  ha: ["availability", "failover"],
  uptime: ["availability", "nines"],
  sla: ["slo", "nines"],
  dr: ["failover", "recovery"],
  monitoring: ["observability", "seeing inside", "metrics"],
  observability: ["seeing inside"],
  tracing: ["trace", "seeing inside"],
  microservices: ["services", "monolith"],
  microservice: ["services", "monolith"],
  partitioning: ["shard", "partition"],
  sharding: ["shard", "partition"],
  qps: ["requests per second", "estimat"],
  geohash: ["proximity", "nearby"],
  quadtree: ["proximity", "nearby"],
  tinyurl: ["url short"],
  bitly: ["url short"],
  twitter: ["news feed"],
  instagram: ["news feed", "photo"],
  whatsapp: ["chat"],
  uber: ["nearby", "delivery"],
  stripe: ["payment"],
  rollback: ["deploy", "shipping"],
  canary: ["deploy", "shipping"],
  deployment: ["shipping", "deploy"],
  herd: ["stampede", "misses at the same"],
  thundering: ["stampede", "misses at the same"],
  dogpile: ["stampede"],
  p50: ["percentile", "median"],
  p95: ["percentile"],
  p99: ["percentile", "tail"],
  percentiles: ["percentile"],
  pick: ["choos", "which one"],
  choose: ["choos", "which one"],
  sql: ["relational", "sql"],
  nosql: ["key-value", "document", "wide-column"],
  cheatsheet: ["cheatsheet"],
};

const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/** Enough stemming to match "caches" with "caching". */
function stem(word: string): string {
  if (word.length < 5) return word.replace(/s$/, "");
  return word.replace(/(ations?|ings?|ies|ers?|ed|es|s|e|y)$/, "");
}

/** True when the words differ by at most `max` typos (insert, delete, replace, swap). */
function nearly(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    if (Math.min(...next) > max) return false;
    [before, row] = [row, next];
  }
  return row[b.length] <= max;
}

const KIND_BONUS: Record<SearchKind, number> = { chapter: 6, lesson: 6, blueprint: 5, puzzle: 5, "practice-lab": 5, interview: 4, animated: 4, problem: 4, quiz: 3, sheet: 4, concept: 4, exercise: 2, step: 1, section: 0, "data-lab": 5, paper: 5, "timed-set": 3, plan: 4, arena: 4 };

type Prepared = { entry: SearchEntry; title: string; words: string[]; stems: string[]; context: string; contextWords: string[] };
const prepared = new WeakMap<SearchEntry[], Prepared[]>();

function prepare(index: SearchEntry[]): Prepared[] {
  let ready = prepared.get(index);
  if (!ready) {
    ready = index.map((entry) => {
      const title = entry.title.toLowerCase();
      const words = wordsOf(title);
      const context = `${entry.chapter} ${entry.bookShort} ${entry.words ?? ""}`.toLowerCase();
      return { entry, title, words, stems: words.map(stem), context, contextWords: wordsOf(context) };
    });
    prepared.set(index, ready);
  }
  return ready;
}

function termScore(p: Prepared, term: string, loose: boolean): number {
  const at = p.title.indexOf(term);
  if (at !== -1) return at === 0 ? 12 : /\W/.test(p.title[at - 1]) ? 8 : term.length > 2 ? 4 : 0;
  if (p.stems.includes(stem(term))) return 7;
  if (ALIASES[term]?.some((alias) => p.title.includes(alias))) return 6;
  if (term.length > 2 && p.context.includes(term)) return 1.5;
  if (ALIASES[term]?.some((alias) => p.context.includes(alias))) return 1;
  if (!loose || term.length < 4) return 0;
  const max = term.length > 7 ? 2 : 1;
  const close = (word: string) => word.length > 3 && (nearly(term, word, max) || (word.length > term.length && nearly(term, word.slice(0, term.length), 1)));
  return p.words.some(close) ? 3 : p.contextWords.some(close) ? 0.8 : 0;
}

function rank(entries: Prepared[], terms: string[], loose: boolean) {
  const phrase = terms.join(" ");
  const out: { entry: SearchEntry; score: number }[] = [];
  for (const p of entries) {
    let score = 0;
    for (const term of terms) {
      const s = termScore(p, term, loose);
      if (!s) {
        score = 0;
        break;
      }
      score += s;
    }
    if (!score) continue;
    if (p.title === phrase) score += 10;
    else if (terms.length > 1 && p.title.includes(phrase)) score += 5;
    out.push({ entry: p.entry, score: score + KIND_BONUS[p.entry.kind] - p.title.length / 100 });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Words that only hold a question together; ignored when the query has others. */
const FILLER = new Set(["a", "an", "the", "how", "to", "do", "does", "i", "is", "are", "what", "why", "when", "of", "in", "on", "for", "and", "with", "my", "should", "can", "you", "it", "work", "works", "vs", "versus", "or"]);

export const termsOf = (query: string): string[] => {
  const all = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const kept = all.filter((t) => !FILLER.has(t));
  return kept.length ? kept : all;
};

/**
 * Best matches first, with the Lab and the library kept apart; whichever holds
 * the strongest match leads. Typos are only considered when little else fits.
 */
export function search(index: SearchEntry[], terms: string[]): SearchEntry[] {
  if (!terms.length) return [];
  const entries = prepare(index);
  let hits = rank(entries, terms, false);
  if (hits.length < 4) hits = rank(entries, terms, true);
  const lab = hits.filter((h) => isLab(h.entry));
  const library = hits.filter((h) => !isLab(h.entry));
  const [first, second] = (lab[0]?.score ?? 0) > (library[0]?.score ?? 0) ? [lab, library] : [library, lab];
  return [...first.slice(0, second.length ? 14 : 40), ...second.slice(0, 26)].map((h) => h.entry);
}
