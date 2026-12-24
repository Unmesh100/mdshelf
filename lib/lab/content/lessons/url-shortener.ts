import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const brief = scene({
  nodes: {
    clickers: { kind: "users", at: [0, -0.7], count: 11, label: "People clicking" },
    makers: { kind: "users", at: [0, 0.8], count: 2, label: "Shops making links" },
    app: { kind: "server", at: [1.4, 0], state: "ghost", label: "Something" },
    db: { kind: "db", at: [2.6, 0], state: "ghost", label: "Somewhere" },
  },
  links: ["clickers <> app @x", "makers <> app @x", "app <> db"],
  flows: ["req+res 2: clickers > app", "write 0.3: makers > app"],
  note: { title: "On a napkin", rows: [["new links", "12 /s"], ["clicks", "1,200 /s"], ["evening peak", "6,000 /s"], ["after 5 years", "1.8 billion"], ["that weighs", "0.9 TB"]] },
});

const smallest = vary(brief, {
  nodes: {
    app: { state: undefined, label: "App servers", load: 38 },
    db: { state: undefined, label: "Links", load: 71 },
  },
  flows: ["req+res 2: clickers > app > db", "write 0.3: makers > app > db"],
  note: { title: "links", rows: [["code", "6vgb53D"], ["goes to", "bloom.example/…"], ["owner", "Bloom & Co"], ["made", "12 May"]] },
});

const redirect = scene({
  nodes: {
    clickers: { kind: "client", at: [0, 0], label: "One browser" },
    app: { kind: "server", at: [1.6, -0.9], label: "App servers", tag: "302 Found" },
    shop: { kind: "external", at: [1.8, 0.5], label: "bloom.example", icon: "page", sub: "the real page" },
  },
  links: ["clickers <> app | 1  /6vgb53D", "clickers <> shop | 2  /spring-sale"],
  flows: ["req+res 0.8: clickers > app", "req+res 0.8: clickers > shop"],
  note: { title: "Two kinds of redirect", rows: [["301", "browser remembers"], ["302", "browser asks again"]] },
});

const length = scene({
  nodes: {
    five: { kind: "queue", at: [0, -1.2], tone: "red", fill: [5, 7], label: "5 characters", sub: "0.9 billion codes", tag: { text: "runs out in year 3", tone: "bad" } },
    six: { kind: "queue", at: [0, 0], tone: "ochre", fill: [6, 7], label: "6 characters", sub: "57 billion codes", tag: { text: "1 in 32 is used", tone: "warn" } },
    seven: { kind: "queue", at: [0, 1.2], tone: "green", fill: [7, 7], label: "7 characters", sub: "3.5 trillion codes", tag: { text: "1 in 2,000 is used", tone: "good" } },
  },
});

const clash = scene({
  nodes: {
    makers: { kind: "client", at: [0, -0.7], label: "Bloom & Co", sub: "/spring-sale" },
    makers2: { kind: "client", at: [0, 0.8], label: "Hansen Bikes", sub: "/service-day" },
    app: { kind: "server", at: [1.4, 0], label: "App servers", tag: "hash, keep 7 characters" },
    db: { kind: "db", at: [2.7, 0], label: "Links", tag: { text: "6vgb53D is taken", tone: "bad" } },
  },
  links: ["makers > app @x", "makers2 > app @x", "app <> db"],
  flows: ["write+res 0.5: makers > app > db", "write 0.5: makers2 > app", "write+bad 0.5: app > db"],
  note: { title: "On a clash", rows: ["1  hash the address", "2  insert: refused", "3  add a random bit", "4  hash again, insert"] },
});

const blocks = scene({
  nodes: {
    makers: { kind: "users", at: [0, 0], count: 3, label: "Shops making links" },
    app: { kind: "server", at: [1.3, -1.25], label: "App server 1", tag: { text: "40,000 to 40,999", tone: "good" } },
    app2: { kind: "server", at: [1.3, 1.25], label: "App server 2", tag: { text: "41,000 to 41,999", tone: "good" } },
    tickets: { kind: "lock", at: [1.3, 0], label: "Number desk", icon: "flag", sub: "next: 42,000" },
    db: { kind: "db", at: [2.6, 0], label: "Links" },
  },
  links: ["makers > app", "makers > app2", "app <~> tickets | 1,000 more", "app2 <~> tickets", "app > db", "app2 > db"],
  flows: ["write+res 1.2: makers > app|app2", "write 1.2: app|app2 > db", "ping+res 0.15: app > tickets"],
});

