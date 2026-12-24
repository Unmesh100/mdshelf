import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const old = scene({
  nodes: {
    watchers: { kind: "users", at: [0, 0], count: 9, label: "Watchers", sub: "20,000 of them", tag: { text: "their page: €4,200", tone: "bad" } },
    server: { kind: "server", at: [1, 0], label: "Auction server", load: 14 },
    db: { kind: "db", at: [1, -1], label: "Bids", tag: { text: "highest: €4,650", tone: "good" } },
    bidder: { kind: "phone", at: [2, 0], label: "A bidder" },
  },
  links: ["watchers <> server", "server <> db", "bidder > server"],
  flows: ["write 0.4: bidder > server > db", "req+res 0.4: watchers > server"],
});

const polling = vary(old, {
  nodes: {
    watchers: { tag: { text: "“Anything new?” every 2 s", tone: "warn" } },
    server: { load: 88, state: "hot" },
    db: { tag: undefined },
  },
  flows: ["req+res 3.2: watchers > server", "write 0.3: bidder > server > db", "req+res 1: server > db"],
  note: {
    title: "10,000 answers a second",
    rows: [
      { label: "nothing new", value: 80, text: "80%", tone: "bad" },
      { label: "a new price", value: 20, text: "20%", tone: "good" },
    ],
  },
});

const held = vary(polling, {
  nodes: {
    watchers: { tag: { text: "one question, left open", tone: "good" } },
    server: { load: 41, state: undefined, sub: "answers when it knows" },
  },
  flows: ["slow+res 1: watchers > server", "write 0.3: bidder > server > db"],
  note: { title: "One watcher", rows: ["12:00:00  asks", "\u00a0\u00a0… the server waits", "12:00:09  “€4,700”", "12:00:09  asks again", "\u00a0\u00a0… 30 s at most, then “no”"] },
});

const stream = vary(held, {
  nodes: {
    watchers: { tag: { text: "listening", tone: "good" } },
    server: { load: 24, sub: undefined },
  },
  links: ["server > watchers | stream"],
  flows: ["event 1.6: server > watchers", "write 0.3: bidder > server > db"],
  note: { title: "The answer never ends", rows: ["id: 1041", "data: {\"price\": 4700}", "id: 1042", "data: {\"price\": 4750}"] },
});

const socket = vary(stream, {
  nodes: {
    watchers: { label: "Bidders", tag: { text: "bid without a new request", tone: "good" } },
    server: { load: 30, sub: "20,000 open sockets" },
    bidder: null,
  },
  links: ["watchers <> server | WebSocket"],
  flows: ["write 0.8: watchers > server", "event 1.6: server > watchers", "write 0.4: server > db"],
  note: { title: "Opening one", rows: ["GET /live", "Upgrade: websocket", "→ 101 Switching Protocols", "then either side may talk"] },
});

const split = scene({
  nodes: {
    w1: { kind: "users", at: [0, -1], count: 7, label: "50,000", tag: "one of them bids €9,100" },
    watchers: { kind: "users", at: [0, 0], count: 7, label: "50,000" },
    w3: { kind: "users", at: [0, 1], count: 7, label: "50,000" },
    s1: { kind: "server", at: [1, -1], label: "Server 1", tag: { text: "knows €9,100", tone: "good" } },
    server: { kind: "server", at: [1, 0], label: "Server 2", tag: { text: "still €8,800", tone: "bad" } },
    s3: { kind: "server", at: [1, 1], label: "Server 3", tag: { text: "still €8,800", tone: "bad" } },
  },
  links: ["w1 <> s1", "watchers <> server", "w3 <> s3"],
  flows: ["write 0.6: w1 > s1", "event 1.4: s1 > w1"],
});

