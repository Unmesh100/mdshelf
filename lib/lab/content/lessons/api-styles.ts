import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const four = scene({
  nodes: {
    phone: { kind: "phone", at: [0, 0], label: "Shop app", sub: "on a mobile network", tag: { text: "still filling in…", tone: "bad" } },
    api: { kind: "server", at: [2, 0], label: "Shop API", load: 40 },
    db: { kind: "db", at: [2, -1], label: "Shop data" },
  },
  links: ["phone <> api | 150 ms a trip", "api <> db"],
  flows: ["req+res 1.6: phone > api", "req+res 1.6: api > db"],
  note: {
    title: "One screen, in order",
    rows: [
      ["/cameras/41", "150 ms"],
      ["/sellers/7", "300 ms"],
      ["/cameras/41/reviews", "450 ms"],
      ["/cameras/41/ship", "600 ms"],
    ],
  },
});

const rest = vary(four, {
  nodes: {
    phone: { tag: undefined },
    cdn: { kind: "cdn", at: [1, 0], label: "Any cache", state: "ghost", tag: "may keep copies of GETs" },
  },
  unlink: ["phone > api"],
  links: ["phone <> cdn", "cdn <> api"],
  flows: ["req+res 1.4: phone > cdn > api", "req+res 1.4: api > db"],
  note: {
    title: "/cameras/41",
    rows: [["GET", "read it"], ["PATCH", "change part of it"], ["DELETE", "remove it"], ["200 · 201", "worked"], ["404 · 409", "missing · clash"]],
  },
});

const wasteful = vary(four, {
  nodes: { phone: { tag: { text: "wanted 5 KB, got 54", tone: "bad" } } },
  flows: ["req+slow 1.6: phone > api", "req+res 1.6: api > db"],
  note: {
    title: "Used, of what was sent",
    rows: [
      { label: "camera", value: 7, text: "2 of 30 KB", tone: "bad" },
      { label: "seller", value: 5, text: "0.3 of 6 KB", tone: "bad" },
      { label: "reviews", value: 13, text: "2.2 of 17 KB", tone: "warn" },
      { label: "shipping", value: 50, text: "0.5 of 1 KB", tone: "good" },
    ],
  },
});

const screenful = vary(four, {
  nodes: {
    phone: { tag: { text: "drawn in one go", tone: "good" } },
    front: { kind: "service", at: [1, 0], label: "App backend" },
  },
  unlink: ["phone > api"],
  links: ["phone <> front | 150 ms", "front <> api | 1 ms"],
  flows: ["req+res 0.6: phone > front", "req+res 2.2: front > api", "req+res 1.6: api > db"],
  note: { title: "GET /camera-page/41", rows: [["camera", "2 KB"], ["seller", "0.3 KB"], ["reviews", "2.2 KB"], ["shipping", "0.5 KB"], ["field names", "1 KB"]] },
});

const graph = vary(screenful, {
  nodes: { front: { label: "GraphQL", icon: "link" }, phone: { tag: { text: "asked for exactly this", tone: "good" } } },
  note: {
    title: "POST /graphql",
    rows: ["camera(id: 41) {", "\u00a0\u00a0title\u00a0\u00a0price", "\u00a0\u00a0seller { name }", "\u00a0\u00a0reviews(first: 3) { text }", "\u00a0\u00a0shipping { cost }", "}"],
  },
});

const manyQueries = vary(graph, {
  nodes: {
    phone: { tag: "20 cameras + sellers" },
    db: { state: "hot", tag: { text: "21 queries for one list", tone: "bad" } },
    api: { load: 72 },
  },
  flows: ["req+slow 0.6: phone > front", "req+res 2.4: front > api", "slow+res 2.6: api > db"],
  note: {
    title: "Sellers for a list of 20",
    rows: [["one query each", "300 ms"], ["one query for all", "165 ms"], "WHERE id IN (7, 12, 31, …)"],
  },
});

const services = vary(screenful, {
  nodes: {
    phone: { tag: undefined },
    front: { label: "App backend" },
    api: { label: "Cameras", kind: "service", load: undefined },
    db: null,
    sellers: { kind: "service", at: [2, -1], label: "Sellers" },
    shipping: { kind: "service", at: [2, 1], label: "Shipping" },
  },
  links: ["front <> api | gRPC", "front <> sellers", "front <> shipping"],
  flows: ["req+res 0.6: phone > front", "event+event 3.6: front > sellers|api|shipping"],
  note: { title: "shipping.proto", rows: ["service Shipping {", "\u00a0\u00a0rpc Quote (Parcel)", "\u00a0\u00a0\u00a0\u00a0returns (Price);", "}"] },
});

const paging = vary(screenful, {
  nodes: {
    phone: { tag: "page 2 of the newest" },
    lister: { kind: "client", at: [1, 1], label: "A seller", tag: { text: "lists a new camera", tone: "warn" } },
  },
  links: ["lister > front"],
  flows: ["req+res 0.8: phone > front > api > db", "write 0.4: lister > front > api > db"],
  note: {
    title: "The next twenty, two ways",
    rows: ["GET /cameras?page=2", "→ 1 repeated, all shifted", "GET /cameras?after=c8812", "→ exactly the next 20"],
  },
});