const guess = scene({
  nodes: {
    clickers: { kind: "client", at: [0, 0], label: "Nosy visitor", tag: { text: "…pb, …pc, …pd, …", tone: "bad" } },
    app: { kind: "server", at: [1.4, 0], label: "App servers", tag: { text: "scramble, then encode", tone: "good" } },
    db: { kind: "db", at: [2.6, 0], label: "Links" },
  },
  links: ["clickers <> app", "app <> db"],
  flows: ["req+bad 1.6: clickers > app"],
  note: { title: "number → plain → scrambled", rows: [["40,001", "0000apb  6vgb53D"], ["40,002", "0000apc  yjVWEdk"], ["40,003", "0000apd  08BIdn1"]] },
});

const cached = scene({
  nodes: {
    clickers: { kind: "users", at: [0, 0], count: 12, label: "People clicking", sub: "6,000 a second" },
    app: { kind: "server", at: [1.3, 0], label: "App servers", load: 44 },
    cache: { kind: "cache", at: [1.3, -1.3], label: "Links in memory", sub: "97% of clicks" },
    db: { kind: "db", at: [2.6, 0], label: "Links", load: 9, tag: { text: "180 a second", tone: "good" } },
  },
  links: ["clickers <> app", "app <> cache", "app <> db"],
  flows: ["req+res 2: clickers > app", "req+res 2: app > cache", "slow+res 0.2: app > db"],
});

const noShards = vary(cached, {
  nodes: {
    clickers: { sub: undefined },
    app: { load: undefined },
    cache: { sub: undefined },
    db: { at: [2.5, 0], label: "Primary", tag: undefined, load: 7 },
    copy1: { kind: "db", at: [3.7, -0.6], label: "Replica", load: 5 },
    copy2: { kind: "db", at: [3.7, 0.6], label: "Replica", load: 5 },
    shard1: { kind: "db", at: [1.8, 1.35], label: "Shard A", state: "ghost" },
    shard2: { kind: "db", at: [2.8, 1.35], label: "Shard B", state: "ghost" },
  },
  links: ["db ~> copy1", "db ~> copy2"],
  flows: ["req+res 2: clickers > app > cache", "slow+res 0.2: app > db", "event 0.4: db > copy1|copy2"],
  note: { title: "Room left on one machine", rows: [{ label: "Disk", value: 12, text: "0.9 of 8 TB", tone: "good" }, { label: "Reads", value: 2, text: "180 /s", tone: "good" }, { label: "Writes", value: 1, text: "12 /s", tone: "good" }] },
});

const counting = vary(cached, {
  nodes: {
    clickers: { sub: undefined },
    app: { load: undefined },
    cache: { sub: undefined },
    db: { load: undefined, tag: undefined },
    clicks: { kind: "log", at: [1.3, 1.3], label: "Clicks", fill: [5, 7] },
    counter: { kind: "worker", at: [2.6, 1.3], label: "Counter", sub: "adds up each minute" },
    stats: { kind: "db", at: [3.8, 1.3], label: "Statistics", tone: "blue" },
  },
  links: ["app > clicks", "clicks > counter", "counter > stats"],
  flows: ["req+res 2: clickers > app", "req+res 1.4: app > cache", "event 2: app > clicks > counter", "write 0.3: counter > stats"],
});

