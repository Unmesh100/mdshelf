import type { Sheet } from "../../types";

export const casesSheet: Sheet = {
  id: "cases",
  module: "cases",
  title: "Case studies",
  about: "Five designs, each with its numbers and its one hard part.",
  summary: "Links, feeds, chat, maps and payments. What decided each design, step by step, and which ideas you can take along to the next one.",
  icon: "pin",
  sections: [
    {
      kind: "table",
      title: "Five designs side by side",
      note: "Rates are for the busiest hour.",
      table: {
        head: ["Case", "The numbers", "The hard part", "The move that solves it"],
        rows: [
          { cells: ["URL shortener", "6,000 clicks a second, 12 new links", "people click from far away", "links never change, so copy them close to the reader"], see: "url-shortener/12" },
          { cells: ["News feed", "3,000 feeds a second, 70 posts", "one account with four million followers", "deliver ordinary posts, look up the famous ones"], see: "news-feed/7" },
          { cells: ["Chat", "5 million open lines, 28,000 messages a second", "finding the right line, and losing nothing", "a registry of lines, and a saved, numbered list"], see: "chat/5" },
          { cells: ["Nearby", "2,500 searches a second, 8,000 van positions", "two directions, one sorted index", "name the squares, and look next door"], see: "nearby/6" },
          { cells: ["Payments", "10 a second", "an answer that never comes", "ask again with the same ID, then compare the books"], see: "payments/5" },
        ],
      },
    },
    {
      kind: "cards",
      title: "A URL shortener",
      lesson: "url-shortener",
      cards: [
        {
          title: "The design",
          wide: true,
          blocks: [
            {
              steps: [
                "Each app server takes a block of 1,000 numbers. No clashes, nothing to check.",
                "Scramble the number so that neighbours don’t show, and write it in base62, seven characters.",
                "One table, code to address. Two more copies, no shards.",
                "A 20 GB cache answers 97% of clicks.",
                "Redirect with `302`, so repeat clicks are counted and addresses can be corrected. A `301` may be remembered for good.",
                "Clicks go to a log and are added up every minute.",
                "Copies in four regions: p95 falls from 190 to 45 ms.",
              ],
            },
          ],
          see: ["url-shortener/13"],
        },
        {
          title: "Why so small",
          blocks: [
            {
              pairs: [
                ["New links", "30 million a month, 12 a second"],
                ["Clicks", "100 for each link"],
                ["Five years", "1.8 billion rows, 0.9 TB"],
                ["62⁷ codes", "3.5 trillion"],
              ],
            },
            { p: "Switch bad links off instead of deleting them, clear their cached copies, and never give the code to anyone else." },
          ],
          see: ["url-shortener/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "A news feed",
      lesson: "news-feed",
      cards: [
        {
          title: "Work on write, or on read?",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Compare", "On read (pull)", "On write (push)", "Both"],
                rows: [
                  { cells: ["A post costs", "1 row", "200 adds, or 4 million", "adds for ordinary accounts, 1 row for famous ones"], see: "news-feed/7" },
                  { cells: ["Opening costs", "200 lookups", "1 lookup", "1, plus the famous accounts"], see: "news-feed/4" },
                  { cells: ["At peak", "600,000 reads a second", "14,000 writes a second", "about half of that, skipping sleepers"], see: "news-feed/8" },
                  { cells: ["Right for", "a small app", "nobody famous yet", "most large feeds"], see: "news-feed/2" },
                ],
              },
            },
          ],
          see: ["news-feed/6"],
        },
        {
          title: "Details that matter",
          blocks: [
            {
              list: [
                { text: "Store post IDs only, 800 at most, and fetch the rest in batches", see: "news-feed/5" },
                { text: "Don’t deliver to people unseen for 14 days", see: "news-feed/8" },
                { text: "Check deleted, blocked and private when showing, not in the lists", see: "news-feed/11" },
                { text: "Page by “after this post”, never by “skip 20”", see: "news-feed/10" },
                { text: "Ranking scores a few hundred candidates, and costs about 40 ms", see: "news-feed/9" },
              ],
            },
          ],
          see: ["news-feed/12"],
        },
      ],
    },
    {
      kind: "cards",
      title: "A chat app",
      lesson: "chat",
      cards: [
        {
          title: "One message",
          wide: true,
          blocks: [
            {
              steps: [
                "The phone sends it down its open line, with an ID it made up, and repeats it until there is an answer.",
                "The server saves it with the chat’s next number.",
                "Only then: **✓** to the sender.",
                "The registry says which server holds the other phone’s line. That server pushes.",
                "The other phone reports “have up to 120”: **✓✓**.",
                "Away? The phone asks for everything after its last number when it returns. A push notification only says “come and look”.",
              ],
            },
          ],
          see: ["chat/8"],
        },
        {
          title: "At size",
          blocks: [
            {
              list: [
                { text: "5 million lines ÷ 100,000 per server = 50 servers", see: "chat/3" },
                { text: "Groups: one copy per server. Huge channels: send a hint and let phones fetch.", see: "chat/9" },
                { text: "Presence: tell only those with the chat open", see: "chat/10" },
                { text: "A server dies: reconnect at a random moment within 30 s", see: "chat/11" },
                { text: "End-to-end keys cost search, content filters and easy history", see: "chat/12" },
              ],
            },
          ],
          see: ["chat/11"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Finding what’s nearby",
      lesson: "nearby",
      cards: [
        {
          title: "What stays, what moves",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Compare", "Chargers", "Vans"],
                rows: [
                  { cells: ["Changes", "a few thousand a day", "8,000 a second"], see: "nearby/10" },
                  { cells: ["Lives in", "a table, with a 200 MB copy in every search server", "memory, overwritten, gone after 30 s of silence"], see: "nearby/11" },
                  { cells: ["Lost?", "load it again", "refilled within five seconds"], see: "nearby/11" },
                  { cells: ["History", "not needed", "a log, written in batches"], see: "nearby/11" },
                ],
              },
            },
            { p: "Grid (geohash): one column in any database, easy to update. Tree: adapts to crowds, lives in memory. Many databases have a map index built in; look there first." },
          ],
          see: ["nearby/8"],
        },
        {
          title: "The search",
          blocks: [
            {
              steps: ["Your square and the eight around it, each at least as wide as the search", "Measure every distance", "Drop, sort, keep 20", "Ask for road times for those 20 only"],
            },
            { warn: "Names that start alike are close. Names that don’t may still be across the street: a third would be missed." },
          ],
          see: ["nearby/6"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Taking a payment",
      lesson: "payments",
      cards: [
        {
          title: "The careful order",
          wide: true,
          blocks: [
            {
              steps: [
                "The card number goes to the provider. You keep a token.",
                "Save the payment, mark it **asked**, then call, with its ID as the key.",
                "No answer is a third outcome: **not known yet**. Ask the same provider again, with the same ID.",
                "Webhook: check the signature, save it, say “got it”, then act. A timer asks about anything older than ten minutes.",
                "New state and message in one transaction, for shipping, receipt and books.",
                "Ledger lines that add up to zero, never changed afterwards.",
                "Every night, compare with the provider’s file, line by line.",
              ],
            },
          ],
          see: ["payments/12"],
        },
        {
          title: "Rules for money",
          blocks: [
            {
              list: [
                { text: "Whole cents and a currency, never floating point", see: "payments/8" },
                { text: "Correct by adding the opposite lines", see: "payments/8" },
                { text: "Reserve when they order, take it when you ship", see: "payments/10" },
                { text: "A refund is a new movement with its own ID", see: "payments/10" },
                { text: "A second provider is for new payments, never for one the first left unanswered", see: "payments/11" },
              ],
            },
          ],
          see: ["payments/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Ideas to take along",
      cards: [
        {
          title: "Once per write or per read?",
          blocks: [{ p: "Count both. Prepare what is read far more often than it changes, and treat the few cases that break the average by themselves." }],
          see: ["news-feed/12", "url-shortener/8"],
        },
        {
          title: "Save, then promise",
          blocks: [{ p: "Write it down before you tell anybody or ask anybody. The saved list is the truth, and everything faster is only a shortcut to it." }],
          see: ["chat/5", "payments/3"],
        },
        {
          title: "Rough first, exact last",
          blocks: [{ p: "A cheap filter that never misses, then an exact check on what is left, then the expensive question for the last twenty." }],
          see: ["nearby/12", "news-feed/9"],
        },
      ],
    },
  ],
};