const oldApp = vary(screenful, {
  nodes: {
    phone: { label: "App 5.1", sub: "92% of phones", tag: { text: "reads the new field", tone: "good" } },
    old: { kind: "phone", at: [1, 1], label: "App 2.0", sub: "8% of phones", tag: { text: "price is missing", tone: "bad" } },
  },
  links: ["old <> front"],
  flows: ["req+res 0.9: phone > front", "req+bad 0.5: old > front", "req+res 1.6: front > api > db"],
  note: { title: "camera 41, before and after", rows: ["price: 240", "price: { amount, currency }"] },
});

const everywhere = vary(services, {
  nodes: {
    partner: { kind: "external", at: [1, 1], label: "Price comparer" },
  },
  links: ["phone <> front | GraphQL", "partner <> front | REST"],
  flows: ["req+res 0.8: phone > front", "req+res 0.6: partner > front", "event+event 3: front > sellers|api|shipping"],
  note: {
    title: "Good at · weak at",
    rows: ["REST: caching, strangers", "\u00a0\u00a0weak: many small trips", "GraphQL: varied screens", "\u00a0\u00a0weak: caching, cost caps", "gRPC: speed, strict types", "\u00a0\u00a0weak: browsers"],
  },
});

const recap = vary(everywhere, {
  nodes: { cdn: { kind: "cdn", at: [1, 1], sub: "copies of GETs" }, partner: { at: [0, 1] }, phone: { sub: undefined } },
  unlink: ["partner > front"],
  links: ["partner <> cdn | REST", "cdn <> front"],
  flows: ["req+res 0.8: phone > front", "req+res 0.9: partner > cdn", "req+res 0.3: cdn > front", "event+event 3: front > sellers|api|shipping"],
});

