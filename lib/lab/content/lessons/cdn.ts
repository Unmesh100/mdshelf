import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const far = scene({
  nodes: {
    nz: { kind: "zone", at: [0, 0], size: [1.5, 1.5], label: "Auckland" },
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers", tag: { text: "still no map", tone: "bad" } },
    de: { kind: "zone", at: [3.1, -0.65], size: [1.5, 2.9], label: "Frankfurt" },
    origin: { kind: "server", at: [3.1, 0], label: "Map server", load: 38 },
    tiles: { kind: "store", at: [3.1, -1.3], label: "Map images" },
  },
  links: ["walkers <> origin | 280 ms, 6 times", "origin <> tiles"],
  flows: ["slow+slow 1.2: walkers > origin", "req+res 0.8: origin > tiles"],
});

const distances = scene({
  nodes: {
    walkers: { kind: "users", at: [-0.4, 0], count: 3, label: "Auckland", tag: { text: "18,000 km", tone: "bad" } },
    origin: { kind: "server", at: [1.6, 0], label: "Map server", sub: "Frankfurt" },
    berlin: { kind: "users", at: [2.9, 0], count: 3, label: "Berlin" },
    ny: { kind: "users", at: [1.6, -1.6], count: 3, label: "New York" },
    singapore: { kind: "users", at: [1.6, 1.8], count: 3, label: "Singapore" },
  },
  links: ["berlin <> origin | 10 ms", "ny <> origin | 90 ms", "singapore <> origin | 160 ms", "walkers <> origin | 280 ms"],
  flows: ["req+res 1.4: berlin > origin", "req+res 0.5: ny > origin", "slow+slow 0.3: singapore > origin", "slow+slow 0.3: walkers > origin"],
});

const edge = scene({
  nodes: {
    nz: { kind: "zone", at: [0, -0.65], size: [1.5, 2.9], label: "Auckland" },
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers", tag: { text: "map in 95 ms", tone: "good" } },
    pop: { kind: "cdn", at: [0, -1.4], label: "CDN, Auckland", sub: "copies of map images" },
    de: { kind: "zone", at: [3.1, -0.65], size: [1.5, 2.9], label: "Frankfurt" },
    origin: { kind: "server", at: [3.1, 0], label: "Origin", load: 6 },
    tiles: { kind: "store", at: [3.1, -1.4], label: "Map images" },
  },
  links: ["walkers <> pop | 12 ms", "pop ~> origin", "origin <> tiles"],
  flows: ["req+res 3: walkers > pop", "slow+res 0.2: pop > origin"],
});

const first = vary(edge, {
  nodes: {
    walkers: { count: 1, label: "The first walker", tag: { text: "650 ms, this once", tone: "warn" } },
    pop: { tag: { text: "Routeburn? not yet", tone: "warn" } },
  },
  links: ["pop <> origin"],
  flows: ["req+res 0.6: walkers > pop", "slow+res 0.6: pop > origin", "req+res 0.6: origin > tiles"],
  note: { title: "The label on each image", rows: ["Cache-Control:", ["  public", "may be shared"], ["  max-age=86400", "for a day"]] },
});

const crowd = scene({
  nodes: {
    e1: { kind: "cdn", at: [0, -1.8], label: "Auckland" },
    e2: { kind: "cdn", at: [0, -0.6], label: "Oslo" },
    e3: { kind: "cdn", at: [0, 0.6], label: "Denver" },
    e4: { kind: "cdn", at: [0, 1.8], label: "and 297 more" },
    origin: { kind: "server", at: [2.4, 0], label: "Origin", load: 93, state: "hot", tag: { text: "same image, 300 times", tone: "bad" } },
    tiles: { kind: "store", at: [3.8, 0], label: "Map images", tag: "40,000 are new" },
  },
  links: ["e1 > origin", "e2 > origin", "e3 > origin", "e4 > origin", "origin <> tiles"],
  flows: ["req 0.9: e1 > origin", "req 0.9: e2 > origin", "req 0.9: e3 > origin", "req 0.9: e4 > origin", "slow+res 1.4: origin > tiles"],
});

