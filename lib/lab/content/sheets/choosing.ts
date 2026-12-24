import type { Sheet } from "../../types";

export const choosingSheet: Sheet = {
  id: "choosing",
  title: "Which one to pick",
  about: "The usual either-or questions, and what settles them.",
  summary: "Each row is one decision. Read the two middle columns against your own case. If neither speaks clearly, take the default and move on.",
  icon: "sign",
  sections: [
    {
      kind: "table",
      title: "Where does it live?",
      table: {
        head: ["Question", "The first, when…", "The second, when…", "If unsure"],
        rows: [
          { cells: ["SQL or key-value?", "you join things, handle money, or can’t yet name every question", "you always fetch by one key, very often", "SQL"], see: "choosing-a-database/4" },
          { cells: ["Columns or documents?", "rows look alike", "each item has its own nested fields", "columns, plus one JSON column"], see: "choosing-a-database/5" },
          { cells: ["One store or two?", "an index or a cache fixes the slow question", "you can name the question that still doesn’t fit", "one"], see: "choosing-a-database/10" },
          { cells: ["B-tree or LSM tree?", "reads and ranges dominate", "small writes to scattered rows never stop", "B-tree"], see: "storage-engines/10" },
          { cells: ["Database or object store?", "facts you search and change", "files you fetch by name", "facts in one, bytes in the other"], see: "object-storage/3" },
          { cells: ["Auto-increment, UUID or Snowflake?", "one database: auto-increment", "many places: UUIDv7; many places and short: Snowflake", "auto-increment, then UUIDv7"], see: "unique-ids/11" },
        ],
      },
    },
    {
      kind: "table",
      title: "How does it grow?",
      table: {
        head: ["Question", "The first, when…", "The second, when…", "If unsure"],
        rows: [
          { cells: ["Bigger or more machines?", "it holds data, and a larger size exists", "it holds nothing, or one must be able to fail", "databases up, app servers out"], see: "scaling/9" },
          { cells: ["Cache or replica?", "the same few answers are asked for all day", "many different reads, and slightly old is fine", "cache"], see: "scaling/8" },
          { cells: ["Replicas or shards?", "reads are the problem", "writes or sheer size are", "replicas"], see: "sharding/1" },
          { cells: ["Range or hash shards?", "queries read long stretches in order", "load must be even", "hash, into many buckets"], see: "sharding/5" },
          { cells: ["Fan-out on read or on write?", "few opens, or authors with millions of followers", "opened far more often than posted", "write, and read for the famous"], see: "news-feed/7" },
          { cells: ["Batch or stream?", "read once a day, or must be exact", "somebody acts on it within minutes", "a nightly query"], see: "stream-processing/11" },
        ],
      },
    },
    {
      kind: "table",
      title: "How do the parts talk?",
      table: {
        head: ["Question", "The first, when…", "The second, when…", "If unsure"],
        rows: [
          { cells: ["Request or message?", "the caller needs the answer now", "the result can arrive later", "request, with a timeout"], see: "queues/10" },
          { cells: ["Queue or log?", "a job for one worker, then gone", "a fact for several teams, perhaps read again", "queue"], see: "event-logs/10" },
          { cells: ["REST or GraphQL?", "strangers call you, or caching matters", "many screens of your own want different fields", "REST"], see: "api-styles/10" },
          { cells: ["REST or gRPC?", "browsers and outsiders", "your own services, very often", "REST"], see: "api-styles/7" },
          { cells: ["One program or services?", "a small team, easy releases", "teams or workloads block each other", "one program, with modules"], see: "services/9" },
          { cells: ["Conductor or events?", "more than three steps", "two or three, with listeners to come", "conductor"], see: "sagas/6" },
        ],
      },
    },
    {
      kind: "table",
      title: "How fresh must it be?",
      note: "Take the plainest one that is fresh enough. Open connections make servers harder to deploy and to balance.",
      table: {
        head: ["Way", "Pick it when", "What it asks of you"],
        rows: [
          { cells: ["Reload", "it changes about once an hour", "nothing"], see: "realtime/1" },
          { cells: ["Polling", "a minute late is fine", "people ÷ interval = requests a second"], see: "realtime/2" },
          { cells: ["Long polling", "it must be quick, but streams don’t get through", "requests held open, and new ones after every answer"], see: "realtime/3" },
          { cells: ["Server-sent events", "only the server has news", "one connection each, and HTTP/2 for many tabs"], see: "realtime/4" },
          { cells: ["WebSocket", "both sides talk, often", "heartbeat, reconnect, resume, pub/sub behind it"], see: "realtime/5" },
        ],
      },
    },
    {
      kind: "table",
      title: "How correct must it be?",
      table: {
        head: ["Question", "The first, when…", "The second, when…", "If unsure"],
        rows: [
          { cells: ["Strong or eventual?", "money, stock, names, permissions", "counts, feeds, anything you can merge", "strong, until it is too slow"], see: "quorums/6" },
          { cells: ["Synchronous or asynchronous copies?", "a confirmed save may never vanish", "losing the last moment is acceptable", "wait for one copy nearby"], see: "replication/9" },
          { cells: ["Lock or version check?", "many want the same row", "clashes are rare, or a form stays open", "version check"], see: "transactions/9" },
          { cells: ["Transaction or saga?", "the data can share one database", "several services each own a part", "transaction"], see: "sagas/11" },
          { cells: ["Merge or last write wins?", "both edits matter, as in a shared list", "losing one of two does no harm", "last write wins, once you know what it drops"], see: "quorums/8" },
          { cells: ["Fail open or closed?", "stopping hurts more than a few extra calls", "each call risks money or accounts", "open for reading, closed for security"], see: "rate-limiting/10" },
        ],
      },
    },
    {
      kind: "table",
      title: "Who gets in, and how does it ship?",
      table: {
        head: ["Question", "The first, when…", "The second, when…", "If unsure"],
        rows: [
          { cells: ["Session or token?", "one website, and sign-out must work at once", "several services or mobile apps", "session"], see: "authentication/11" },
          { cells: ["Roles or relationships?", "a handful of jobs in one company", "the reason is who belongs to whom", "roles, on top of an ownership check"], see: "authorization/5" },
          { cells: ["Rolling or blue-green?", "a slow way back is acceptable", "you must return within seconds", "rolling"], see: "deploys/4" },
          { cells: ["Canary or flag?", "the whole version is the risk", "one feature is", "a flag, while traffic is small"], see: "deploys/11" },
          { cells: ["Server keys or end to end?", "you need search, previews, recovery", "nobody but the two may read it", "server keys, one per customer"], see: "encryption/10" },
        ],
      },
    },
    {
      kind: "cards",
      title: "When nothing settles it",
      cards: [
        {
          title: "Ask these",
          blocks: [
            {
              steps: ["What does the reader feel if it is late, wrong or missing?", "How often is it read, and how often does it change?", "What happens on the day this part is down?", "How hard is it to change your mind later?"],
            },
          ],
          see: ["choosing-a-database/2"],
        },
        {
          title: "Say it in one sentence",
          blocks: [
            { p: "“We take **A** because of **this number**. It costs us **B**, which is fine while **C** holds. If C changes, we move to **D**.”" },
            { p: "Can’t fill in the number? Then you are still guessing, so take the option that is easier to undo." },
          ],
          see: ["estimation/10"],
        },
        {
          title: "Hard to undo",
          blocks: [
            {
              list: [
                { text: "A shard key", see: "sharding/3" },
                { text: "The number of buckets", see: "sharding/10" },
                { text: "A public API", see: "api-styles/9" },
                { text: "The format of ids", see: "unique-ids/8" },
                { text: "Splitting a service", see: "services/2" },
              ],
            },
            { p: "Spend your time here. Most other choices can be changed in a week." },
          ],
          see: ["sharding/11"],
        },
      ],
    },
  ],
};
