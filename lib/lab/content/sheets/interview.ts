import type { Sheet } from "../../types";

export const interviewSheet: Sheet = {
  id: "interview",
  title: "The design interview",
  about: "Forty-five minutes, from a vague sentence to a defended design.",
  summary: "A route through the conversation, with times to steer by. Interviewers differ, so follow where yours leads and use this to notice what is still missing.",
  icon: "page",
  sections: [
    {
      kind: "path",
      title: "Forty-five minutes",
      note: "The times are a guide. If you are still asking questions at minute 15, or have drawn nothing by 20, move on.",
      steps: [
        { title: "0–2 · Say it back", text: "One sentence on what it does and for whom. Ask which part they care about most.", see: "url-shortener/1" },
        { title: "2–8 · Ask", text: "Users, main actions, size, what must never go wrong. Write down what you leave out.", see: "choosing-a-database/2" },
        { title: "8–12 · Estimate", text: "Reads and writes a second at peak, storage in five years, bandwidth. Then say what the numbers rule out.", see: "estimation/3" },
        { title: "12–16 · Calls and data", text: "Three or four API calls, the main tables, and the key that each query uses.", see: "api-styles/2" },
        { title: "16–22 · Draw the plain version", text: "Client, balancer, app, database. Walk one request through it, out loud.", see: "url-shortener/2" },
        { title: "22–35 · The hard part", text: "Name the one thing that breaks at this size. Show two ways, choose one, say what it costs.", see: "news-feed/6" },
        { title: "35–41 · Break it", text: "Take a box away. Repeat a message. Double the traffic. What does the user see?", see: "failover/2" },
        { title: "41–45 · Close", text: "What you would watch, what you would build first, and what changes at ten times the size.", see: "observability/3" },
      ],
    },
    {
      kind: "table",
      title: "Questions worth asking",
      note: "Four to six are enough. Ask only what would change the drawing, and offer a guess if they leave it to you.",
      table: {
        head: ["Ask", "Because it decides", "For example"],
        rows: [
          { cells: ["How many people a day, and how is that growing?", "one machine, or many", "2 million a day is a different design from 2,000"], see: "estimation/2" },
          { cells: ["How many reads for each write?", "caches, copies, work done ahead", "100 to 1: copy it everywhere"], see: "url-shortener/1" },
          { cells: ["How old may an answer be?", "caching, replicas, polling or sockets", "a price: seconds. A profile: minutes."], see: "realtime/11" },
          { cells: ["What must never be lost, or happen twice?", "where you wait for a second copy, where you need keys", "a payment, a message with a tick"], see: "payments/1" },
          { cells: ["Where are the users?", "a CDN, more regions", "half in another continent"], see: "cdn/2" },
          { cells: ["Is there a giant among them?", "hot keys, the exception to your rule", "one account with four million followers"], see: "news-feed/6" },
          { cells: ["What may fail quietly?", "fallbacks, what goes into a queue", "recommendations, points, receipts"], see: "availability/4" },
        ],
      },
    },
    {
      kind: "cards",
      title: "Numbers in four minutes",
      cards: [
        {
          title: "The sums",
          wide: true,
          blocks: [
            {
              steps: [
                "People a day × actions each ÷ 100,000 = a second, on average",
                "× 2 to 5 = at peak. Say that you chose the factor.",
                "New items a day × size × 365 × 5 years, × 3 copies",
                "Peak × size of an answer × 8 = bits a second",
              ],
            },
            { p: "**Example**: 10 million people, 20 views each = 200 million a day = 2,000 a second, 6,000 at a peak of three. At 95% cache hits, the database sees 300." },
          ],
          see: ["estimation/4"],
        },
        {
          title: "Then draw a conclusion",
          blocks: [
            {
              list: [
                { text: "A few thousand small writes a second and a few TB: one primary with replicas", see: "url-shortener/9" },
                { text: "Files outweigh rows: object store and CDN", see: "estimation/6" },
                { text: "Many reads for each write: cache, or prepare ahead", see: "caching/2" },
                { text: "Millions of open lines: connections are the hard part", see: "chat/1" },
              ],
            },
            { warn: "A number you never use again is time spent on arithmetic." },
          ],
          see: ["estimation/10"],
        },
      ],
    },
    {
      kind: "cards",
      title: "The drawing",
      cards: [
        {
          title: "What to draw first",
          wide: true,
          blocks: [
            {
              steps: [
                "People on the left, data on the right, five boxes at most.",
                "The main read, as one line you can follow with a finger.",
                "The main write, and the exact point at which you answer “done”.",
                "What happens after that point: a queue or a log, and who reads it.",
                "Only now add a cache, copies or a CDN, each next to the number that asks for it.",
              ],
            },
            { p: "Leave room around the part you expect to open up. Label arrows with what travels, and boxes with what they hold." },
          ],
          see: ["scaling/7"],
        },
        {
          title: "Each box must earn it",
          blocks: [
            {
              pairs: [
                ["Balancer", "more than one app server"],
                ["Cache", "the same answers, over and over"],
                ["Replica", "reads, and a spare"],
                ["Shards", "writes or size beyond one machine"],
                ["Queue", "work that can wait"],
                ["Services", "teams or loads that clash"],
              ],
            },
            { p: "“We don’t need this yet” is a good answer, if you say when you would." },
          ],
          see: ["url-shortener/13"],
        },
      ],
    },
    {
      kind: "table",
      title: "Going deep",
      note: "Most questions are one of these in other clothes. Find the hard part and spend your thirteen minutes there.",
      table: {
        head: ["If the product…", "The hard part is", "Compare", "Practise with"],
        rows: [
          { cells: ["shows many people’s posts", "who does the work, the writer or the reader", "fan-out on write, on read, both", "a news feed"], see: "news-feed/7" },
          { cells: ["delivers messages", "reaching open connections, losing nothing", "push for speed, pull by number for safety", "a chat app"], see: "chat/8" },
          { cells: ["searches a map", "two directions in one index", "grid or tree; things that stay or move", "finding what’s nearby"], see: "nearby/8" },
          { cells: ["moves money", "not knowing whether it happened", "same key again, ledger, nightly compare", "taking a payment"], see: "payments/4" },
          { cells: ["turns a name into a thing", "unique short codes, distance", "hash or numbers; cache or regions", "a URL shortener"], see: "url-shortener/6" },
          { cells: ["sells the last seat", "two people, one row", "lock, version check, one conditional update", "transactions"], see: "transactions/9" },
          { cells: ["counts very quickly", "late events, popular keys", "nightly batch or stream; count in parts", "stream processing"], see: "stream-processing/10" },
        ],
      },
    },
    {
      kind: "cards",
      title: "Talking about tradeoffs",
      cards: [
        {
          title: "The shape of a good answer",
          wide: true,
          blocks: [
            { p: "“There are two ways. **Deliver on write** makes opening quick and costs 200 writes for each post. **Look up on read** costs nothing to post and 200 lookups to open. We open forty times more often than we post, so I’d deliver, and look up the few accounts with millions of followers.”" },
            {
              list: [
                "Two real options, each at its best",
                "A number or a requirement that decides",
                "The cost of the choice, said before anyone asks",
                "The point at which you would change your mind",
              ],
            },
          ],
          see: ["news-feed/12"],
        },
        {
          title: "Pairs that come up",
          blocks: [
            {
              list: [
                { text: "Fresh or fast", see: "caching/4" },
                { text: "Consistent or available, while the cable is cut", see: "quorums/6" },
                { text: "Latency or throughput", see: "latency/9" },
                { text: "Work on write or on read", see: "news-feed/4" },
                { text: "A few milliseconds or a few lost writes", see: "replication/9" },
                { text: "One more nine or a quarter of the bill", see: "availability/11" },
              ],
            },
          ],
          see: ["quorums/5"],
        },
      ],
    },
    {
      kind: "cards",
      title: "What goes wrong",
      cards: [
        {
          title: "Common mistakes",
          blocks: [
            {
              list: [
                "Drawing before asking, or asking until minute 20",
                "Product names in place of reasons",
                "Shards, services and streams for 50 requests a second",
                "Estimates that lead nowhere",
                "Only the happy path: no timeout, no repeat, no spare",
                "Everything at the same depth, nothing deep",
              ],
            },
          ],
          see: ["services/9"],
        },
        {
          title: "When you are stuck",
          blocks: [
            {
              list: [
                "Walk one request through the drawing again, and look for where it waits",
                "Ask what is fullest at ten times the size",
                "Take a box away",
                "Say what you don’t know, and how you would find out",
              ],
            },
            { p: "A hint from the interviewer is help. Take it, and say what it changes." },
          ],
          see: ["scaling/8"],
        },
        {
          title: "The last check",
          blocks: [
            {
              steps: [
                "Does the drawing do everything on your list from minute 8?",
                "What do you own only one of?",
                "What can happen twice?",
                "Who may see this, and where is that checked?",
                "How would you know that it is broken?",
              ],
            },
          ],
          see: ["failover/2", "authorization/2"],
        },
      ],
    },
  ],
};