const shield = scene({
  nodes: {
    e1: { kind: "cdn", at: [0, -1.8], label: "Auckland" },
    e2: { kind: "cdn", at: [0, -0.6], label: "Oslo" },
    e3: { kind: "cdn", at: [0, 0.6], label: "Denver" },
    e4: { kind: "cdn", at: [0, 1.8], label: "and 297 more" },
    guard: { kind: "cdn", at: [1.7, 0], label: "Shield", sub: "Amsterdam", tone: "ochre", tag: { text: "asks once for all 300", tone: "good" } },
    origin: { kind: "server", at: [3.1, 0], label: "Origin", load: 9 },
    tiles: { kind: "store", at: [4.4, 0], label: "Map images" },
  },
  links: ["e1 > guard", "e2 > guard", "e3 > guard", "e4 > guard", "guard > origin", "origin <> tiles"],
  flows: ["req 0.9: e1 > guard", "req 0.9: e2 > guard", "req 0.9: e3 > guard", "req 0.9: e4 > guard", "req+res 0.3: guard > origin > tiles"],
});

const washedOut = vary(edge, {
  nodes: {
    walkers: { count: 5, tag: { text: "heading for the bridge", tone: "bad" } },
    pop: { sub: "18 hours left", tag: { text: "map: bridge here", tone: "bad" } },
    tiles: { tag: { text: "map: bridge gone", tone: "good" } },
  },
  links: ["pop .. origin"],
  flows: ["req+res 2: walkers > pop"],
});

const versioned = vary(edge, {
  nodes: {
    walkers: { count: 5, tag: { text: "“bridge closed”", tone: "good" } },
    pop: { sub: "both, side by side", tag: { text: "v41 old, v42 new", tone: "good" } },
    tiles: { tag: { text: "v42/routeburn.png", tone: "good" } },
  },
  flows: ["req+res 2: walkers > pop", "req+res 0.3: pop > origin", "req+res 0.3: origin > tiles"],
  note: { title: "Two kinds of file", rows: [["the page", "keep 60 s"], ["  asks for", "v42/…"], ["the image", "keep 1 year"], ["  if it changes", "new name"]] },
});

const purge = scene({
  nodes: {
    ranger: { kind: "client", at: [3.4, 0], label: "Ranger’s office", sub: "corrects a page" },
    origin: { kind: "server", at: [2, 0], label: "Origin" },
    e1: { kind: "cdn", at: [0.2, -1.5], label: "Auckland", tag: { text: "dropped", tone: "good" } },
    e2: { kind: "cdn", at: [0.2, 0], label: "Oslo", tag: { text: "dropped", tone: "good" } },
    e3: { kind: "cdn", at: [0.2, 1.5], label: "Denver", tag: { text: "dropped", tone: "good" } },
  },
  links: ["ranger > origin | save", "origin ~> e1", "origin ~> e2", "origin ~> e3"],
  flows: ["write 0.5: ranger > origin", "event 0.6: origin > e1", "event 0.6: origin > e2", "event 0.6: origin > e3"],
  note: { title: "PURGE trail:routeburn", rows: [["reaches 300 cities", "~2 s"], ["pages dropped", "14"], ["then", "next visit refills"]] },
});

const personal = scene({
  nodes: {
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers" },
    pop: { kind: "cdn", at: [1.3, 0], label: "CDN, Auckland", tag: "sorts by kind" },
    images: { kind: "cache", at: [1.3, -1.7], label: "Map images", sub: "kept for a year" },
    weather: { kind: "cache", at: [1.3, 1.7], label: "Mountain weather", sub: "kept for 60 s" },
    origin: { kind: "server", at: [3.3, 0], label: "Origin", sub: "Frankfurt" },
    routes: { kind: "db", at: [3.3, -1.5], label: "My saved routes", tag: { text: "private, never kept", tone: "warn" } },
  },
  links: ["walkers <> pop", "pop <> images", "pop <> weather", "pop <> origin | open line", "origin <> routes"],
  flows: ["req+res 1.8: walkers > pop", "req+res 1.2: pop > images", "req+res 0.6: pop > weather", "req+res 0.5: pop > origin > routes"],
});

const bill = vary(edge, {
  nodes: {
    walkers: { tag: undefined },
    pop: { tag: "62 TB × $0.04", sub: "95% of the traffic" },
    origin: { tag: "3 TB × $0.08", load: 6 },
  },
  note: {
    title: "Traffic bill, per month",
    rows: [
      { label: "No CDN", value: 100, text: "$5,200", tone: "bad" },
      { label: "With CDN", value: 52, text: "$2,700", tone: "good" },
    ],
  },
});

