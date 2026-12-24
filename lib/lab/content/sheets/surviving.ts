import type { Sheet } from "../../types";

export const survivingSheet: Sheet = {
  id: "surviving",
  module: "surviving",
  title: "Surviving",
  about: "Spares, majorities, retries, keys, limits and alarms.",
  summary: "What to put in place before something breaks, so that a broken part stays a broken part and somebody hears about it in time.",
  icon: "pulse",
  sections: [
    {
      kind: "path",
      title: "When a dependency stops answering",
      note: "One call, protected layer by layer. Add them in this order.",
      steps: [
        { title: "Set a timeout", text: "Two or three times the slowest 1%. If that is 120 ms, wait 300.", see: "retries/2" },
        { title: "Make repeats safe", text: "Give the operation a key, so that a second try can’t do it twice.", see: "idempotency/3" },
        { title: "Retry once", text: "Only for what may work next time: refused, timed out. Never for “no such customer”.", see: "retries/3" },
        { title: "Back off, with jitter", text: "A random wait below 100, 200, 400 ms. Long schedules belong in background jobs.", see: "retries/5" },
        { title: "Cap the retries", text: "At most 10% on top of normal calls, and in one layer only.", see: "retries/6" },
        { title: "Open the breaker", text: "Half of the last 100 calls failed: refuse for ten seconds, then test with one.", see: "retries/7" },
        { title: "Have a fallback", text: "Sell the pizza without the points. For a payment, show an honest error.", see: "retries/8" },
        { title: "Build a bulkhead", text: "Twenty threads for this dependency, 180 for everything else.", see: "retries/9" },
      ],
    },
    {
      kind: "cards",
      title: "Redundancy and failover",
      lesson: "failover",
      cards: [
        {
          title: "The hand-over",
          wide: true,
          blocks: [
            {
              steps: [
                "**Notice**: three missed checks. Faster checks mean more false alarms.",
                "**Agree**: a majority decides, with a witness in a third zone. Otherwise a cut cable makes two primaries.",
                "**Fence**: cut the old one’s power or storage, before anything else.",
                "**Promote** the most complete copy.",
                "**Repoint** the apps, and rebuild the old machine as a standby.",
              ],
            },
            { p: "Practise it on a quiet day. The first drill finds the expired certificate, the firewall rule and the password only one person knows." },
          ],
          see: ["failover/9"],
        },
        {
          title: "Decide beforehand",
          blocks: [
            {
              pairs: [
                ["RTO", "how long you may be down"],
                ["RPO", "how much recent data you may lose"],
                ["2 active sites", "each under 50% busy"],
                ["3 active sites", "each under 67% busy"],
                ["2 zones", "about 2 ms apart: wait for the copy"],
              ],
            },
            { warn: "Spares in one rack, on one feed or with one config fail together." },
          ],
          see: ["failover/5"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Agreeing on a leader",
      lesson: "consensus",
      cards: [
        {
          title: "What a majority buys",
          wide: true,
          blocks: [
            {
              list: [
                { text: "Two majorities always share a member, so there is one leader per term", see: "consensus/3" },
                { text: "A write counts once more than half have it on disk", see: "consensus/6" },
                { text: "Nobody votes for a candidate whose log is behind their own, so what was committed survives", see: "consensus/7" },
                { text: "The smaller side of a split stops on purpose", see: "consensus/8" },
                { text: "Random patience, 150 to 300 ms, keeps elections from tying", see: "consensus/5" },
                { text: "Send the term along as a fencing token, and let others refuse old ones", see: "consensus/9" },
              ],
            },
            { tip: "Borrow etcd, ZooKeeper or Consul for small facts that need one answer. For a nightly job, one database row with a lease will do." },
          ],
          see: ["consensus/11"],
        },
        {
          title: "How many servers?",
          blocks: [
            {
              table: {
                head: ["Servers", "Needed", "May fail"],
                rows: [
                  ["3", "2", "1"],
                  ["4", "3", "1"],
                  ["5", "3", "2"],
                  ["7", "4", "3"],
                ],
              },
            },
            { p: "No write is done until most of the copies have replied. Spread five as 2, 2, 1 over three zones." },
          ],
          see: ["consensus/10"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Doing it once",
      lesson: "idempotency",
      cards: [
        {
          title: "A key, from start to finish",
          wide: true,
          blocks: [
            {
              steps: [
                "The **caller** makes the key and keeps it across retries.",
                "The receiver **inserts** it first, marked “working”, under a unique rule. Looking first leaves a gap.",
                "It does the work and passes the same key on to everyone it calls.",
                "It stores the final answer beside the key.",
                "A repeat gets that stored answer. The same key with a different amount is refused.",
              ],
            },
            { p: "Stuck on “working” for a minute? Send it again with the same key. Without a key on the other side, ask what happened before repeating." },
          ],
          see: ["idempotency/6"],
        },
        {
          title: "In a worker",
          blocks: [
            {
              list: [
                { text: "Save the message id in the same transaction as the work", see: "idempotency/9" },
                { text: "“Set to 40” is safe to repeat, “take one off” isn’t", see: "idempotency/10" },
                { text: "Late, old messages: carry a version and ignore lower ones", see: "idempotency/10" },
                { text: "Keep keys longer than the longest retry; 24 hours is common for payments", see: "idempotency/11" },
              ],
            },
            { tip: "Exactly once is at least once, plus something that recognises a repeat." },
          ],
          see: ["idempotency/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Rate limiting",
      lesson: "rate-limiting",
      cards: [
        {
          title: "Ways to count",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Way", "Keeps", "Good", "Bad"],
                rows: [
                  { cells: ["Fixed window", "one counter", "simplest", "twice the limit across the seam"], see: "rate-limiting/3" },
                  { cells: ["Sliding window", "two counters, or every time", "no seam", "the short form is an estimate"], see: "rate-limiting/4" },
                  { cells: ["Token bucket", "tokens and a time", "allows a burst, holds the average", "two numbers to choose"], see: "rate-limiting/5" },
                ],
              },
            },
            { p: "Several gateways need one shared store, and a check that reads and subtracts in a single step. It costs about a millisecond." },
          ],
          see: ["rate-limiting/7"],
        },
        {
          title: "Decide these too",
          blocks: [
            {
              list: [
                { text: "Count by key or account; by address only for strangers", see: "rate-limiting/9" },
                { text: "Answer `429` with `Retry-After`", see: "rate-limiting/8" },
                { text: "Store down: open for bus times, closed for password attempts", see: "rate-limiting/10" },
                { text: "Cap the total as well, and drop the least important first", see: "rate-limiting/11" },
              ],
            },
          ],
          see: ["rate-limiting/11"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Seeing inside",
      lesson: "observability",
      cards: [
        {
          title: "Three tools, three questions",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Tool", "Answers", "Keep the bill down"],
                rows: [
                  { cells: ["Metrics", "is something wrong, and since when?", "labels with few values; never a member id"], see: "observability/10" },
                  { cells: ["Traces", "where did the time go?", "all failed and slow ones, 1 in 100 of the rest"], see: "observability/9" },
                  { cells: ["Logs", "what happened to this one?", "named fields, a request id, no secrets"], see: "observability/5" },
                ],
              },
            },
            { p: "**5 pages × 4 outcomes × 3 servers = 60 series.** Add 20,000 members and it is 1.2 million." },
          ],
          see: ["observability/8"],
        },
        {
          title: "What to watch, when to wake",
          blocks: [
            {
              list: [
                { text: "Four signals per service: latency, traffic, errors, saturation", see: "observability/3" },
                { text: "Look at p99. Averages hide it, and percentiles can’t be averaged.", see: "observability/4" },
                { text: "Wake people for slow or failed requests, never for a busy CPU", see: "observability/7" },
              ],
            },
            { tip: "Put the graph and the first three checks in the alert itself." },
          ],
          see: ["observability/7"],
        },
      ],
    },
  ],
};