const abuse = scene({
  nodes: {
    makers: { kind: "users", at: [0, 0], count: 3, label: "Shops making links", sub: "100 an hour each" },
    app: { kind: "server", at: [1.4, 0], label: "App servers" },
    check: { kind: "auth", at: [1.4, -1.3], label: "Link check", icon: "shield" },
    lists: { kind: "external", at: [2.6, -1.3], label: "Known bad sites" },
    db: { kind: "db", at: [2.6, 0], label: "Links", tag: { text: "yjVWEdk: switched off", tone: "bad" } },
    cache: { kind: "cache", at: [1.4, 1.2], label: "Links in memory", tag: { text: "yjVWEdk removed", tone: "good" } },
  },
  links: ["makers <> app", "app <> check", "check <> lists", "app <> db", "app <> cache"],
  flows: ["write+res 0.6: makers > app", "req+res 0.6: app > check > lists", "write 0.5: app > db", "write 0.3: app > cache"],
});

const regions = scene({
  nodes: {
    lima: { kind: "zone", at: [1.15, -1.2], size: [3.3, 1.2], label: "Lima", tone: "green" },
    frankfurt: { kind: "zone", at: [1.15, 1.2], size: [3.3, 1.2], label: "Frankfurt", tone: "blue" },
    clickers: { kind: "phone", at: [0, -1.2], label: "Phone in Cusco" },
    app2: { kind: "server", at: [1.15, -1.2], label: "App servers", tag: { text: "answers in 40 ms", tone: "good" } },
    copy1: { kind: "db", at: [2.3, -1.2], label: "Copy of the links" },
    clickers2: { kind: "phone", at: [0, 1.2], label: "Phone in Oslo" },
    app: { kind: "server", at: [1.15, 1.2], label: "App servers" },
    db: { kind: "db", at: [2.3, 1.2], label: "Links", sub: "new ones go here" },
  },
  links: ["clickers <> app2", "app2 <> copy1", "clickers2 <> app", "app <> db", "db ~> copy1 | within a second"],
  flows: ["req+res 1.5: clickers > app2 > copy1", "req+res 1.5: clickers2 > app > db", "event 0.4: db > copy1"],
});

const finished = scene({
  nodes: {
    clickers: { kind: "users", at: [0, 0], count: 11, label: "People clicking" },
    makers: { kind: "users", at: [0, 1.3], count: 2, label: "Shops making links" },
    app: { kind: "server", at: [1.3, 0], label: "App servers", sub: "in four regions" },
    cache: { kind: "cache", at: [1.3, -1.3], label: "Links in memory" },
    tickets: { kind: "lock", at: [2.6, -1.3], label: "Number desk", icon: "flag" },
    db: { kind: "db", at: [2.6, 0], label: "Links", sub: "a copy in each region" },
    clicks: { kind: "log", at: [1.3, 1.3], label: "Clicks", fill: [4, 7] },
    stats: { kind: "db", at: [2.6, 1.3], label: "Statistics", tone: "blue" },
  },
  links: ["clickers <> app", "makers <> app @z", "app <> cache", "app <~> tickets", "app <> db", "app > clicks", "clicks > stats"],
  flows: ["req+res 2: clickers > app > cache", "write 0.3: makers > app > db", "event 1.2: app > clicks > stats", "ping+res 0.1: app > tickets"],
});