const backplane = vary(split, {
  nodes: {
    w1: { tag: undefined },
    s1: { tag: undefined },
    server: { tag: undefined },
    s3: { tag: undefined },
    bus: { kind: "service", at: [2, 0], label: "Pub/sub", sub: "channel lot-212", icon: "bell", tone: "violet" },
  },
  links: ["s1 <> bus", "server <> bus", "s3 <> bus"],
  flows: ["write 0.5: w1 > s1 > bus", "event 0.8: bus > s1 > w1", "event 0.8: bus > server > watchers", "event 0.8: bus > s3 > w3"],
});

const storm = vary(backplane, {
  nodes: {
    server: { state: "down", sub: "restarting" },
    watchers: { tag: { text: "all at once", tone: "bad" } },
    s1: { load: 100, state: "hot" },
    s3: { load: 100, state: "hot" },
    bus: { sub: undefined },
  },
  links: ["watchers x> server", "watchers > s1 @z", "watchers > s3 @z"],
  flows: ["req+bad 4: watchers > s1|s3", "event 0.4: bus > s1", "event 0.4: bus > s3"],
  note: { title: "50,000 reconnects", rows: [["all at once", "50,000 /s"], ["spread over a minute", "830 /s"]] },
});

const catchUp = scene({
  nodes: {
    phone: { kind: "phone", at: [0, 0], label: "Ines", sub: "20 s in a tunnel", tag: { text: "last seen: 1,041", tone: "warn" } },
    server: { kind: "server", at: [1, 0], label: "Server 2" },
    recent: { kind: "log", at: [1, -1], label: "Recent updates", sub: "the last 5 minutes", fill: [9, 12] },
    db: { kind: "db", at: [2, 0], label: "Bids", sub: "the full picture" },
  },
  links: ["phone <> server", "server <> recent", "server <> db"],
  flows: ["req 0.4: phone > server > recent", "event 1.6: recent > server > phone"],
  note: { title: "Coming back", rows: ["“I have 1,041”", "→ 1,042 … 1,047", "gone too long?", "→ the whole state, once"] },
});

const presence = scene({
  nodes: {
    watchers: { kind: "users", at: [0, 0], count: 9, label: "Bidders", tag: "“still here”, every 20 s" },
    server: { kind: "server", at: [1, 0], label: "Servers 1–3" },
    seen: { kind: "cache", at: [2, 0], label: "Last seen", sub: "forgets after 60 s" },
    phone: { kind: "phone", at: [1, 1], label: "Ines", sub: "battery ran out", state: "down" },
  },
  links: ["watchers <> server", "server <> seen", "phone .. server"],
  flows: ["ping 2.4: watchers > server > seen", "event 0.4: server > watchers"],
  note: { title: "Last seen", rows: [["Tomas", "4 s ago"], ["Leila", "17 s ago"], ["Ines", "58 s ago"], "Ines: 2 s left, then gone"] },
});

const choose = vary(backplane, {
  flows: ["write 0.4: w1 > s1 > bus", "event 1: bus > s1 > w1", "event 1: bus > server > watchers", "event 1: bus > s3 > w3"],
  note: { title: "How fresh, and who talks?", rows: [["once an hour", "reload"], ["every minute or so", "poll"], ["now, server talks", "SSE"], ["now, both talk", "WebSocket"]] },
});

const recap = vary(backplane, {
  nodes: {
    recent: { kind: "log", at: [2, 1], label: "Recent updates", fill: [9, 12] },
    seen: { kind: "cache", at: [2, -1], label: "Last seen" },
    bus: { sub: undefined },
  },
  links: ["s1 <> seen", "s3 <> recent"],
  flows: ["write 0.5: w1 > s1 > bus", "event 0.8: bus > s1 > w1", "event 0.8: bus > server > watchers", "event 0.8: bus > s3 > w3", "ping 0.4: s1 > seen", "event 0.4: s3 > recent"],
});

