import { scene, vary } from "../../scene";
import type { Spot } from "../../types";

const start = scene({
  nodes: {
    singers: { kind: "users", at: [0, 0], count: 4, label: "Singers", sub: "200 requests a second" },
    cdn: { kind: "cdn", at: [1.3, -1.4], label: "CDN", sub: "covers, sound samples" },
    lb: { kind: "balancer", at: [1.3, 0], sub: "rented", load: 4 },
    app: { kind: "server", at: [2.6, 0], label: "App servers", sub: "2 now, up to 40", load: 48 },
    sessions: { kind: "cache", at: [2.6, -1.4], label: "Session store", load: 6 },
    db: { kind: "db", at: [3.9, 0], label: "Songs and choirs", sub: "one machine", load: 40 },
    files: { kind: "store", at: [3.9, -1.4], label: "Sheet music" },
    queue: { kind: "queue", at: [2.6, 1.4], label: "Practice packs", sub: "30 a minute", fill: [1, 12] },
    worker: { kind: "worker", at: [3.9, 1.4], label: "PDF maker", sub: "one worker", load: 35 },
    mail: { kind: "external", at: [5.2, 1.4], label: "Mail provider", sub: "allows 120 a minute", icon: "mail" },
  },
  links: ["singers <> cdn @y", "singers <> lb", "lb <> app", "app <> sessions", "app <> db", "app <> files", "app > queue", "queue > worker", "worker > mail"],
  flows: ["req+res 0.8: singers > lb > app", "req+res 0.4: singers > cdn", "req+res 0.5: app > sessions", "req+res 0.6: app > db", "event 0.25: app > queue > worker > mail"],
});

/** Sunday evening. Only the part you clicked keeps its gauge. */
const calm = { load: undefined, sub: undefined };
const sunday = vary(start, {
  nodes: {
    singers: { count: 12, sub: "2,000 requests a second" },
    lb: calm,
    app: calm,
    sessions: calm,
    db: calm,
    cdn: { sub: undefined },
    queue: { sub: "300 a minute" },
    worker: calm,
    mail: { sub: undefined },
  },
  flows: ["req+res 2.4: singers > lb > app", "req+res 1: singers > cdn", "req+res 0.8: app > sessions", "req+res 1: app > db", "event 0.8: app > queue > worker > mail"],
});

const viaCdn = vary(sunday, {
  nodes: { cdn: { sub: "300 cities", tag: { text: "hardly notices", tone: "good" } } },
  flows: ["req+res 3: singers > cdn", "req+res 1.4: singers > lb > app"],
});

const viaLb = vary(sunday, {
  nodes: { lb: { load: 40, tag: { text: "plenty of room", tone: "good" } } },
});

const viaApp = vary(sunday, {
  nodes: { app: { sub: "16 servers by now", load: 60, tag: { text: "14 more started", tone: "good" } } },
});

const viaSessions = vary(sunday, {
  nodes: { sessions: { load: 60, tag: { text: "still quick", tone: "good" } } },
  flows: ["req+res 2: singers > lb > app", "req+res 3: app > sessions"],
});

const viaDb = vary(sunday, {
  nodes: {
    singers: { tag: { text: "watching a white page", tone: "bad" } },
    app: { sub: "waiting for answers" },
    db: { sub: "one machine", load: 100, state: "hot", tag: { text: "4 times its limit", tone: "bad" } },
  },
  flows: ["slow 2.4: singers > lb > app", "slow+bad 3: app > db"],
});

const viaFiles = vary(sunday, {
  nodes: { files: { sub: "on hundreds of disks", tag: { text: "as quick as ever", tone: "good" } } },
  flows: ["req+res 2: singers > lb > app", "req+res 2.4: app > files"],
});

const viaQueue = vary(sunday, {
  nodes: { queue: { fill: [2, 12], tag: { text: "holds millions", tone: "good" } } },
  flows: ["req+res 1.4: singers > lb > app", "event 2.4: app > queue > worker > mail"],
});

const viaWorker = vary(sunday, {
  nodes: {
    queue: { fill: [12, 12], tag: { text: "12,900 waiting", tone: "bad" } },
    worker: { sub: "one worker, 86 a minute", load: 100, state: "hot" },
  },
  flows: ["req+res 1.4: singers > lb > app", "event 2.4: app > queue", "slow 0.7: queue > worker", "event 0.7: worker > mail"],
});

const viaMail = vary(sunday, {
  nodes: {
    queue: { fill: [11, 12], tag: { text: "10,800 to send again", tone: "bad" } },
    worker: { sub: "keeping up" },
    mail: { sub: "120 a minute, no more", state: "hot", tag: { text: "3 of 5 refused", tone: "bad" } },
  },
  flows: ["req+res 1.4: singers > lb > app", "event 2.4: app > queue > worker", "bad 1.4: worker > mail !", "event 1: worker > mail"],
});

