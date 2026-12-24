import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const brief = scene({
  nodes: {
    reader: { kind: "phone", at: [0, -0.7], label: "Mira", sub: "opens her feed" },
    author: { kind: "phone", at: [0, 0.7], label: "Jon", sub: "posts a photo" },
    app: { kind: "server", at: [1.3, 0], label: "Something", state: "ghost" },
  },
  links: ["reader <> app", "author > app"],
  flows: ["req+res 1.8: reader > app", "write 0.3: author > app"],
  note: { title: "At the evening peak", rows: [["feeds opened", "3,000 /s"], ["posts", "70 /s"], ["people follow", "about 200"], ["most followed", "4 million"]] },
});

const pull = vary(brief, {
  nodes: {
    app: { label: "App servers", state: undefined },
    follows: { kind: "db", at: [2.7, -0.8], label: "Follows", tone: "violet" },
    posts: { kind: "db", at: [2.7, 0.8], label: "Posts" },
  },
  links: ["reader <> app @x", "author > app @x", "app <> follows", "app <> posts"],
  flows: ["req+res 0.9: reader > app", "req+res 0.9: app > follows", "req+res 1.8: app > posts", "write 0.2: author > app > posts"],
  note: { title: "Building Mira’s feed", rows: ["1  whom does she follow?", "2  latest posts of each", "3  sort by time", "4  keep the first 20"] },
});

const pullHot = vary(pull, {
  nodes: {
    reader: { kind: "users", count: 12, label: "Everybody", sub: "home from the hills" },
    app: { load: 88 },
    follows: { load: 52 },
    posts: { load: 100, state: "hot", tag: { text: "600,000 lookups a second", tone: "bad" } },
  },
  flows: ["req+slow 2: reader > app", "req+res 0.8: app > follows", "slow+slow 3: app > posts"],
});

const push = scene({
  nodes: {
    reader: { kind: "phone", at: [0, -0.7], label: "Mira" },
    author: { kind: "phone", at: [0, 0.7], label: "Jon" },
    app: { kind: "server", at: [1.2, 0], label: "App servers" },
    posts: { kind: "db", at: [1.2, -1.4], label: "Posts" },
    jobs: { kind: "queue", at: [2.4, 0.7], label: "To deliver", fill: [2, 7] },
    workers: { kind: "worker", at: [3.6, 0.7], label: "Fan-out workers" },
    feeds: { kind: "cache", at: [3.6, -0.7], label: "Ready-made feeds", tag: { text: "one list per person", tone: "good" } },
  },
  links: ["reader <> app", "author > app", "app > posts", "app > jobs", "jobs > workers", "workers > feeds", "app <> feeds"],
  flows: ["req+res 1.6: reader > app > feeds", "write 0.3: author > app > posts", "event 0.4: app > jobs > workers", "write 2: workers > feeds"],
});

const hydrate = scene({
  nodes: {
    reader: { kind: "phone", at: [0, 0], label: "Mira", tag: { text: "20 posts, 75 ms", tone: "good" } },
    app: { kind: "server", at: [1.2, 0], label: "App servers" },
    feeds: { kind: "cache", at: [2.5, -1.3], label: "Ready-made feeds", sub: "only IDs" },
    postCache: { kind: "cache", at: [2.5, 0], label: "Recent posts", tone: "plum", sub: "text, photo links" },
    people: { kind: "cache", at: [2.5, 1.3], label: "People", tone: "violet", sub: "names, faces" },
    posts: { kind: "db", at: [3.7, 0], label: "Posts" },
  },
  links: ["reader <> app", "app <> feeds | 1", "app <> postCache | 2", "app <> people | 2", "postCache ~> posts"],
  flows: ["req+res 1: reader > app", "req+res 1: app > feeds", "req+res 1: app > postCache", "req+res 1: app > people", "slow+res 0.1: postCache > posts"],
  note: { title: "feed:mira", rows: ["90122  Jon", "90117  Trail Club", "90098  Aisha", "…", "at most 800 of these"] },
});

const celebrity = vary(push, {
  nodes: {
    author: { kind: "phone", label: "Famous climber", tag: { text: "4 million followers", tone: "bad" } },
    jobs: { fill: [7, 7], state: "hot" },
    workers: { load: 100, tag: { text: "80 seconds of work", tone: "bad" } },
    feeds: { tag: undefined },
  },
  flows: ["req+res 1: reader > app > feeds", "write 0.3: author > app", "event 1.2: app > jobs", "slow 1: jobs > workers", "write 3: workers > feeds"],
});

