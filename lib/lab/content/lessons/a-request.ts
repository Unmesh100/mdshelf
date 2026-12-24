import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const whole = scene({
  nodes: {
    centre: { kind: "zone", at: [2.1, -0.45], size: [1.3, 2.7], label: "Data centre" },
    mina: { kind: "phone", at: [0, 0], label: "Mina’s phone", tag: { text: "still white", tone: "bad" } },
    resolver: { kind: "dns", at: [0, -1.2], label: "DNS resolver" },
    server: { kind: "server", at: [2.1, 0], label: "Ferry server", load: 30 },
    db: { kind: "db", at: [2.1, -1.2], label: "Timetable", load: 25 },
  },
  links: ["mina <> resolver", "mina <> server | 80 ms, both ways", "server <> db"],
  flows: ["req+res 0.5: mina > resolver", "slow+res 0.9: mina > server", "req+res 0.9: server > db"],
});

const address = vary(whole, {
  nodes: {
    mina: { tag: "harbourferries.example?" },
    resolver: { tag: { text: "it’s 203.0.113.20", tone: "good" } },
    names: { kind: "dns", at: [1.15, -1.2], label: "Name servers", sub: "each knows the next" },
    server: { state: "ghost", load: undefined },
    db: null,
    centre: { at: [2.1, 0], size: [1.3, 1.3] },
  },
  links: ["resolver <> names", "mina .. server"],
  flows: ["req+res 0.8: mina > resolver", "req+res 1.6: resolver > names"],
  note: { title: "Reading a name backwards", rows: ["1  who looks after .example?", "2  who has harbourferries?", "3  what is its address?"] },
});

const hello = vary(whole, {
  nodes: {
    mina: { tag: "nothing asked yet" },
    resolver: null,
    server: { load: 8, tag: { text: "here’s my certificate", tone: "good" } },
    db: null,
    centre: { at: [2.1, 0], size: [1.3, 1.3] },
  },
  links: ["mina <> server | 2 round trips"],
  flows: ["ping+ping 1.2: mina > server"],
  note: { title: "Two hellos", rows: [["TCP, there and back", "80 ms"], ["TLS, there and back", "80 ms"]] },
});

const question = vary(whole, {
  nodes: {
    mina: { tag: "GET /timetable" },
    resolver: { state: "off" },
    server: { tag: "110 ms of work" },
    db: { tag: "70 ms of that" },
  },
  links: ["mina .. resolver", "mina <> server | 1 round trip"],
  flows: ["req+res 0.8: mina > server", "slow+res 0.8: server > db"],
});

const more = vary(whole, {
  nodes: {
    resolver: null,
    centre: { at: [2.65, -0.45], size: [2.4, 2.7] },
    server: { tag: { text: "hangs up every time", tone: "bad" } },
    files: { kind: "store", at: [3.3, 0], label: "Page files", sub: "style, script" },
    db: { load: 40 },
  },
  links: ["mina <> server | 10 round trips", "server > files"],
  flows: ["ping 1.4: mina > server", "req+res 1.4: mina > server", "req+res 0.6: server > files", "slow+res 0.6: server > db"],
});

const waterfall = vary(more, {
  nodes: {
    mina: { tag: "script: 90 ms" },
    server: { tag: "code: 70 ms" },
    db: { tag: "queries: 280 ms" },
  },
  links: ["mina <> server | travel: 860 ms"],
  flows: ["slow+res 1.8: mina > server"],
  note: {
    title: "Where 1,300 ms went",
    rows: [
      { label: "Travel", value: 66, text: "66%", tone: "bad" },
      { label: "Database", value: 22, text: "22%", tone: "warn" },
      { label: "Phone", value: 7, text: "7%" },
      { label: "Server code", value: 5, text: "5%", tone: "good" },
    ],
  },
});

const open = vary(more, {
  nodes: {
    mina: { tag: undefined },
    server: { tag: { text: "stays on the line", tone: "good" } },
  },
  links: ["mina <> server | 6 round trips"],
  flows: ["req+res 2.4: mina > server", "req+res 0.8: server > files", "slow+res 0.8: server > db"],
});

const together = vary(open, {
  nodes: {
    mina: { tag: { text: "sailings included", tone: "good" } },
    server: { tag: undefined, load: 20 },
    db: { tag: { text: "210 ms → 15 ms", tone: "good" }, load: 9 },
  },
  links: ["mina <> server | 5 round trips", "server <> db | 0.5 ms"],
  flows: ["req+res 1: mina > server", "req+res 2.4: server > db", "req+res 0.5: server > files"],
});