export const tenTimes: Spot = {
  kind: "spot",
  id: "ten-times",
  title: "Ten times the traffic",
  blurb: "A film about a village choir is on television this Sunday. Work out which parts of the sheet-music site will give way.",
  level: "intermediate",
  minutes: 5,
  lesson: "scaling",
  brief: [
    "Choirs use this site to share sheet music and order practice packs, which are put together as a PDF and mailed. It handles 200 requests a second without trouble. On Sunday a film about a choir is on television, and you should count on **ten times** as many.",
    "The bars show how busy each part is today. Click one to see it on Sunday, an hour into the film, with everything around it keeping up.",
  ],
  ask: "Which parts can’t take ten times the load?",
  gauges: [
    { key: "rps", label: "Requests", unit: "/s" },
    { key: "need", label: "Load on this part", unit: "%", warn: 75, bad: 90 },
    { key: "p95", label: "p95 latency", unit: "ms", warn: 300, bad: 1000 },
    { key: "waiting", label: "Packs waiting", warn: 1000, bad: 5000 },
  ],
  start: { scene: start, values: { rps: 200, need: "–", p95: 160, waiting: 0 } },
  targets: {
    cdn: {
      name: "CDN",
      right: false,
      title: "Crowds are its day job",
      why: [
        "Covers and sound samples are answered from the nearest of 300 cities, so the crowd is spread out before it gets to you. The more people ask for the same cover, the more often a copy is already there.",
        "That also keeps those requests away from everything else in this diagram.",
      ],
      see: "cdn/3",
      scene: viaCdn,
      values: { rps: 2000, need: "<1%", p95: 160, waiting: 0 },
    },
    lb: {
      name: "Load balancer",
      right: false,
      title: "Four per cent, times ten",
      why: [
        "It only passes requests along, which is light work. Ten times as many bring it to 40%.",
        "One thing to ask the company you rent it from: some balancers need a few minutes to grow when traffic jumps. Tell them **the hour** and they can be ready for it.",
      ],
      see: "load-balancing/2",
      scene: viaLb,
      values: { rps: 2000, need: 40, p95: 165, waiting: 0 },
    },
    app: {
      name: "App servers",
      right: false,
      title: "They grow with the crowd",
      why: [
        "At 48% today they look like the first to go. But they keep nothing of their own, so more can be started at any time. The number follows the load: 2 become 16, and settle at 60%.",
        "New servers take a few minutes to arrive, and this crowd comes all at once. You know when the film starts, so have them **running before it does**.",
      ],
      see: "stateless/9",
      scene: viaApp,
      values: { rps: 2000, need: 60, p95: 170, waiting: 0 },
    },
    sessions: {
      name: "Session store",
      right: false,
      title: "Small questions, quick answers",
      why: [
        "Finding out who is signed in is one tiny read from memory. The store goes from 6% to 60%, which is below the point where requests start waiting for each other.",
        "Keep it in mind if Sunday brings fifteen times the traffic instead of ten. That would make 90%.",
      ],
      see: "stateless/4",
      scene: viaSessions,
      values: { rps: 2000, need: 60, p95: 165, waiting: 0 },
    },
    db: {
      name: "Songs and choirs",
      right: true,
      title: "Full at two and a half times",
      why: [
        "40% today means 400% on Sunday. The database is full when traffic has grown **two and a half times**, and from then on every request waits for the ones before it. Adding app servers makes it worse, since they all ask the same machine.",
        "Before Sunday: put the songs everybody opens in a cache, then add a replica for the rest of the reading, or move to a larger machine for the week.",
      ],
      see: "scaling/8",
      scene: viaDb,
      values: { rps: 2000, need: 400, p95: 9000, waiting: 0 },
    },
    files: {
      name: "Sheet music",
      right: false,
      title: "Built for far more than this",
      why: [
        "The files are in an object store, spread over a great many disks that you never see. Ten times the downloads of one small site is nothing out of the ordinary there.",
        "The invoice will show it. Sending ten times as much costs about ten times as much, so it’s worth working out the sum before Sunday.",
      ],
      see: "object-storage/2",
      scene: viaFiles,
      values: { rps: 2000, need: "<1%", p95: 165, waiting: 0 },
    },
    queue: {
      name: "Practice packs",
      right: false,
      title: "The shelf is big enough",
      why: [
        "Each order is one small note, and a queue can hold millions of them. Nothing gets lost and nothing slows down, however many arrive.",
        "If it does get long on Sunday, that tells you something about **whoever empties it**. Look one box further along.",
      ],
      see: "queues/3",
      scene: viaQueue,
      values: { rps: 2000, need: "<1%", p95: 160, waiting: 0 },
    },
    worker: {
      name: "PDF maker",
      right: true,
      title: "One pair of hands",
      why: [
        "A pack takes this worker 0.7 seconds, so it can make 86 a minute. On Sunday 300 are ordered every minute. After an hour **12,900 packs** are waiting, while the site itself is quick and looks perfectly well.",
        "The repair is easy, because packs don’t depend on each other: run six workers instead of one, and watch the age of the oldest order.",
      ],
      see: "queues/8",
      scene: viaWorker,
      values: { rps: 2000, need: 350, p95: 160, waiting: 12900 },
    },
    mail: {
      name: "Mail provider",
      right: true,
      title: "A limit without a gauge",
      why: [
        "Thirty mails a minute fit easily into a plan that allows 120. On Sunday there are 300, and the provider **refuses three out of five**, which go back in the queue. None of your own machines is busy, so no graph warns you.",
        "This limit also hides behind the one before it: you only reach it once the PDF maker keeps up. Raise the plan this week, and ask what else you rent has a ceiling.",
      ],
      see: "queues/9",
      scene: viaMail,
      values: { rps: 2000, need: 250, p95: 160, waiting: 10800 },
    },
  },
  takeaway: "Divide 100 by how busy a part is today, and you know how many times traffic can grow before it’s full. Then go looking for the limits that nobody drew a gauge for.",
  see: "scaling/8",
};