const hybrid = vary(push, {
  nodes: {
    author: { label: "Famous climber" },
    jobs: { fill: [1, 7] },
    workers: { load: 31 },
    big: { kind: "cache", at: [2.4, -1.4], label: "Big accounts", tone: "orange", tag: { text: "fetched, not delivered", tone: "good" } },
    feeds: { at: [3.6, -0.5], tag: undefined },
  },
  links: ["app <> big"],
  flows: ["req+res 1.4: reader > app > feeds", "req+res 1.4: app > big", "write 0.3: author > app > big", "event 0.3: app > jobs > workers", "write 0.8: workers > feeds"],
});

const empty = scene({
  nodes: {
    workers: { kind: "worker", at: [0, 0], label: "Fan-out workers", load: 16 },
    active: { kind: "users", at: [1.6, -1.3], count: 9, label: "Here this fortnight", sub: "18 million" },
    gone: { kind: "users", at: [1.6, 1.3], count: 11, label: "Not seen lately", sub: "22 million", state: "off", tag: "no deliveries" },
    feeds: { kind: "cache", at: [2.9, -1.3], label: "Ready-made feeds" },
    rebuild: { kind: "server", at: [2.9, 1.3], label: "Rebuild on return", sub: "once, by asking" },
  },
  links: ["workers > active @y", "workers .. gone @y", "active <> feeds", "gone ~> rebuild", "rebuild > feeds"],
  flows: ["write 2: workers > active", "req+res 1: active > feeds", "slow 0.2: gone > rebuild > feeds"],
  note: { title: "Accounts last seen", rows: [{ label: "today", value: 25, text: "25%", tone: "good" }, { label: "14 days", value: 45, text: "45%", tone: "good" }, { label: "longer ago", value: 55, text: "55%", tone: "warn" }] },
});

const ranked = scene({
  nodes: {
    reader: { kind: "phone", at: [0, 0], label: "Mira" },
    app: { kind: "server", at: [1.2, 0], label: "App servers" },
    feeds: { kind: "cache", at: [1.2, -1.3], label: "Ready-made feeds", sub: "500 candidates" },
    model: { kind: "model", at: [2.5, 0], label: "Ranking", sub: "a score for each", tag: "+ 40 ms" },
    likes: { kind: "db", at: [3.7, 0], label: "What Mira likes", tone: "violet" },
  },
  links: ["reader <> app | best 20", "app <> feeds", "app <> model", "model <> likes"],
  flows: ["req+res 1.2: reader > app", "req+res 1.2: app > feeds", "req+res 1.2: app > model > likes"],
  note: {
    title: "Will she stop for it?",
    rows: [
      { label: "Jon, her route", value: 86, text: "0.86", tone: "good" },
      { label: "Aisha, a cake", value: 52, text: "0.52", tone: "warn" },
      { label: "Club, a notice", value: 17, text: "0.17", tone: "plain" },
    ],
  },
});

const paging = scene({
  nodes: {
    reader: { kind: "phone", at: [0, 0], label: "Mira", sub: "scrolling", tag: "older than 90071?" },
    app: { kind: "server", at: [1.3, 0], label: "App servers" },
    feeds: { kind: "log", at: [2.7, 0], label: "feed:mira", tone: "green", fill: [6, 7], tag: { text: "3 new ones on top", tone: "warn" } },
    workers: { kind: "worker", at: [2.7, -1.2], label: "Fan-out workers" },
  },
  links: ["reader <> app", "app <> feeds", "workers > feeds"],
  flows: ["req+res 1: reader > app > feeds", "write 0.5: workers > feeds"],
  note: { title: "Asking for page 2", rows: [["skip 20", "3 posts seen twice"], ["after 90071", "the next 20"]] },
});

const checks = vary(hydrate, {
  nodes: {
    reader: { tag: { text: "never sees 90117", tone: "good" } },
    app: { tag: { text: "check, then show", tone: "good" } },
    feeds: { sub: "still lists 90117" },
    postCache: { tag: { text: "90117 deleted", tone: "bad" }, sub: undefined },
    people: { label: "Who may see what", icon: "key", sub: "blocks, private" },
    posts: null,
  },
  links: ["app <> feeds", "app <> postCache", "app <> people"],
  flows: ["req+res 1: reader > app", "req+res 1: app > feeds", "req+bad 1: app > postCache", "req+res 1: app > people"],
});