export const realtime: Lesson = {
  id: "realtime",
  title: "Real-time updates",
  summary: "Getting news to people who are already looking: from asking every two seconds to being told at once.",
  minutes: 12,
  level: "intermediate",
  reads: ["pocket-apps/03-talking-to-the-server", "systems-at-scale/10-tracking-parcels"],
  metrics: [
    { key: "late", label: "Price is late by", unit: "s", warn: 0.8, bad: 5 },
    { key: "req", label: "Requests", unit: "/s", warn: 3000, bad: 9000 },
    { key: "open", label: "Open connections" },
  ],
  goals: [
    { text: "Tell polling, long polling, SSE and WebSockets apart", step: 5 },
    { text: "Spread live connections over many servers", step: 7 },
    { text: "Restart a server without a reconnect storm", step: 8 },
    { text: "Send people what they missed", step: 9 },
    { text: "Show who is online without flooding everyone", step: 10 },
  ],
  steps: [
    {
      title: "The price on the page is old",
      short: "Old price",
      kind: "problem",
      body: [
        "An auction house sells a grand piano online. Twenty thousand people have the page open, and a new bid comes in every ten seconds or so.",
        "The page was right when it loaded and has been wrong since the next bid. The web works by asking: a browser requests, a server answers, and then they stop talking. The server knows the new price and has **no way to say so**.",
      ],
      metrics: { late: "on reload", req: 120, open: 0 },
      scene: old,
    },
    {
      title: "Keep asking",
      short: "Polling",
      kind: "build",
      body: [
        "The simplest fix is [[polling]]: every page asks “anything new?” every two seconds. It needs nothing special and works through every proxy and firewall.",
        "It is also 10,000 requests a second, and four out of five hear “no”. Ask less often and prices arrive later; ask more often and the server melts. For a page that changes a few times an hour, though, polling once a minute is a perfectly good answer.",
      ],
      changed: ["+ Each page asks every 2 seconds", "~ Requests: 120 → 10,000 a second"],
      metrics: { late: 1, req: 10000, open: 0 },
      scene: polling,
    },
    {
      title: "Ask, and let the server wait",
      short: "Long polling",
      kind: "build",
      body: [
        "With [[long polling]] the server doesn’t say “no”. It keeps the request open until a bid arrives, answers, and the page asks again straight away. If nothing happens for 30 seconds it answers empty-handed, so that nothing in between gives up on the silence.",
        "Prices now arrive almost at once. The cost is that every bid sets off 20,000 answers and 20,000 fresh requests.",
      ],
      changed: ["~ Requests wait for news, up to 30 seconds", "~ Requests: 10,000 → 2,000 a second"],
      metrics: { late: 0.1, req: 2000, open: 20000 },
      scene: held,
    },
    {
      title: "One answer that never ends",
      short: "SSE",
      kind: "build",
      body: [
        "Why hang up at all? With [[server-sent events]] the page makes one request, and the server keeps adding lines to the same answer, one per bid. It is plain HTTP, and browsers have it built in.",
        "If the connection drops, the browser reconnects by itself and reports the last `id` it saw. For news that flows one way, such as prices, scores or progress bars, this is often all you need.",
      ],
      changed: ["~ One long response per page", "~ Requests: 2,000 → about 50 a second"],
      aside: { kind: "careful", text: "Over HTTP/1.1 a browser opens at most six connections to one site, so a few open tabs use them up. HTTP/2 removes that limit. Check too that no proxy saves the stream up." },
      metrics: { late: 0.1, req: 50, open: 20000 },
      scene: stream,
    },
    {
      title: "When both sides talk",
      short: "WebSocket",
      kind: "build",
      body: [
        "In the last minute people bid every second. Sending each bid as a new request works, but a [[WebSocket]] suits it better: after one HTTP handshake the connection turns into a two-way pipe, and small messages go both ways.",
        "You give up some comforts. There is no automatic reconnect and no built-in resume, a dead connection can look alive until you send a heartbeat, and proxies must be told to leave quiet connections alone.",
      ],
      changed: ["~ One-way stream → two-way connection"],
      metrics: { late: 0.1, req: 50, open: 20000 },
      scene: socket,
    },
    {
      title: "The bid the others didn’t hear",
      short: "Three islands",
      kind: "problem",
      body: [
        "For the star lot 150,000 people turn up. An idle connection costs a server perhaps 30 KB, so one machine could hold them all in 5 GB, but not send to them all quickly, and nobody wants a single server on such a night.",
        "So there are three, with 50,000 people each. A bid reaches server 1, which tells its own 50,000. The other **100,000 see the old price**, because their servers never heard of it.",
      ],
      metrics: { late: "never for most", req: 400, open: 150000 },
      scene: split,
    },
    {
      title: "Let the servers tell each other",
      short: "Backplane",
      kind: "build",
      body: [
        "Put a [[publish-subscribe]] service behind them. Each server subscribes to the lots its own people are watching. The one that receives a bid publishes it, and every subscribed server passes it on to its connections. This is often called a [[backplane]].",
        "One message becomes three on the inside and 150,000 on the outside. The servers stay simple: they hold connections and pass things on.",
      ],
      changed: ["+ A pub/sub channel per lot", "~ Servers forward what they hear"],
      metrics: { late: 0.15, req: 400, open: 150000 },
      scene: backplane,
    },
    {
      title: "Everybody back in at once",
      short: "Reconnect storm",
      kind: "problem",
      body: [
        "You update server 2. It restarts, and 50,000 browsers notice in the same second and all reconnect. Each needs a handshake, a login check and the current state. Servers 1 and 3 fall over, and their people join the crowd. That is a [[reconnect storm]].",
        "Have clients wait a **random time** before trying again, and longer after each failure. When you restart on purpose, close connections a few at a time over several minutes.",
      ],
      aside: { kind: "tip", text: "Ordinary web servers forget you between requests. These don’t, so plan every deploy as if you were asking thousands of people to change seats." },
      metrics: { late: 12, req: 50000, open: 100000 },
      scene: storm,
    },
    {
      title: "What did I miss?",
      short: "Catching up",
      kind: "detail",
      body: [
        "Ines rides through a tunnel. Pub/sub only reaches those who are listening, so six bids pass her by, and her page would be wrong without knowing it.",
        "Number the updates. On returning she sends the last number she has, 1,041, and the server replies with the ones after it from a short history. If she was away longer than the history goes back, she gets the full state instead. The same numbers let the page notice a gap or a repeat.",
      ],
      changed: ["+ A number on every update", "+ A short history to replay from"],
      metrics: { late: 0.15, req: 400, open: 150000 },
      scene: catchUp,
    },
    {
      title: "Who is still in the room?",
      short: "Presence",
      kind: "detail",
      body: [
        "The auctioneer wants to see who is online. People rarely say goodbye: batteries die, lifts have thick walls. So each page sends a [[heartbeat]] every 20 seconds, and an entry that isn’t renewed within 60 disappears. This is [[presence]].",
        "It costs more than it looks. Telling 150,000 people about every arrival and departure would drown the bids. Send a count every few seconds, and names only to the few who need them.",
      ],
      metrics: { late: 0.15, req: 400, open: 150000 },
      scene: presence,
    },
    {
      title: "How fresh does it need to be?",
      short: "Choosing",
      kind: "tradeoff",
      body: [
        "Open connections make servers harder to deploy, to balance and to debug, so take the plainest option that is fresh enough. A delivery page that polls every 30 seconds is fine. A chat isn’t.",
        "The sending adds up as well. Five bids a second to 150,000 people is **750,000 messages a second**. Nobody can read five prices a second, so send only the latest, twice a second at most.",
      ],
      metrics: { late: 0.4, req: 400, open: 150000 },
      scene: choose,
    },
    {
      title: "Real-time updates, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Poll when a little delay is fine, stream when the server does the talking, open a socket when both sides do. Once there is more than one server, connect them with pub/sub.",
        "Then plan for people coming and going: numbered updates to catch up with, random waits before reconnecting, and heartbeats to know who has left.",
      ],
      aside: { kind: "key", text: "The connection is the easy part. Most of the work is in what happens when it breaks." },
      metrics: { late: 0.15, req: 400, open: 150000 },
      scene: recap,
    },
  ],
};