export const apiStyles: Lesson = {
  id: "api-styles",
  title: "API styles",
  summary: "The same shop screen fetched with REST, GraphQL and gRPC, and how to tell which conversation needs which.",
  minutes: 10,
  level: "beginner",
  metrics: [
    { key: "trips", label: "Trips from phone", warn: 2, bad: 4 },
    { key: "kb", label: "Downloaded", unit: "KB", warn: 20, bad: 45 },
    { key: "ms", label: "Time to screen", unit: "ms", warn: 250, bad: 500 },
  ],
  goals: [
    { text: "Read and design plain REST addresses", step: 2 },
    { text: "Recognise over-fetching and under-fetching", step: 3 },
    { text: "Know what GraphQL gives, and what it asks in return", step: 6 },
    { text: "Page through lists without skips or repeats", step: 8 },
    { text: "Pick a style for each kind of caller", step: 10 },
  ],
  steps: [
    {
      title: "One screen, four questions",
      short: "Four trips",
      kind: "problem",
      body: [
        "A shop for second-hand cameras has an app. To draw one product page it asks for the camera, then for the seller named in that answer, then the reviews, then the shipping price.",
        "On a mobile network each question takes about 150 ms, nearly all of it travel. Four in a row make **600 ms**, and the shopper watches the page arrive in pieces.",
      ],
      aside: { kind: "key", text: "Between a phone and a server, the number of trips usually matters more than the work done at the other end." },
      metrics: { trips: 4, kb: 54, ms: 600 },
      scene: four,
    },
    {
      title: "Every thing has an address",
      short: "REST",
      kind: "idea",
      body: [
        "The shop’s interface follows [[REST]]. Each thing it knows about, called a resource, has its own URL, and the standard HTTP methods say what to do with it. Status codes say how it went.",
        "The gain is that everybody already speaks this. A browser or a CDN can keep a copy of a `GET`, and a client can safely repeat one, without knowing what a camera is.",
      ],
      aside: { kind: "tip", text: "Use nouns in the path and let the method be the verb: `DELETE /cameras/41`, rather than `POST /deleteCamera`." },
      metrics: { trips: 4, kb: 54, ms: 600 },
      scene: rest,
    },
    {
      title: "Too much, and not enough",
      short: "Bad fit",
      kind: "problem",
      body: [
        "The camera’s answer is 30 KB: every photo size, the full description, the repair history. This page shows 2 KB of it. That is [[over-fetching]].",
        "It also names the seller by id only, so a second question is needed to learn that seven is called Marta. That is [[under-fetching]]. Both come from the same place: the answers are shaped like the shop’s data, and the page is shaped like something else.",
      ],
      metrics: { trips: 4, kb: 54, ms: 600 },
      scene: wasteful,
    },
    {
      title: "One address per screen",
      short: "Screen endpoint",
      kind: "build",
      body: [
        "Put a small service in front that knows the app’s screens. The phone asks it for `/camera-page/41`; it collects the four parts from next door, where a trip costs 1 ms, and sends back what the page shows.",
        "This is a [[backend for frontend]]. It is still ordinary HTTP and still easy to cache. The cost is people’s time: every change to a screen now needs a change here too, and each kind of app tends to want its own.",
      ],
      changed: ["+ A backend that answers per screen", "~ Trips over the mobile network: 4 → 1", "~ Downloaded: 54 KB → 6 KB"],
      metrics: { trips: 1, kb: 6, ms: 165 },
      scene: screenful,
    },
    {
      title: "Let the screen write the question",
      short: "GraphQL",
      kind: "build",
      body: [
        "With [[GraphQL]] there is one address, and the app sends a query that lists the fields it wants. The answer comes back in the same shape. A new screen needs a new query and no work on the server.",
        "The server publishes a schema: every type, every field, how they connect. Tools check queries against it before they ship, which is much of why teams with many different screens like it.",
      ],
      changed: ["~ Per-screen addresses → one address and a query language", "+ A typed schema that clients can explore"],
      metrics: { trips: 1, kb: 5, ms: 165 },
      scene: graph,
    },
    {
      title: "Twenty cameras, twenty-one queries",
      short: "N+1",
      kind: "detail",
      body: [
        "A results page asks for twenty cameras with their sellers. The server fetches the list, then runs the “find the seller” function once per camera. This is the [[N+1 query]] problem, and GraphQL makes it easy to walk into.",
        "The cure is batching: gather the ids for a moment and fetch all the sellers with one query. You also need a ceiling on how deep or costly a query may be, because clients can now ask for anything.",
      ],
      aside: { kind: "careful", text: "Queries usually travel as `POST`, which browsers and CDNs don’t cache. Saving queries under an id and calling them with `GET` brings that back." },
      metrics: { trips: 1, kb: 9, ms: 300 },
      scene: manyQueries,
    },
    {
      title: "Between your own machines",
      short: "gRPC",
      kind: "build",
      body: [
        "The shop has grown into separate services that call each other thousands of times a second. They use [[gRPC]]: you describe the calls in a `.proto` file, and it generates the code for both ends. Calling another service looks like calling a function.",
        "Messages are compact binary, and many share one HTTP/2 connection. A wrong field name fails when you build instead of in production. Browsers can’t speak it directly; they need a translating proxy.",
      ],
      changed: ["~ Shop API → three services", "+ gRPC between them, from shared contracts"],
      metrics: { trips: 1, kb: 6, ms: 160 },
      scene: services,
    },
    {
      title: "The next twenty, without repeats",
      short: "Cursors",
      kind: "detail",
      body: [
        "Lists come in pages. With `?page=2` the database counts past twenty rows and returns the next. If somebody lists a camera in between, everything moves down one place and the shopper sees the last item twice. Deep pages are slow too, because all that counting is real work.",
        "A [[cursor]] says where you stopped: “twenty after `c8812`”. An index finds that spot at once, and new arrivals don’t shift it. You do give up jumping straight to page 37.",
      ],
      metrics: { trips: 1, kb: 9, ms: 165 },
      scene: paging,
    },
    {
      title: "The app nobody updates",
      short: "Old clients",
      kind: "detail",
      body: [
        "You turn `price` from a number into an amount with a currency. The new app is fine. Version 2.0, still on 8% of phones, shows a blank where the price was. You can’t update those phones.",
        "So **add, don’t change**: keep `price` and put `price_with_currency` beside it, and have clients ignore fields they don’t know. When a break can’t be avoided, run `/v2` next to `/v1` and watch the old one’s traffic fall before you remove it. That is [[API versioning]].",
      ],
      metrics: { trips: 1, kb: 6, ms: 165 },
      scene: oldApp,
    },
    {
      title: "Which one, where?",
      short: "Choosing",
      kind: "tradeoff",
      body: [
        "Ask who is calling. **Strangers** get REST: a price comparison site can read your documentation and be working by lunchtime. **Your own varied screens** are where GraphQL, or a backend per app, repays its upkeep. **Your own services** suit gRPC.",
        "One product often uses all three. It is equally normal to use REST for everything, and for a small team with one app that is usually the right answer.",
      ],
      aside: { kind: "tip", text: "Changing style is rarely urgent. A slow REST screen is often fixed by one better-shaped endpoint." },
      metrics: { trips: 1, kb: 5, ms: 160 },
      scene: everywhere,
    },
    {
      title: "API styles, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "REST gives each thing an address and lets the rest of the web help. GraphQL lets the screen choose its fields, if you keep an eye on the queries behind it. gRPC gives your own services fast calls with strict contracts.",
        "Whichever you use: few trips over slow networks, cursors for long lists, and additions instead of changes once somebody depends on you.",
      ],
      aside: { kind: "key", text: "An API is a promise to code you can’t see. Choose the shape for the caller, then keep the promise." },
      metrics: { trips: 1, kb: 5, ms: 160 },
      scene: recap,
    },
  ],
};