const finished = vary(hybrid, {
  nodes: {
    author: { label: "Jon" },
    workers: { load: undefined, sub: "for active readers" },
    big: { tag: undefined },
    app: { sub: "merge, check, rank" },
    feeds: { sub: "800 IDs each" },
  },
  flows: ["req+res 1.4: reader > app > feeds", "req+res 1.4: app > big", "write 0.3: author > app > posts", "event 0.4: app > jobs > workers", "write 1.2: workers > feeds"],
});

export const newsFeed: Lesson = {
  id: "news-feed",
  title: "A news feed",
  summary: "Work when a post is made, or work when a feed is opened? Followers decide, and one climber has 4 million.",
  minutes: 11,
  level: "intermediate",
  metrics: [
    { key: "p95", label: "Feed p95", unit: "ms", warn: 250, bad: 800 },
    { key: "lookups", label: "Lookups per feed", warn: 50, bad: 200 },
    { key: "reach", label: "Reaches all in", unit: "s", warn: 15, bad: 60 },
  ],
  goals: [
    { text: "Compare building a feed when it is read and when posts are made", step: 4 },
    { text: "Handle the few accounts that everyone follows", step: 7 },
    { text: "Page through a list that keeps moving", step: 10 },
    { text: "Keep deleted and private posts out of ready-made feeds", step: 11 },
  ],
  steps: [
    {
      title: "What are we building?",
      short: "The brief",
      kind: "problem",
      body: [
        "Trailhead is an app for hikers. You follow people, they post photos of their walks, and your feed shows the latest from all of them. Ten million people open it every day, about eight times each.",
        "At the evening peak that makes 3,000 feeds opened a second, against 70 posts. People follow about 200 others. One climber is followed by **four million**. Keep her in mind.",
      ],
      aside: { kind: "key", text: "Two numbers shape this design: forty feeds are opened for every post made, and the largest account is 20,000 times the size of the usual one." },
      metrics: { p95: "–", lookups: "–", reach: "–" },
      scene: brief,
    },
    {
      title: "Ask when somebody looks",
      short: "On read",
      kind: "build",
      body: [
        "The direct way: when Mira opens her feed, find the people she follows, collect what each has posted lately, sort it all and keep twenty. This is [[fan-out on read]], or pull.",
        "Posting costs next to nothing, one row. A new post is in every feed the moment it is saved, because feeds don’t exist until someone asks. While the app is small, build it this way.",
      ],
      changed: ["+ Tables for posts and for who follows whom", "+ Feeds are put together on request"],
      metrics: { p95: 140, lookups: 201, reach: 0 },
      scene: pull,
    },
    {
      title: "Two hundred questions per feed",
      short: "Too many reads",
      kind: "problem",
      body: [
        "Every feed asks for the latest posts of 200 people. Multiply by 3,000 feeds a second and the posts table gets **600,000 lookups a second** at the moment everyone is home from the hills.",
        "Most of that work is repeated. Mira opened her feed ten minutes ago, and since then three of her 200 people have posted. We searched all of them again anyway.",
      ],
      metrics: { p95: 1400, lookups: 201, reach: 0 },
      scene: pullHot,
    },
    {
      title: "Deliver each post instead",
      short: "On write",
      kind: "build",
      body: [
        "Turn it around. Keep a ready-made list for every person. When Jon posts, workers add his post to the lists of all his followers. This is [[fan-out on write]], or push. Opening a feed is now one lookup.",
        "The deliveries: 70 posts × 200 followers = 14,000 small writes a second, far fewer than 600,000 reads. They happen behind a queue, so Jon doesn’t wait for them. His friends see the photo about two seconds later.",
      ],
      changed: ["+ A list per person, kept in memory", "+ Workers that deliver new posts to those lists", "~ Lookups per feed: 201 → 1"],
      metrics: { p95: 60, lookups: 1, reach: 2 },
      scene: push,
    },
    {
      title: "What is in a ready-made feed",
      short: "Only IDs",
      kind: "detail",
      body: [
        "Only the IDs of posts, never the posts. If Jon corrects a typo, there is one row to change instead of 200 copies. When Mira looks, the app takes twenty IDs and fetches texts, names and faces in two batched lookups. That is called [[hydration]].",
        "Lists stop at 800 entries, about 16 KB per person. For all 40 million accounts that would be 640 GB of memory, which is worth remembering for step 8.",
      ],
      aside: { kind: "tip", text: "A ready-made feed is a copy, so it is allowed to get lost. If a memory server dies, rebuild its lists the old way, by asking." },
      metrics: { p95: 75, lookups: 3, reach: 2 },
      scene: hydrate,
    },
    {
      title: "Four million deliveries",
      short: "The celebrity",
      kind: "problem",
      body: [
        "The famous climber posts from a summit. That is one row in the posts table and four million additions to feeds. The workers manage 50,000 a second, so it takes **80 seconds**, and every post behind hers in the queue waits as well.",
        "This is the [[celebrity problem]]. Fifty more workers would bring it down, and stand idle for the rest of the day.",
      ],
      metrics: { p95: 75, lookups: 3, reach: 80 },
      scene: celebrity,
    },
    {
      title: "Mix the two",
      short: "Hybrid",
      kind: "build",
      body: [
        "Deliver posts from ordinary accounts. For accounts with more than 100,000 followers, deliver nothing: keep their latest posts in one well-copied place and fetch them when a feed is opened. The app merges both by time.",
        "Mira follows three such accounts, so her feed costs one lookup more. The climber’s post costs one write rather than four million. This [[hybrid fan-out]] is where most large feeds end up.",
      ],
      changed: ["~ Accounts over 100,000 followers are fetched, not delivered", "~ Slowest post: 80 s → 2 s to reach everyone"],
      metrics: { p95: 85, lookups: 4, reach: 2 },
      scene: hybrid,
    },
    {
      title: "Don’t deliver to empty houses",
      short: "Who is home?",
      kind: "tradeoff",
      body: [
        "Of 40 million accounts, 22 million haven’t been opened for two weeks. Keeping their feeds fresh is work for nobody. So deliver only to people seen in the last 14 days: **half the writes, half the memory**.",
        "When someone returns after a month, their feed is put together once by asking, and they wait about a second. They were never going to compare it with yesterday.",
      ],
      changed: ["~ Deliveries only to accounts seen in 14 days", "~ Memory for feeds: 640 GB → 290 GB"],
      metrics: { p95: 85, lookups: 4, reach: 1 },
      scene: empty,
    },
    {
      title: "Newest first, or best first?",
      short: "Ranking",
      kind: "tradeoff",
      body: [
        "By time is easy to explain and cheap. But someone who follows a chatty club sees forty notices before Jon’s photo. [[Feed ranking]] takes a few hundred candidates, gives each a score for this reader, and shows the best twenty.",
        "It costs 40 ms here, a team to look after it, and an answer to “why am I seeing this?”. Whatever the score rewards, you will get more of. Many apps offer both orders.",
      ],
      changed: ["+ A ranking step between the list and the screen"],
      metrics: { p95: 125, lookups: 5, reach: 1 },
      scene: ranked,
    },
    {
      title: "A list that moves while you read it",
      short: "Paging",
      kind: "detail",
      body: [
        "Mira scrolls to the end of the first twenty. Meanwhile three new posts arrived on top. If the app asks to “skip 20”, everything has moved down three places, and she sees three posts again.",
        "Ask instead for what comes **after the last post she saw**. That marker is a [[cursor]], and new arrivals can’t shift it. For a ranked feed, keep the ranked list for the visit and page through that.",
      ],
      changed: ["~ Pages start after a given post, not at a given number"],
      metrics: { p95: 125, lookups: 5, reach: 1 },
      scene: paging,
    },
    {
      title: "Deleted, blocked and private",
      short: "Check on read",
      kind: "detail",
      body: [
        "Jon deletes a photo. Its ID is still in 200 lists. Hunting them all down is slow, and a list you miss would show something he wanted gone.",
        "So leave the lists alone and check **when a feed is shown**. The app is fetching each post anyway: skip the ones that are deleted, from someone Mira has blocked, or no longer meant for her. Ask for a few more than twenty, so the page is still full.",
      ],
      aside: { kind: "careful", text: "Ready-made lists are suggestions. The decision whether somebody may see a post belongs in one place, at the last moment." },
      metrics: { p95: 125, lookups: 5, reach: 1 },
      scene: checks,
    },
    {
      title: "The whole feed",
      short: "Recap",
      kind: "recap",
      body: [
        "Posts from ordinary accounts are delivered to active readers as they are made. Posts from huge accounts are fetched when needed. The app merges the two, checks, ranks, and fills in the details.",
        "The question underneath is general: do the work **once per write or once per read**? Count both, and look for the few cases that break the average.",
      ],
      aside: { kind: "key", text: "Reads outnumber posts forty to one, so prepare feeds ahead of time. Four million followers turn that sum around, so for them, don’t." },
      metrics: { p95: 125, lookups: 5, reach: 1 },
      scene: finished,
    },
  ],
};