const finished = scene({
  nodes: {
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers", sub: "anywhere" },
    pop: { kind: "cdn", at: [1.3, 0], label: "Nearest edge", sub: "300 cities", tag: { text: "95% end here", tone: "good" } },
    guard: { kind: "cdn", at: [2.6, 0], label: "Shield", sub: "Amsterdam", tone: "ochre" },
    origin: { kind: "server", at: [2.6, -1.6], label: "Origin", sub: "Frankfurt", load: 6 },
    tiles: { kind: "store", at: [4, -1.6], label: "Map images", tag: "v42/…" },
  },
  links: ["walkers <> pop | 12 ms", "pop ~> guard", "guard ~> origin", "origin <> tiles"],
  flows: ["req+res 3: walkers > pop", "req+res 0.4: pop > guard", "req+res 0.15: guard > origin > tiles"],
});

export const cdn: Lesson = {
  id: "cdn",
  title: "Content delivery networks",
  summary: "Keep copies of your files near the people who want them, and replace the copies when the files change.",
  minutes: 10,
  level: "beginner",
  reads: ["systems-at-scale/04-caching-with-care"],
  metrics: [
    { key: "akl", label: "Map in Auckland", unit: "ms", warn: 400, bad: 1000 },
    { key: "hit", label: "Served nearby", unit: "%", warn: 80, bad: 50 },
    { key: "origin", label: "Asked of origin", unit: "/s", warn: 300, bad: 800 },
    { key: "cost", label: "Traffic bill", unit: "$" },
  ],
  goals: [
    { text: "Explain why a faster server can’t fix distance", step: 2 },
    { text: "Follow a file from origin to edge", step: 4 },
    { text: "Change a file that is copied in 300 places", step: 9 },
    { text: "Decide what may be kept, and for whom", step: 10 },
  ],
  steps: [
    {
      title: "A map that loads while you wait at the trailhead",
      short: "Far away",
      kind: "problem",
      body: [
        "A hiking site draws its maps from small square images, all stored on a server in Frankfurt. In Berlin a map appears at once. In Auckland it takes **1.7 seconds**, on a good connection.",
        "One round trip from Auckland to Frankfurt takes 280 milliseconds, and opening a map takes six of them: two to connect, one for the page, three for the images. The server isn’t what is slow. It answers in a few milliseconds.",
      ],
      metrics: { akl: 1700, hit: 0, origin: 1000, cost: 5200 },
      scene: far,
    },
    {
      title: "Light is slower than you’d like",
      short: "Distance",
      kind: "idea",
      body: [
        "Signals in glass fibre cover about 200,000 kilometres a second. Auckland is 18,000 away, so there and back takes 180 ms at the very least, and real cables take detours.",
        "A faster server doesn’t shorten that, and neither does a wider connection. You can make fewer trips, or you can **make the trip shorter**, by keeping the images somewhere closer.",
      ],
      metrics: { akl: 1700, hit: 0, origin: 1000, cost: 5200 },
      scene: distances,
    },
    {
      title: "Copies near the walkers",
      short: "Edge copies",
      kind: "build",
      body: [
        "A [[content delivery network]] is a company with servers in hundreds of cities. You point the site’s address at it, and walkers are directed to the nearest location, called an [[edge]]. From Auckland that is 12 ms away instead of 280.",
        "The six trips are still there, but short. The map shows up in **95 ms**. Your own server, now called the [[origin]], sees 50 requests a second where it used to see a thousand.",
      ],
      changed: ["+ A CDN in front of the site", "~ Map in Auckland: 1,700 ms → 95 ms", "~ Asked of origin: 1,000 → 50 a second"],
      metrics: { akl: 95, hit: 95, origin: 50, cost: 2700 },
      scene: edge,
    },
    {
      title: "Somebody has to be first",
      short: "First visit",
      kind: "detail",
      body: [
        "Nobody ships all the images to every city in advance. The first walker in Auckland to open the Routeburn Track finds the edge empty. The edge asks the origin, passes the image on, and keeps a copy for the next person.",
        "How long it keeps it is your decision, written in a header called [[Cache-Control]] that travels with each image. Here it’s a day. An image few people ask for may be thrown out sooner to make room.",
      ],
      metrics: { akl: 650, hit: 95, origin: 50, cost: 2700 },
      scene: first,
    },
    {
      title: "Three hundred first visits",
      short: "Every edge asks",
      kind: "problem",
      body: [
        "The summer maps come out: 40,000 new images. Every edge starts without them, and each has to fetch its own copies. Oslo doesn’t know that Denver asked for the same picture a second ago.",
        "So the origin sends **the same image up to 300 times**, on an evening when three times as many people as usual are looking. It’s busier than it was before there was a CDN.",
      ],
      metrics: { akl: 650, hit: 65, origin: 1050, cost: 2700 },
      scene: crowd,
    },
    {
      title: "One edge asks for all of them",
      short: "Origin shield",
      kind: "build",
      body: [
        "Choose one CDN location near the origin and make the others go through it. This is an [[origin shield]]. Oslo misses and asks the shield. Denver misses, asks the shield, and it already has the image.",
        "The origin is asked **once per image** instead of once per city. For the first walker in each place it’s about as slow as before. The gain is all on your side of the ocean.",
      ],
      changed: ["+ A shield between the edges and the origin", "~ Asked of origin: 1,050 → 40 a second"],
      metrics: { akl: 650, hit: 65, origin: 40, cost: 2700 },
      scene: shield,
    },
    {
      title: "The bridge is gone, the map says otherwise",
      short: "Old copies",
      kind: "problem",
      body: [
        "Overnight a flood takes out a footbridge. The map is corrected within the hour, in Frankfurt. In Auckland the edge has a copy that it may keep for a day, and **18 hours of it are left**.",
        "You could shorten the day to a minute, but then the edges would ask for everything again each minute, and you’d be back where you started. The copies aren’t the problem. The trouble is that two different maps have the same name.",
      ],
      metrics: { akl: 95, hit: 95, origin: 10, cost: 2700 },
      scene: washedOut,
    },
    {
      title: "New content, new name",
      short: "Versioned names",
      kind: "build",
      body: [
        "Put a version in the address: `v42/routeburn.png`. An image never changes under its name, so edges and phones may keep it for a year. A corrected map gets a **new name**, which no cache has seen before.",
        "Only the page that lists the images must be fresh, so it’s kept for a minute. This is [[cache busting]]. Build tools do the same for scripts and stylesheets, with a hash of the contents as the version.",
      ],
      changed: ["~ Images: same name for a day → new name per version", "~ Pages are kept for 60 seconds"],
      metrics: { akl: 95, hit: 96, origin: 10, cost: 2700 },
      scene: versioned,
    },
    {
      title: "Taking something back",
      short: "Purging",
      kind: "detail",
      body: [
        "Some addresses can’t change. The trail’s own page is linked from everywhere, and a ranger has to correct it now. For that a CDN offers a [[purge]]: tell it to drop an address, or everything with a certain tag, and all edges do so within seconds.",
        "Use it for exceptions. A purge **can’t reach copies in people’s browsers**, and clearing everything at once sends the whole world to your origin.",
      ],
      metrics: { akl: 95, hit: 94, origin: 15, cost: 2700 },
      scene: purge,
    },
    {
      title: "What about things that change?",
      short: "Dynamic content",
      kind: "detail",
      body: [
        "Mountain weather changes, but it’s the same for everybody, and a minute old is fine. Keep it for 60 seconds. A walker’s saved routes are different: mark them `private, no-store`, because a shared copy could be shown to **somebody else**.",
        "Even those are quicker through the CDN. The walker connects to an edge 12 ms away, and the edge has a connection to Frankfurt already open, which saves the hellos across the world.",
      ],
      metrics: { akl: 95, hit: 95, origin: 40, cost: 2700 },
      scene: personal,
    },
    {
      title: "What it costs, and when to skip it",
      short: "The bill",
      kind: "tradeoff",
      body: [
        "Hosting companies charge for data that leaves them, and CDNs usually charge less for the same amount. Here the traffic bill falls by **about half**. Prices differ by region and volume, so do your own sum.",
        "You also take on another supplier, another place where old data can hide, and another thing between you and your visitors when something breaks. If they all live in one city and your files are few, a good cache header may be enough.",
      ],
      aside: { kind: "tip", text: "The browser has a cache too, it’s even closer than the edge, and it’s free. The same header controls both." },
      metrics: { akl: 95, hit: 95, origin: 40, cost: 2700 },
      scene: bill,
    },
    {
      title: "Content delivery, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Distance is the part of a slow page that no server can fix, so keep copies close to people. Let the edges fill themselves as visitors ask, and put a shield in front of the origin.",
        "Give every version of a file its own name and it can be kept forever. Purge the few things that can’t be renamed, and never let a shared cache keep what belongs to one person.",
      ],
      metrics: { akl: 95, hit: 95, origin: 40, cost: 2700 },
      scene: finished,
    },
  ],
};
