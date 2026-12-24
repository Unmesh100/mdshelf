import type { Sheet } from "../../types";

export const failuresSheet: Sheet = {
  id: "failures",
  title: "When things break",
  about: "Symptom, likely cause, first move, lasting fix.",
  summary: "Find the row that looks like your evening. The first move stops the damage; the lasting fix is for the morning. The likely cause is a starting point and still needs checking.",
  icon: "bell",
  sections: [
    {
      kind: "path",
      title: "The first ten minutes",
      steps: [
        { title: "What do users feel?", text: "Slow, failing or wrong? For how many, and since when?", see: "observability/3" },
        { title: "What changed?", text: "A release, a flag, a config, a campaign. If it was a release, go back now.", see: "deploys/10" },
        { title: "One or all?", text: "One server: take it out. All at once: look for what they share.", see: "failover/6" },
        { title: "What is full?", text: "Processor, connections, disk, threads. Something is at 100%.", see: "scaling/8" },
        { title: "Follow one slow request", text: "A trace shows which part ate the time. Its log line says why.", see: "observability/6" },
        { title: "Stop the bleeding", text: "Open a breaker, turn a feature off, turn the least important calls away.", see: "rate-limiting/11" },
        { title: "Say what you know", text: "An honest message beats a page that hangs, and it stops people from retrying.", see: "retries/8" },
        { title: "Make it dull next time", text: "One alert that would have told you, one drill that proves the fix.", see: "failover/11" },
      ],
    },
    {
      kind: "table",
      title: "It is slow",
      table: {
        head: ["Symptom", "Likely cause", "First move", "Lasting fix"],
        rows: [
          { cells: ["Everything is slow at the busy hour, and quick at night", "a part runs at 90% or more", "add servers, or shed the least important load", "plan for 60% at peak, find the narrow part"], see: "latency/3" },
          { cells: ["The average is fine, but people complain", "a slow tail", "look at p99, by page and by customer", "deadlines on slow parts, alerts on percentiles"], see: "latency/5" },
          { cells: ["One query got slow as the table grew", "a full scan, or the wrong column order", "`EXPLAIN` it", "an index that follows the query"], see: "indexes/6" },
          { cells: ["Twenty items on a page, twenty-one queries", "one lookup per item", "fetch them all with one `IN (…)`", "batch in the data layer, count queries per page"], see: "api-styles/6" },
          { cells: ["The database spikes when one key expires", "cache stampede", "serve the old copy a little longer", "one refill at a time, random lifetimes"], see: "caching/7" },
          { cells: ["Far-away users wait, nearby ones don’t", "too many long round trips", "count them in the browser’s waterfall", "kept connections, no chains, a CDN"], see: "a-request/6" },
          { cells: ["All threads wait, while the machine is idle", "a dependency answers slowly", "a short timeout, or switch it off", "timeouts, breaker, its own share of threads"], see: "retries/1" },
          { cells: ["One shard or partition is full, the rest are bored", "a hot key", "find the key, and split only that one", "salting, or a place of its own"], see: "sharding/7" },
        ],
      },
    },
    {
      kind: "table",
      title: "It is down",
      table: {
        head: ["Symptom", "Likely cause", "First move", "Lasting fix"],
        rows: [
          { cells: ["One request in three fails", "one of three servers is dead and still gets its turn", "take it out of the balancer", "health checks every few seconds"], see: "load-balancing/3" },
          { cells: ["Every server left the balancer at once", "the health check asks a shared database", "send traffic again by hand", "check only what one server can answer for"], see: "load-balancing/4" },
          { cells: ["It comes back, then falls over again", "retries, or everybody reconnecting", "let people in a few at a time", "backoff with jitter, a retry budget"], see: "retries/4" },
          { cells: ["The database drowns after a cache restart", "a cold cache", "limit traffic while it fills", "several nodes, warm new ones first"], see: "caching/9" },
          { cells: ["Reading works, saving fails", "the primary is gone", "fence it, promote the most complete replica", "automatic failover, with a majority"], see: "replication/6" },
          { cells: ["The spare didn’t take over", "nobody had tried it", "go through the steps by hand, and write each one down", "a drill every few months"], see: "failover/11" },
          { cells: ["Browsers warn about the certificate", "it expired", "issue a new one", "automatic renewal, an alert two weeks ahead"], see: "encryption/5" },
          { cells: ["Some users still reach the old address", "DNS answers that haven’t expired", "keep the old server running", "a short lifetime, set the day before a move"], see: "a-request/10" },
        ],
      },
    },
    {
      kind: "table",
      title: "It is wrong",
      table: {
        head: ["Symptom", "Likely cause", "First move", "Lasting fix"],
        rows: [
          { cells: ["“I saved it, and it’s gone”, then it is back", "reading from a replica that lags", "send that person’s reads to the primary", "read-your-writes for a few seconds after a save"], see: "replication/5" },
          { cells: ["People see the old value for minutes", "a cached copy", "delete the key", "delete on every write, and keep a lifetime"], see: "caching/5" },
          { cells: ["The old file, although you published a new one", "a browser or edge kept it", "purge, and publish it under a new name", "a version in every file name"], see: "cdn/8" },
          { cells: ["The last room was sold twice", "read, then write, with a gap between", "one conditional `UPDATE`", "that, plus a constraint in the database"], see: "transactions/10" },
          { cells: ["An edit vanished without an error", "last write wins", "restore it from the history or a backup", "version check, or a merge"], see: "transactions/8" },
          { cells: ["Two servers both think they are in charge", "a network split and a hasty promotion", "stop one, keep its data aside", "majority votes, and fencing"], see: "failover/8" },
          { cells: ["A chart jumps after every outage", "events counted when they arrived", "mark that stretch as unreliable", "event time and a watermark"], see: "stream-processing/4" },
          { cells: ["Signed out at every other click", "sessions in one server’s memory", "sticky sessions, for now", "a shared session store"], see: "stateless/3" },
        ],
      },
    },
    {
      kind: "table",
      title: "It happened twice, or never",
      table: {
        head: ["Symptom", "Likely cause", "First move", "Lasting fix"],
        rows: [
          { cells: ["A card was charged twice", "the reply got lost, and someone tried again", "refund, and look for others like it", "a key per purchase, inserted before the work"], see: "idempotency/6" },
          { cells: ["Two workers do the same job", "visibility timeout shorter than the job", "raise the timeout", "that, plus repeats that do no harm"], see: "queues/4" },
          { cells: ["Emails arrive an hour late, the site is quick", "a growing backlog", "add workers, if what they call can take it", "page someone when the oldest waiting job gets old"], see: "queues/8" },
          { cells: ["The queue is stuck, one job keeps failing", "a poison message", "move it aside by hand", "a cap on attempts, a dead-letter queue, an alert"], see: "queues/7" },
          { cells: ["An order exists, and nobody was told", "a crash between saving and sending", "send those again from the table", "an outbox in the same transaction"], see: "sagas/7" },
          { cells: ["A payment is neither paid nor refused", "a timeout read as an answer", "ask again with the same ID", "a “not known yet” state, a timer, a nightly compare"], see: "payments/4" },
        ],
      },
    },
    {
      kind: "table",
      title: "After a release, or a visitor",
      table: {
        head: ["Symptom", "Likely cause", "First move", "Lasting fix"],
        rows: [
          { cells: ["Errors on some servers only, mid-release", "old code meets a renamed column", "go back to the old name and the old code together", "expand and contract"], see: "deploys/8" },
          { cells: ["All checks are green, sales are down", "it runs, and it is wrong", "roll back", "a canary compared on completed sales"], see: "deploys/3" },
          { cells: ["Someone reads another customer’s page", "no check on whose it is", "close the route, read the audit log", "an owner in every query, tested on each release"], see: "authorization/2" },
          { cells: ["Many failed logins, a few that work", "passwords from another site’s leak", "slow them down, reset the accounts that opened", "refuse leaked passwords, offer passkeys"], see: "authentication/8" },
          { cells: ["A laptop is stolen, still signed in", "a long-lived token", "cancel the refresh token, or end the session", "access tokens of ten minutes"], see: "authentication/7" },
          { cells: ["One caller uses up the whole API", "a loop without a pause", "limit or block that key", "a token bucket per key, and a cap on the total"], see: "rate-limiting/5" },
        ],
      },
    },
    {
      kind: "cards",
      title: "Three reflexes",
      cards: [
        {
          title: "Slow is worse than dead",
          blocks: [{ p: "A dead dependency gives your threads back at once. A slow one keeps them, and takes healthy pages down with it. Look at timeouts first." }],
          see: ["retries/11"],
        },
        {
          title: "Shared causes",
          blocks: [{ p: "When several things fail together, stop looking at each. Ask what they have in common: a rack, a config, a certificate, a release, a database." }],
          see: ["failover/6", "availability/6"],
        },
        {
          title: "Don’t make it worse",
          blocks: [
            {
              list: ["Don’t restart everything: caches go cold and everybody reconnects", "Don’t raise retries while something is down", "Don’t promote a new primary before the old one is shut out"],
            },
          ],
          see: ["retries/4", "failover/9"],
        },
      ],
    },
  ],
};
