import type { Sheet } from "../../types";

export const groundworkSheet: Sheet = {
  id: "groundwork",
  module: "groundwork",
  title: "Groundwork",
  about: "Round trips, percentiles, napkin sums and nines.",
  summary: "Where the time in a request goes, why a busy server is slow, how to size something with a pencil, and what each nine costs.",
  icon: "clock",
  sections: [
    {
      kind: "cards",
      title: "The life of a request",
      lesson: "a-request",
      cards: [
        {
          title: "What one page load does",
          wide: true,
          blocks: [
            {
              steps: [
                "**DNS**: name to address. About 60 ms the first time, then remembered for its time to live.",
                "**TCP handshake**: one round trip.",
                "**TLS 1.3 handshake**: one more. TLS 1.2 takes two; HTTP/3 folds both hellos into one.",
                "**Request and answer**: one round trip plus the work at the far end. This is the time to first byte.",
                "**Whatever the page mentions**: styles, scripts, data. All of it again, unless the connection is kept.",
              ],
            },
            { p: "**Wait ≈ round trips × length of one + work at the far end.** Cut trips first, then speed up the work." },
          ],
          see: ["a-request/6"],
        },
        {
          title: "Make it shorter",
          blocks: [
            {
              list: [
                { text: "Keep connections open: keep-alive, HTTP/2", see: "a-request/7" },
                { text: "Fetch the data while building the page, half a millisecond from the database", see: "a-request/8" },
                { text: "Let the browser keep what it may", see: "a-request/9" },
                { text: "Then answer from closer by", see: "cdn/3" },
              ],
            },
            { warn: "Before a move, cut the DNS lifetime to a minute a day ahead. Keep the old server until its traffic dries up." },
          ],
          see: ["a-request/10"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Latency and throughput",
      lesson: "latency",
      cards: [
        {
          title: "Nearly full means slow",
          blocks: [
            {
              table: {
                head: ["Busy", "Average time"],
                rows: [
                  ["idle", "50 ms"],
                  ["80%", "87 ms"],
                  ["90%", "150 ms"],
                  ["95%", "270 ms"],
                  ["99%", "1,270 ms"],
                ],
              },
            },
            { p: "Four workers, 50 ms of work each. The figures vary, the bend doesn’t. Plan for about 60% at peak." },
          ],
          see: ["latency/3"],
        },
        {
          title: "Two numbers, two cures",
          blocks: [
            {
              list: [
                { text: "**Latency**: how long one takes. Fewer trips, faster work.", see: "latency/2" },
                { text: "**Throughput**: how many a second. More workers, or batches.", see: "latency/2" },
                { text: "Batching raises throughput and makes each item wait", see: "latency/9" },
              ],
            },
            { tip: "In progress = arrivals per second × seconds each spends inside. 100 a second at 0.2 s means 20 at once." },
          ],
          see: ["latency/2"],
        },
        {
          title: "Look at the tail",
          blocks: [
            {
              list: [
                { text: "p50: half are quicker. p99: 99 in 100 are quicker. The average hides both.", see: "latency/5" },
                { text: "Wait for 20 parts, each slow 1 time in 100, and 18% of requests are slow", see: "latency/6" },
                { text: "Set a deadline and show what has arrived, or ask a second copy when the first is late", see: "latency/7" },
              ],
            },
          ],
          see: ["latency/5"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Estimating on a napkin",
      lesson: "estimation",
      cards: [
        {
          title: "The chain",
          wide: true,
          blocks: [
            {
              table: {
                head: ["To find", "Multiply out"],
                rows: [
                  { cells: ["Average per second", "people × what each does in a day ÷ 100,000"], see: "estimation/3" },
                  { cells: ["Peak per second", "average × 2–5 for daily habits, up to 100 for a ticket sale"], see: "estimation/4" },
                  { cells: ["Storage a year", "new items a day × size × 365 × copies"], see: "estimation/5" },
                  { cells: ["Bandwidth", "peak × size of an answer × 8, in bits"], see: "estimation/7" },
                  { cells: ["Servers", "peak ÷ what one does at 60%, rounded up, plus one"], see: "estimation/8" },
                ],
              },
            },
          ],
          see: ["estimation/2"],
        },
        {
          title: "Trust it, a little",
          blocks: [
            {
              list: [
                { text: "One million a day is about ten a second", see: "estimation/3" },
                { text: "Files outweigh rows by thousands: object store, CDN", see: "estimation/6" },
                { text: "Divide the total back to one person to catch lost zeros", see: "estimation/9" },
                { text: "Argue about the guess that moves the result", see: "estimation/10" },
              ],
            },
            { p: "Off by two is fine. Off by a hundred gives you the wrong design." },
          ],
          see: ["estimation/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Counting the nines",
      lesson: "availability",
      cards: [
        {
          title: "Down per month",
          blocks: [
            {
              table: {
                head: ["Up", "Down"],
                rows: [
                  ["99%", "7 h 18 min"],
                  ["99.9%", "44 min"],
                  ["99.95%", "22 min"],
                  ["99.99%", "4 min"],
                  ["99.999%", "26 s"],
                ],
              },
            },
            { p: "From 99.99% on, recovery has to happen without a person." },
          ],
          see: ["availability/2", "failover/5"],
        },
        {
          title: "The arithmetic",
          blocks: [
            {
              pairs: [
                ["In series", "multiply the uptimes: five parts at 99.9% make 99.5%"],
                ["In parallel", "multiply the downtimes: 0.5% × 0.5% = 0.0025%"],
              ],
            },
            { warn: "The second line only holds when the two fail for unrelated reasons. Same rack, same config, same release: count them as one." },
            { p: "Planned downtime counts as well. With two of everything you can update one half at a time." },
          ],
          see: ["availability/6"],
        },
        {
          title: "Cheapest first",
          blocks: [
            {
              steps: ["Need fewer things to do the main job", "Double the weakest part", "Put the doubles in separate zones", "Queue whatever may happen later", "Stop at a goal your users would notice"],
            },
            {
              pairs: [
                ["SLI", "what you measure"],
                ["SLO", "your own goal for it"],
                ["SLA", "what the contract promises, looser than the goal"],
                ["Error budget", "what the goal leaves: spent means stop and fix"],
              ],
            },
          ],
          see: ["availability/10"],
        },
      ],
    },
  ],
};
