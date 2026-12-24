import type { Sheet } from "../../types";

export const growingSheet: Sheet = {
  id: "growing",
  module: "growing",
  title: "Growing",
  about: "Bigger or more, balancers, state, caches and edges.",
  summary: "How to get from one machine to many without surprises: what to move out first, how to spread the load, and how to keep copies honest.",
  icon: "fork",
  sections: [
    {
      kind: "cards",
      title: "One server, then many",
      lesson: "scaling",
      cards: [
        {
          title: "Up or out?",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Compare", "A bigger machine", "More machines"],
                rows: [
                  { cells: ["Effort", "an evening, no code", "a balancer, and servers that hold nothing"], see: "scaling/3" },
                  { cells: ["Limit", "4× the cores gave 2× the work, then there is no next size", "add another"], see: "scaling/4" },
                  { cells: ["One breaks", "the site is down", "the rest carry on, if they have room"], see: "scaling/5" },
                  { cells: ["Suits", "databases, for as long as possible", "app servers, early, from two"], see: "scaling/9" },
                ],
              },
            },
          ],
          see: ["scaling/9"],
        },
        {
          title: "Find the narrow part",
          blocks: [
            {
              list: [
                { text: "Something is always fullest. More of anything else won’t help.", see: "scaling/8" },
                { text: "Give the database its own machine first, to see who needs what", see: "scaling/2" },
                { text: "Database full? Cache, then replicas, then shards", see: "scaling/8" },
              ],
            },
            { tip: "Run two copies while developing. What breaks with three servers mostly breaks with two." },
          ],
          see: ["scaling/6"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Load balancing",
      lesson: "load-balancing",
      cards: [
        {
          title: "How to share it out",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Setting", "Good when", "Watch out"],
                rows: [
                  { cells: ["Round robin", "requests weigh about the same", "it counts turns, not weight"], see: "load-balancing/5" },
                  { cells: ["Least connections", "some requests are much heavier", "a new server gets everything: turn on slow start"], see: "load-balancing/6" },
                  { cells: ["Layer 4", "any protocol, little work", "can’t see paths or cookies"], see: "load-balancing/7" },
                  { cells: ["Layer 7", "routing by path, header or cookie", "has to decrypt the traffic"], see: "load-balancing/7" },
                  { cells: ["Sticky sessions", "you need a week to move the state", "uneven load, and a restart loses it all"], see: "load-balancing/8" },
                ],
              },
            },
          ],
          see: ["load-balancing/6"],
        },
        {
          title: "Health and leaving",
          blocks: [
            {
              pairs: [
                ["Check", "every 5 s"],
                ["Out", "3 misses, so about 15 s"],
                ["Back in", "2 good answers"],
                ["Before an update", "no new work, up to 30 s to finish"],
              ],
            },
            { warn: "A check that asks a shared database takes every server out at once." },
            { p: "The balancer needs a twin too. A rented one usually has it: ask." },
          ],
          see: ["load-balancing/9"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Stateless servers",
      lesson: "stateless",
      cards: [
        {
          title: "Where the state goes",
          wide: true,
          blocks: [
            {
              table: {
                head: ["What", "Move it to", "Why"],
                rows: [
                  { cells: ["Sign-ins", "a shared session store, or a signed token", "or every other click asks for a password"], see: "stateless/4" },
                  { cells: ["Uploads, exports", "an object store", "or the file sits on another server’s disk"], see: "stateless/7" },
                  { cells: ["Baskets, lists", "a shared store or the database", "or they come and go"], see: "scaling/7" },
                  { cells: ["Timed jobs", "one scheduler outside the group", "or every server sends the newsletter"], see: "scaling/6" },
                  { cells: ["Private cache", "it may stay", "it fills itself again"], see: "stateless/10" },
                ],
              },
            },
            { tip: "The test: could you switch this server off now, without telling anybody?" },
          ],
          see: ["stateless/2"],
        },
        {
          title: "Autoscaling",
          blocks: [
            {
              list: [
                { text: "Aim for about 60% busy", see: "stateless/8" },
                { text: "It follows the load, minutes late: 2 to be sure, 3 to start", see: "stateless/9" },
                { text: "If you know the hour, schedule the servers", see: "stateless/9" },
                { text: "Set a maximum, or a runaway script spends your money", see: "stateless/9" },
                { text: "More servers mean more database connections", see: "stateless/10" },
              ],
            },
          ],
          see: ["stateless/8"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Caching",
      lesson: "caching",
      cards: [
        {
          title: "Cache-aside and its troubles",
          wide: true,
          blocks: [
            { p: "**Read**: cache, on a miss the database, store with a time to live. **Write**: update the database, then delete the copy." },
            {
              table: {
                head: ["Trouble", "Cure"],
                rows: [
                  { cells: ["Old value after a write", "delete the key; the time to live catches a delete that got lost"], see: "caching/5" },
                  { cells: ["A hot key expires and everyone misses", "one request refills, the others get the old copy a little longer"], see: "caching/7" },
                  { cells: ["Many keys expire together", "add a random bit to each lifetime"], see: "caching/7" },
                  { cells: ["Requests for things that don’t exist", "cache “not found” too, briefly"], see: "caching/3" },
                  { cells: ["The cache restarts empty", "several nodes, warm new ones, shed load while they fill"], see: "caching/9" },
                ],
              },
            },
          ],
          see: ["caching/2"],
        },
        {
          title: "Sizes and rates",
          blocks: [
            {
              pairs: [
                ["A hit", "about 1 ms, for a query of 45"],
                ["90% → 95% hits", "half the database’s reads"],
                ["1 → 4 GB", "19 points more"],
                ["16 → 64 GB", "1 point more"],
              ],
            },
            { p: "Full? Drop what was used least recently." },
            { warn: "First decide how stale each kind of data may be. Then decide where to keep it." },
          ],
          see: ["caching/8"],
        },
      ],
    },
    {
      kind: "cards",
      title: "Content delivery networks",
      lesson: "cdn",
      cards: [
        {
          title: "What may be kept, and for how long",
          wide: true,
          blocks: [
            {
              table: {
                head: ["Content", "Cache-Control", "To change it"],
                rows: [
                  { cells: ["Files with a version in the name", "`public, max-age=31536000`", "publish a new name"], see: "cdn/8" },
                  { cells: ["The page that lists them", "`public, max-age=60`", "wait a minute"], see: "cdn/8" },
                  { cells: ["Same for everybody, changes often", "`public, max-age=60`", "wait a minute"], see: "cdn/10" },
                  { cells: ["One person’s data", "`private, no-store`", "never put it in a shared cache"], see: "cdn/10" },
                  { cells: ["Fixed address, urgent fix", "whatever it had", "purge by address or tag"], see: "cdn/9" },
                ],
              },
            },
          ],
          see: ["cdn/8"],
        },
        {
          title: "Worth knowing",
          blocks: [
            {
              list: [
                { text: "Auckland to Frankfurt and back: 280 ms. To the nearest edge: 12.", see: "cdn/3" },
                { text: "The first visitor at each edge still pays the full distance", see: "cdn/4" },
                { text: "An origin shield turns up to 300 fetches per file into one", see: "cdn/6" },
                { text: "A purge reaches edges, never browsers", see: "cdn/9" },
                { text: "Pages that can’t be cached gain too, from connections kept open", see: "cdn/10" },
                { text: "One city, few files? A cache header may be enough", see: "cdn/11" },
              ],
            },
          ],
          see: ["cdn/3"],
        },
      ],
    },
  ],
};