const second = vary(whole, {
  nodes: {
    mina: { tag: { text: "readable in 205 ms", tone: "good" } },
    resolver: null,
    kept: { kind: "cache", at: [0, -1.2], label: "On the phone", sub: "address, stylesheet" },
    server: { load: 20 },
    db: { load: 9 },
  },
  links: ["mina <> kept", "mina <> server | 1 round trip"],
  flows: ["req+res 0.8: mina > server > db", "req+res 1.2: mina > kept"],
});

const moved = scene({
  nodes: {
    mina: { kind: "phone", at: [0, 0], label: "Mina’s phone", tag: { text: "remembers …113.20", tone: "warn" } },
    resolver: { kind: "dns", at: [0, -1.2], label: "DNS resolver", tag: "forgets it in 40 min" },
    centre: { kind: "zone", at: [2.1, 0.05], size: [1.2, 1.4], label: "Old" },
    server: { kind: "server", at: [2.1, 0], label: "Old server", sub: "203.0.113.20" },
    fresh: { kind: "zone", at: [2.1, -1.55], size: [1.2, 1.4], label: "New" },
    server2: { kind: "server", at: [2.1, -1.6], label: "New server", sub: "198.51.100.7", tag: "nobody here yet" },
  },
  links: ["mina <> resolver", "mina <> server"],
  flows: ["req+res 0.4: mina > resolver", "req+res 1.4: mina > server"],
});

const finished = vary(together, {
  nodes: {
    mina: { tag: { text: "readable", tone: "good" } },
    resolver: { kind: "dns", at: [0, -1.2], label: "DNS resolver", sub: "asked once an hour" },
    db: { tag: undefined },
  },
  links: ["mina ~> resolver", "server <> db", "mina <> server | one connection"],
  flows: ["req+res 0.2: mina > resolver", "req+res 1.4: mina > server", "req+res 1.4: server > db", "req+res 0.4: server > files"],
});

