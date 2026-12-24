import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const busy = scene({
  nodes: {
    readers: { kind: "users", at: [0, 0], count: 9, label: "Readers" },
    app: { kind: "server", at: [1, 0], load: 35 },
    db: { kind: "db", at: [2, 0], load: 94, state: "hot", tag: { text: "same 200 rows, again", tone: "bad" } },
  },
  links: ["readers <> app", "app <> db | 45 ms"],
  flows: ["req+res 1.4: readers > app", "slow+res 1.6: app > db"],
});

const aside = vary(busy, {
  nodes: {
    cache: { kind: "cache", at: [1, -1], sub: "in memory", load: 20 },
    db: { load: 22, state: undefined, tag: undefined },
  },
  links: ["app <> cache | 1 ms"],
  flows: ["req+res 1.4: readers > app", "req+res 1.8: app > cache", "slow+res 0.25: app > db"],
});

const miss = vary(aside, {
  nodes: { cache: { tag: { text: "article:88 → nothing", tone: "warn" } }, db: { load: 26 } },
  flows: ["req+bad 0.6: app > cache", "slow+res 0.6: app > db", "write 0.6: app > cache"],
  note: { title: "On a miss", rows: ["1  ask the cache", "2  ask the database", "3  keep a copy for 60 s", "4  answer"] },
});

const stale = vary(aside, {
  nodes: {
    editor: { kind: "client", at: [2, 1], label: "Editor" },
    cache: { tag: { text: "title: “Draft”", tone: "bad" } },
    db: { tag: { text: "title: “Final”", tone: "good" } },
  },
  links: ["editor > db | save"],
  flows: ["req+res 1.4: readers > app", "req+res 1.8: app > cache", "write 0.4: editor > db"],
});

const invalidate = vary(stale, {
  nodes: {
    editor: { at: [1, 1] },
    cache: { tag: { text: "article:88 deleted", tone: "good" } },
    db: { tag: undefined },
  },
  unlink: ["editor > db"],
  links: ["editor > app | save"],
  flows: ["write 0.5: editor > app > db", "bad 0.5: app > cache", "req+res 1: readers > app"],
  note: { title: "On a write", rows: ["1  update the database", "2  delete the cached copy", "3  the next read refills it"] },
});

const stampede = vary(aside, {
  nodes: {
    readers: { count: 12, sub: "8,000 a second" },
    cache: { state: "off", tag: { text: "front page expired", tone: "bad" } },
    db: { load: 100, state: "hot", tag: { text: "8,000 identical queries", tone: "bad" } },
    app: { load: 78 },
  },
  flows: ["req 3: readers > app", "req+bad 2: app > cache", "slow 3: app > db"],
});

const single = vary(stampede, {
  nodes: {
    lock: { kind: "lock", at: [1, 1], label: "Refill lock", sub: "one at a time" },
    cache: { state: undefined, tag: { text: "old copy, 2 s more", tone: "warn" } },
    db: { load: 24, state: undefined, tag: { text: "1 query", tone: "good" } },
    app: { load: 40 },
  },
  links: ["app > lock"],
  flows: ["req+res 2.4: readers > app", "req+res 2.4: app > cache", "write 0.3: app > lock", "slow+res 0.3: app > db"],
});

const full = vary(aside, {
  nodes: { cache: { load: undefined, sub: "4 GB, full", tag: { text: "evicting: least recent", tone: "warn" } } },
  flows: ["req+res 1.4: readers > app", "req+res 1.8: app > cache", "write 0.5: app > cache", "slow+res 0.4: app > db"],
  note: {
    title: "Hit rate by cache size",
    rows: [
      { label: "1 GB", value: 71, text: "71%", tone: "warn" },
      { label: "4 GB", value: 90, text: "90%", tone: "good" },
      { label: "16 GB", value: 94, text: "94%", tone: "good" },
      { label: "64 GB", value: 95, text: "95%", tone: "good" },
    ],
  },
});

const down = vary(aside, {
  nodes: {
    cache: { state: "down", load: undefined, tag: { text: "restarting", tone: "bad" } },
    db: { load: 97, state: "hot" },
  },
  links: ["app x> cache"],
  flows: ["req+slow 1.4: readers > app", "slow+res 2: app > db"],
});