export const urlShortener: Lesson = {
  id: "url-shortener",
  title: "A URL shortener",
  summary: "One small table and a redirect, taken seriously: numbers, codes, caching, counting and abuse.",
  minutes: 12,
  level: "intermediate",
  metrics: [
    { key: "p95", label: "Redirect p95", unit: "ms", warn: 220, bad: 500 },
    { key: "reads", label: "Database reads", unit: "/s", warn: 4000, bad: 8000 },
    { key: "create", label: "Making a link", unit: "ms", warn: 300, bad: 1000 },
  ],
  goals: [
    { text: "Turn a one-line idea into numbers you can design for", step: 1 },
    { text: "Make short codes that never clash and can’t be guessed", step: 7 },
    { text: "Serve clicks from memory, and count them without slowing them", step: 10 },
    { text: "Recognise when a design needs less, not more", step: 9 },
  ],
  steps: [
    {
      title: "What are we building?",
      short: "The brief",
      kind: "problem",
      body: [
        "Shops print short links on posters and receipts, and send them in text messages. Someone types `kort.example/6vgb53D` and lands on the shop’s page. Shops also want to know how many people came.",
        "They make 30 million links a month, about 12 a second. Each is clicked 100 times on average, so clicks outnumber new links **a hundred to one**. Whatever we build, it is mostly for reading.",
      ],
      aside: { kind: "key", text: "Do this arithmetic before drawing anything. It already says: few writes, many small reads, and less than a terabyte in five years." },
      metrics: { p95: "–", reads: "–", create: "–" },
      scene: brief,
    },
    {
      title: "The smallest thing that works",
      short: "One table",
      kind: "build",
      body: [
        "One table with the code as its primary key. Making a link inserts a row. Clicking one looks up a single row by key, which is the kindest question you can ask a database.",
        "This would run happily for a long time. At the evening peak it answers 6,000 lookups a second, and gets rather busy. Remember this version: everything after it has to earn its place.",
      ],
      changed: ["+ Two endpoints: make a link, follow a link", "+ A table from code to address"],
      metrics: { p95: 240, reads: 6000, create: 25 },
      scene: smallest,
    },
    {
      title: "What the browser is told",
      short: "301 or 302",
      kind: "detail",
      body: [
        "Following a link is an [[HTTP redirect]]: a tiny answer that says “go there instead”. With status `301`, permanent, browsers may remember it and never ask again. With `302`, temporary, they come back each time.",
        "Remembering would save us traffic. It would also hide repeat clicks from the shop, and make a wrong address impossible to correct. Shops pay for both of those, so we choose **302**.",
      ],
      metrics: { p95: 240, reads: 6000, create: 25 },
      scene: redirect,
    },
    {
      title: "How short can it be?",
      short: "Code length",
      kind: "idea",
      body: [
        "Digits plus small and capital letters make 62 characters, an alphabet known as [[base62]]. Each extra character multiplies the number of codes by 62. We need 1.8 billion in five years.",
        "Five characters run out in the third year. Six would do. Seven leaves so much empty space that a code somebody makes up almost never exists, which will matter in a moment.",
      ],
      aside: { kind: "tip", text: "For codes that people read aloud or copy by hand, drop look-alikes such as 0 and O, 1 and l. You lose a few symbols and many support calls." },
      metrics: { p95: 240, reads: 6000, create: 25 },
      scene: length,
    },
    {
      title: "Hash the address, hope for the best",
      short: "Hashing",
      kind: "problem",
      body: [
        "The first idea is usually to hash the long address and keep seven characters. Sooner or later two addresses give the same seven, a [[hash collision]]. With 1.8 billion codes in use it happens to one new link in 2,000: about **500 a day**.",
        "A unique key catches them, and you try again with something random added. That works, and plenty of services stop here. One oddity: two shops linking to the same page get the same code, and share its statistics.",
      ],
      metrics: { p95: 240, reads: 6000, create: 34 },
      scene: clash,
    },
    {
      title: "Hand out numbers instead",
      short: "Number blocks",
      kind: "build",
      body: [
        "Give every link a number, and write the number in base62. Different numbers give different codes, so there is nothing left to check. To avoid asking for each one, an app server takes a **block of 1,000** and works through it.",
        "If a server restarts, the rest of its block is lost. With 3.5 trillion numbers to spend, nobody will miss them. Even if the number desk is away for ten minutes, there is a block in hand.",
      ],
      changed: ["+ A number desk that hands out blocks of 1,000", "- Clashes, and the retry code for them"],
      metrics: { p95: 240, reads: 6000, create: 20 },
      scene: blocks,
    },
    {
      title: "Numbers have neighbours",
      short: "Guessing",
      kind: "detail",
      body: [
        "If one link ends in `apb`, the next one made ends in `apc`. Anyone can walk through them all, reading every shop’s unreleased offers and counting its sales on the way.",
        "So scramble the number first, with a calculation that can be reversed: here, multiplying by a large secret number and keeping the remainder. Each number still gets its own code, but neighbours no longer look related.",
      ],
      changed: ["+ Numbers are scrambled before they become codes"],
      aside: { kind: "careful", text: "Scrambling hides the order. It doesn’t make a link private. If a page must stay secret, the page itself has to ask who is there." },
      metrics: { p95: 240, reads: 6000, create: 20 },
      scene: guess,
    },
    {
      title: "Answer most clicks from memory",
      short: "Cache",
      kind: "build",
      body: [
        "Links are about the best thing you can cache. They are tiny, they hardly ever change, and today’s clicks fall mostly on links made this week. A cache of 20 GB catches **97%** of them.",
        "Database reads fall from 6,000 a second to 180. The slowest clicks improve only a little, from 240 to 190 ms. What is left is mostly distance: those people are far away.",
      ],
      changed: ["+ A cache in front of the links table", "~ Database reads at peak: 6,000/s → 180/s"],
      metrics: { p95: 190, reads: 180, create: 20 },
      scene: cached,
    },
    {
      title: "Do we need to shard?",
      short: "No shards",
      kind: "tradeoff",
      body: [
        "It is tempting to spread the links over ten databases. Look at the numbers first: 0.9 TB in five years, 12 writes and 180 reads a second. One machine does that half asleep.",
        "What it needs is a **second and third copy**, so that a broken disk doesn’t take every printed poster with it. If the service grew fifty times, a key-value store split by code would suit it well, since every question is “what is behind this code?”.",
      ],
      changed: ["+ Two replicas, for safety rather than speed"],
      metrics: { p95: 190, reads: 180, create: 20 },
      scene: noShards,
    },
    {
      title: "Count clicks without slowing them",
      short: "Counting",
      kind: "build",
      body: [
        "Adding one to a counter in the `links` row would bring back 6,000 writes a second, many of them queuing for the same popular row. The person clicking would wait for our bookkeeping.",
        "Instead the app sends the redirect at once and drops a small note in a log: code, time, country. A counter reads the log, adds up each minute, and writes one row per link. Statistics are a minute old, and nobody minds.",
      ],
      changed: ["+ A log of clicks", "+ A counter that writes one total per link and minute"],
      metrics: { p95: 190, reads: 180, create: 20 },
      scene: counting,
    },
    {
      title: "Somebody will misuse it",
      short: "Abuse",
      kind: "detail",
      body: [
        "Short links hide where they go, and scammers like that. So each new address is checked against lists of known bad sites, each shop has an hourly limit, and older links are checked again later, since a page can turn bad after a week.",
        "A bad link is **switched off, not deleted**. It answers “gone”, and its code is never given to anybody else. Its cached copy must be removed too, or it keeps working for as long as that lives.",
      ],
      changed: ["+ A check when a link is made, and again later", "+ A limit per shop"],
      metrics: { p95: 190, reads: 180, create: 120 },
      scene: abuse,
    },
    {
      title: "Bring the answer closer",
      short: "Regions",
      kind: "build",
      body: [
        "A click from Peru crosses an ocean and back for a reply of two hundred bytes. So run a few app servers in four regions, each with its own copy of the links, and send people to the nearest. New links are still made in one place and copied out within a second.",
        "Now p95 is **45 ms**. If a link is clicked before its copy has arrived, the region asks home. A link we switch off lives a second longer far away.",
      ],
      changed: ["+ App servers and a copy of the links in four regions", "~ p95: 190 → 45 ms"],
      aside: { kind: "tip", text: "A CDN in front helps less than you’d expect here. Most links are clicked too rarely to be waiting in a cache near the person clicking." },
      metrics: { p95: 45, reads: 60, create: 120 },
      scene: regions,
    },
    {
      title: "The whole thing",
      short: "Recap",
      kind: "recap",
      body: [
        "Numbers from a desk, scrambled and written in base62. One table, a cache in front of it, and copies near the people clicking, because links hardly ever change. Clicks counted on the side.",
        "Every part after step 2 came from a number or from a person: the peak, the distance, the nosy visitor, the scammer. The parts we left out, like shards, had neither.",
      ],
      aside: { kind: "key", text: "When reads outnumber writes a hundred to one and the data never changes, copies are cheap. Put them as close to the reader as you can." },
      metrics: { p95: 45, reads: 60, create: 120 },
      scene: finished,
    },
  ],
};