export const aRequest: Lesson = {
  id: "a-request",
  title: "The life of a request",
  summary: "Follow one tap from a phone to a database and back, and see what the wait is made of.",
  minutes: 9,
  level: "beginner",
  metrics: [
    { key: "travel", label: "Travelling", unit: "ms", warn: 500, bad: 750 },
    { key: "work", label: "Server working", unit: "ms", warn: 200, bad: 500 },
    { key: "ready", label: "Page readable", unit: "ms", warn: 700, bad: 1000 },
  ],
  goals: [
    { text: "Name each stop between a tap and a page", step: 4 },
    { text: "Read a waterfall and find what is really slow", step: 6 },
    { text: "Remove round trips instead of tuning code", step: 8 },
    { text: "Know what a remembered DNS answer can do to you", step: 10 },
  ],
  steps: [
    {
      title: "A white screen on the pier",
      short: "White screen",
      kind: "problem",
      body: [
        "Mina is on the pier and wants to know when the last ferry leaves. She opens the timetable on her phone and looks at an empty screen for **1.3 seconds**.",
        "Nothing is overloaded and nothing is broken. To see where the time goes, we’ll run the same tap again, slowly, and follow it to the database and back with the counters starting from zero.",
      ],
      metrics: { travel: 860, work: 350, ready: 1300 },
      scene: whole,
    },
    {
      title: "First, find the address",
      short: "Address",
      kind: "detail",
      body: [
        "The phone knows a name, `harbourferries.example`, but networks deliver to numbers. So it asks a [[DNS]] resolver, a kind of directory service usually run by the phone company.",
        "If nobody has asked that resolver lately, it works through the name from the right-hand end, one name server at a time, until somebody knows the address. That takes **60 ms**, and the ferry company hasn’t heard from Mina yet.",
      ],
      metrics: { travel: 60, work: 0, ready: "–" },
      scene: address,
    },
    {
      title: "Then, two hellos",
      short: "Hellos",
      kind: "detail",
      body: [
        "One [[round trip]] from the pier to the data centre takes 80 ms, and the phone spends two of them before it may ask for anything.",
        "The [[TCP handshake]] checks that both ends can hear each other. The [[TLS handshake]] has the server prove its name with a certificate, and agrees on a key so that nobody else on the pier’s wifi can read along.",
      ],
      aside: { kind: "tip", text: "Before TLS 1.3 the second hello took two round trips by itself. HTTP/3 goes the other way and folds both hellos into one." },
      metrics: { travel: 220, work: 0, ready: "–" },
      scene: hello,
    },
    {
      title: "Finally, the question",
      short: "Question",
      kind: "detail",
      body: [
        "Now the phone sends `GET /timetable`. The server asks the database which piers and routes exist, then fills in the page. That is **110 ms** of work, 70 of them spent waiting for the database.",
        "Add 80 ms for the trip there and back. At 410 ms the first piece of the answer reaches the phone, a moment known as the [[time to first byte]]. The screen is still white.",
      ],
      metrics: { travel: 300, work: 110, ready: "–" },
      scene: question,
    },
    {
      title: "The page asks for more",
      short: "More files",
      kind: "detail",
      body: [
        "What arrived is mostly a list of things to fetch. The phone goes back for a stylesheet and a script. Then the script starts, and it goes back again for tonight’s sailings.",
        "This server hangs up after every answer, so **every fetch begins with both hellos again**, and no fetch can start until the one before it is done. In all, ten round trips.",
      ],
      metrics: { travel: 860, work: 350, ready: 1300 },
      scene: more,
    },
    {
      title: "What a slow page is waiting for",
      short: "Waterfall",
      kind: "idea",
      body: [
        "Two thirds of the wait is distance, paid several times over. The database takes about a fifth. The server code, which is where most people would start tuning, takes **70 ms**.",
        "Your browser’s developer tools draw this as a [[request waterfall]], one bar per file. Look for a staircase: bars that only begin when another one ends.",
      ],
      aside: { kind: "key", text: "Waiting time is roughly the number of round trips times the length of one, plus the work at the far end. Count the trips before you tune the work." },
      metrics: { travel: 860, work: 350, ready: 1300 },
      scene: waterfall,
    },
    {
      title: "Stay on the line",
      short: "Keep-alive",
      kind: "build",
      body: [
        "Tell the server to stop hanging up. With [[keep-alive]] one pair of hellos covers everything that follows, and HTTP/2 can carry several requests over the same connection at once.",
        "Two rounds of hellos disappear: the one before the files and the one before the sailings. Ten round trips become six, and **320 ms** goes with them, for one line of server configuration.",
      ],
      changed: ["~ One connection for the whole page", "~ Page readable: 1,300 ms → 980 ms"],
      aside: { kind: "careful", text: "Every open connection takes a little memory on the server, so quiet ones are closed after a while. A minute or two is common." },
      metrics: { travel: 540, work: 350, ready: 980 },
      scene: open,
    },
    {
      title: "Ask once, not in a chain",
      short: "Cut the chain",
      kind: "build",
      body: [
        "The sailings never needed a trip of their own. The server can look them up while it builds the page, because the database is half a millisecond away from the server and **eighty from the phone**.",
        "The query had a problem too: it read every sailing since 2009 to find tonight’s. With an index it takes 15 ms instead of 210. Now the timetable is readable as soon as the page and its stylesheet are in.",
      ],
      changed: ["~ Tonight’s sailings are part of the page", "+ An index on the sailing date", "~ Page readable: 980 ms → 585 ms"],
      metrics: { travel: 460, work: 125, ready: 585 },
      scene: together,
    },
    {
      title: "The second visit is nearly free",
      short: "Second visit",
      kind: "detail",
      body: [
        "Half a minute later Mina looks again, to check the pier number. The phone still has the address, because a DNS answer comes with a [[time to live]] that says how long it may be kept. The connection is open, and the stylesheet is in the browser’s own cache.",
        "What is left is one round trip and the server’s work: **205 ms**.",
      ],
      metrics: { travel: 80, work: 125, ready: 205 },
      scene: second,
    },
    {
      title: "A remembered address can be wrong",
      short: "Stale address",
      kind: "tradeoff",
      body: [
        "The ferry company moves to a new data centre and changes its DNS record. Phones and resolvers that asked earlier keep calling the old address until their copy expires, here for up to **an hour**.",
        "So shorten the time to live to a minute the day before, make the move, and leave the old server running until its traffic dries up. Long lives save lookups. Short ones let you change your mind.",
      ],
      aside: { kind: "careful", text: "A few networks keep answers longer than you asked them to. Expect some stragglers after any move, and don’t switch the old server off on the dot." },
      metrics: { travel: 460, work: 125, ready: 585 },
      scene: moved,
    },
    {
      title: "A request, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Find the address, say hello, ask, wait for the work, then fetch whatever the answer mentions. Every one of those crosses the distance at least once.",
        "So reuse connections, keep the answers you’re allowed to keep, and don’t make one request wait for another. What remains is the length of the trip itself, and only answering from somewhere closer can shorten that.",
      ],
      metrics: { travel: 460, work: 125, ready: 585 },
      scene: finished,
    },
  ],
};