export const caching: Lesson = {
  id: "caching",
  title: "Caching",
  summary: "Hold the most-asked answers within arm’s reach, and know when to throw them away.",
  minutes: 9,
  level: "beginner",
  reads: ["systems-at-scale/04-caching-with-care"],
  metrics: [
    { key: "p95", label: "p95 latency", unit: "ms", warn: 150, bad: 300 },
    { key: "hit", label: "Cache hits", unit: "%", warn: 80, bad: 50 },
    { key: "db", label: "Database load", unit: "%", warn: 65, bad: 85 },
  ],
  goals: [
    { text: "Read through a cache without changing the database", step: 2 },
    { text: "Keep copies from going out of date", step: 5 },
    { text: "Stop a popular key from taking the database down", step: 7 },
    { text: "Size a cache, and survive losing it", step: 9 },
  ],
  steps: [
    {
      title: "The database keeps answering the same question",
      short: "Repetition",
      kind: "problem",
      body: [
        "A magazine site has a million articles, but today almost everyone is reading the same two hundred. For each visit the database finds the row, joins the author, counts the comments, and forgets it all.",
        "At **94% load** the queries start waiting for each other. The page still works. It is just slow for everybody at once.",
      ],
      aside: { kind: "key", text: "Traffic is rarely even. A small share of the data gets most of the reads, and that is the opening a cache uses." },
      metrics: { p95: 420, hit: "–", db: 94 },
      scene: busy,
    },
    {
      title: "Ask memory first",
      short: "Cache-aside",
      kind: "build",
      body: [
        "Put a [[cache]] beside the app: a store that keeps recent answers in memory. The app looks there first and only bothers the database when the cache has nothing.",
        "This arrangement is called [[cache-aside]], because the cache sits next to the read path and your code decides what goes in it. A read from memory takes about a millisecond; the query took forty-five.",
      ],
      changed: ["+ An in-memory cache next to the app", "~ Database load: 94% → 22%"],
      metrics: { p95: 38, hit: 92, db: 22 },
      scene: aside,
    },
    {
      title: "What a miss costs",
      short: "A miss",
      kind: "detail",
      body: [
        "The first reader of any article finds the cache empty. That [[cache miss]] is slower than having no cache at all: one trip to find nothing, one to the database, one to store the result.",
        "The entry is stored with a [[time to live]], here 60 seconds, after which it removes itself. Short lives keep data fresh; long lives keep the database quiet.",
      ],
      aside: { kind: "tip", text: "Cache answers that say “not found” too, briefly. Otherwise requests for things that don’t exist go straight through every time." },
      metrics: { p95: 52, hit: 92, db: 26 },
      scene: miss,
    },
    {
      title: "The copy is wrong now",
      short: "Stale copy",
      kind: "problem",
      body: [
        "An editor fixes a headline. The database has the new title, but readers keep getting the old one, because the app never asks the database while a copy exists.",
        "Every cache has this problem. You have made a second copy of the truth, and nothing tells it when the first one changes.",
      ],
      metrics: { p95: 38, hit: 92, db: 22 },
      scene: stale,
    },
    {
      title: "Delete, don’t update",
      short: "Invalidate",
      kind: "build",
      body: [
        "Send writes through the app. It updates the database, then **deletes** the cached copy. The next reader misses, and refills the cache with the new title. This is [[cache invalidation]].",
        "Writing the new value into the cache looks tidier, but two edits at the same moment can finish in a different order in each store, and the loser stays there until it expires. Deleting has no order to get wrong.",
      ],
      changed: ["~ Edits go through the app", "+ Every write deletes the key it touched"],
      aside: { kind: "careful", text: "Keep the time to live even with invalidation in place. It is the safety net for the delete that got lost." },
      metrics: { p95: 40, hit: 90, db: 25 },
      scene: invalidate,
    },
    {
      title: "Everybody misses at the same moment",
      short: "Stampede",
      kind: "problem",
      body: [
        "The front page is one cache entry, read 8,000 times a second. At noon it expires. Until somebody refills it, every one of those requests misses, and each runs the same heavy query.",
        "This is a [[cache stampede]]. The database slows down, so the refill takes longer, so more requests miss.",
      ],
      metrics: { p95: 2400, hit: 0, db: 100 },
      scene: stampede,
    },
    {
      title: "Let one request do the work",
      short: "One refill",
      kind: "build",
      body: [
        "The first request to miss takes a small lock and runs the query. The others don’t queue behind it: they are given the expired copy, which stays usable for a couple of seconds more.",
        "It also helps to add a little randomness to every expiry time. Entries that were stored together then don’t vanish together.",
      ],
      changed: ["+ One refill at a time, per key", "+ Expired copies served while refilling", "~ 8,000 queries → 1"],
      metrics: { p95: 41, hit: 99, db: 24 },
      scene: single,
    },
    {
      title: "How big should it be?",
      short: "Size",
      kind: "tradeoff",
      body: [
        "Memory is finite, so a full cache has to drop something to store something. Dropping the entry nobody has touched for longest, [[least recently used]], suits most traffic.",
        "Size has sharply falling returns. Going from 1 to 4 GB buys nineteen points of hit rate here. Going from 16 to 64 buys one.",
      ],
      aside: { kind: "tip", text: "Look at misses, not hits. From 90% to 95% sounds small, but it halves the queries that reach the database." },
      metrics: { p95: 38, hit: 90, db: 27 },
      scene: full,
    },
    {
      title: "The day the cache restarts",
      short: "Losing it",
      kind: "detail",
      body: [
        "Memory is emptied by a restart, and all the traffic the cache was absorbing lands on a database that hasn’t seen that much in months. A cache added for speed has quietly become something you can’t run without.",
        "Plan for it: run more than one cache node so that a failure loses only a slice, warm a new one before it takes traffic, and shed load while it fills.",
      ],
      metrics: { p95: 460, hit: 0, db: 97 },
      scene: down,
    },
    {
      title: "Caching, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Look in the cache, fall back to the database, keep a copy with an expiry time. Delete the copy whenever the truth changes.",
        "Then guard the edges: one refill at a time for hot keys, enough memory for the working set and no more, and a database that can survive a cold start.",
      ],
      aside: { kind: "key", text: "A cache trades freshness for speed. Decide how stale each kind of data may be before you decide where to keep it." },
      metrics: { p95: 38, hit: 92, db: 22 },
      scene: aside,
    },
  ],
};
