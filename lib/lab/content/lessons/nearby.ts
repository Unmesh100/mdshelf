import { scene, vary } from "../../scene";
import type { Lesson, SceneNode } from "../../types";

const charger = (at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "client", icon: "bolt", at, label: "Charger", ...more });
const square = (at: [number, number], label: string, more: Partial<SceneNode> = {}): SceneNode => ({ kind: "zone", at, size: [1.16, 1.16], label, ...more });

const brief = scene({
  nodes: {
    driver: { kind: "phone", at: [0, 0], label: "Driver", tag: { text: "battery at 9%", tone: "warn" } },
    app: { kind: "server", at: [1.3, 0], state: "ghost", label: "Something" },
    db: { kind: "db", at: [2.6, 0], label: "Chargers", sub: "2 million rows" },
  },
  links: ["driver <> app", "app <> db"],
  flows: ["req+res 1.4: driver > app"],
  note: { title: "On a napkin", rows: [["searches", "50 million a day"], ["at peak", "2,500 /s"], ["chargers", "2 million"], ["changes", "2,000 a day"]] },
});

const strips = scene({
  nodes: {
    lat: { kind: "zone", at: [0, 0], size: [4.4, 0.9], label: "latitude: 12,000", tone: "blue" },
    lon: { kind: "zone", at: [0, 0], size: [0.9, 4.4], label: "longitude: 9,000", tone: "orange" },
    driver: { kind: "phone", at: [0, 0], label: "Driver" },
    c1: charger([1.7, 0], { label: "Charger in Poland", tag: { text: "700 km away", tone: "bad" } }),
    c2: charger([-1, 0], { label: "Charger in Wales", tag: { text: "600 km away", tone: "bad" } }),
    c3: charger([0, 1.15], { label: "Charger in France", tag: { text: "900 km away", tone: "bad" } }),
  },
});

const squares = scene({
  nodes: {
    z0: square([-1.2, -1.2], "A1"),
    z1: square([0, -1.2], "A2"),
    z2: square([1.2, -1.2], "A3"),
    z3: square([-1.2, 0], "B1"),
    z4: square([0, 0], "B2", { tone: "blue" }),
    z5: square([1.2, 0], "B3"),
    z6: square([-1.2, 1.2], "C1"),
    z7: square([0, 1.2], "C2"),
    z8: square([1.2, 1.2], "C3"),
    driver: { kind: "phone", at: [0.2, -0.25], label: "Driver", tag: { text: "I am in B2", tone: "good" } },
    c1: charger([-0.2, 0.3], { tag: { text: "B2", tone: "good" } }),
    c2: charger([1.05, -0.3], { tag: "B3" }),
    c3: charger([-1.15, -0.1], { tag: "B1" }),
    c4: charger([1.2, -1.2], { tag: "A3" }),
    c5: charger([-1.2, 1.2], { tag: "C1" }),
  },
});

const nested = scene({
  nodes: {
    big: { kind: "zone", at: [0, 0], size: [3.6, 3.6], label: "u17" },
    mid: { kind: "zone", at: [0.45, 0.45], size: [2.3, 2.3], label: "u173", tone: "blue" },
    small: { kind: "zone", at: [0.85, 0.85], size: [1.15, 1.15], label: "u173z", tone: "orange" },
    driver: { kind: "phone", at: [0.85, 0.85], label: "Driver", tag: { text: "u173zq…", tone: "good" } },
  },
  note: { title: "Letters and sizes", rows: [["u173", "39 × 20 km"], ["u173z", "4.9 × 4.9 km"], ["u173zq", "1.2 × 0.6 km"], ["u173zq7", "150 × 150 m"]] },
});

const border = scene({
  nodes: {
    z4: square([0, 0], "u173z", { size: [1.76, 1.76], tone: "blue" }),
    z5: square([1.8, 0], "u179b", { size: [1.76, 1.76] }),
    driver: { kind: "phone", at: [0.5, -0.2], label: "Driver", tag: { text: "searches u173z", tone: "warn" } },
    c1: charger([-0.4, 0.4], { tag: { text: "found, 1.8 km", tone: "good" } }),
    c2: charger([1.3, -0.2], { tag: { text: "80 m away, not found", tone: "bad" } }),
  },
  links: ["driver > c1", "driver x> c2"],
  flows: ["req+res 0.8: driver > c1", "bad 0.6: driver > c2 !"],
});

const nine = vary(squares, {
  nodes: {
    z0: { label: "u176n", tone: "blue" },
    z1: { label: "u176p", tone: "blue" },
    z2: { label: "u17d0", tone: "blue" },
    z3: { label: "u173y", tone: "blue" },
    z4: { label: "u173z", tone: "blue" },
    z5: { label: "u179b", tone: "blue" },
    z6: { label: "u173w", tone: "blue" },
    z7: { label: "u173x", tone: "blue" },
    z8: { label: "u1798", tone: "blue" },
    circle: { kind: "ring", at: [0.2, -0.25], radius: 0.95, marks: [{ deg: 180, label: "2 km", tone: "orange" }] },
    driver: { tag: undefined },
    c1: { tag: { text: "1.1 km", tone: "good" } },
    c2: { tag: { text: "1.8 km", tone: "good" } },
    c3: { tag: { text: "2.9 km, dropped", tone: "bad" } },
    c4: { tag: { text: "3.6 km, dropped", tone: "bad" } },
    c5: null,
  },
  note: { title: "For each search", rows: ["1  own square + 8 around", "2  measure each distance", "3  drop what is too far", "4  sort, keep 20"] },
});

const tree = scene({
  nodes: {
    q1: { kind: "zone", at: [-0.95, -0.95], size: [1.86, 1.86], label: "64 chargers" },
    q2: { kind: "zone", at: [-0.95, 0.95], size: [1.86, 1.86], label: "12 chargers" },
    q3: { kind: "zone", at: [0.95, 0.95], size: [1.86, 1.86], label: "41 chargers" },
    q41: { kind: "zone", at: [0.475, -1.425], size: [0.91, 0.91], label: "77", tone: "orange" },
    q42: { kind: "zone", at: [1.425, -1.425], size: [0.91, 0.91], label: "58", tone: "orange" },
    q43: { kind: "zone", at: [0.475, -0.475], size: [0.91, 0.91], label: "96", tone: "orange" },
    q44a: { kind: "zone", at: [1.19, -0.71], size: [0.44, 0.44], label: "", tone: "red" },
    q44b: { kind: "zone", at: [1.66, -0.71], size: [0.44, 0.44], label: "", tone: "red" },
    q44c: { kind: "zone", at: [1.19, -0.24], size: [0.44, 0.44], label: "", tone: "red" },
    q44d: { kind: "zone", at: [1.66, -0.24], size: [0.44, 0.44], label: "", tone: "red" },
    driver: { kind: "phone", at: [1.19, -0.71], label: "Driver in town" },
    driver2: { kind: "phone", at: [-0.95, 0.95], label: "Driver in the hills" },
  },
  note: { title: "Split until under 100", rows: [["hills", "1 square, 12 chargers"], ["suburbs", "1 square, 96"], ["centre", "4 tiny squares"]] },
});

const choose = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "App servers" },
    grid: { kind: "db", at: [1.5, -0.9], label: "Any database", tag: { text: "a column: u173zq7", tone: "good" } },
    mem: { kind: "search", at: [1.5, 0.9], label: "Index server", tone: "violet", tag: "a tree in memory" },
    db: { kind: "db", at: [2.9, 0.9], label: "Chargers", sub: "read at every start" },
  },
  links: ["app <> grid", "app <> mem", "db > mem"],
  flows: ["req+res 0.8: app > grid", "req+res 0.8: app > mem", "slow 0.3: db > mem"],
  note: { title: "Which suits better?", rows: [["lives in any database", "grid"], ["one item moves", "grid"], ["town and country", "tree"], ["exactly 20 nearest", "tree"]] },
});

const serving = scene({
  nodes: {
    driver: { kind: "users", at: [0, 0], count: 10, label: "Drivers", sub: "2,500 searches a second" },
    app: { kind: "server", at: [1.2, 0], label: "App servers" },
    i1: { kind: "search", at: [2.5, -1.2], label: "Index copy", load: 24 },
    i2: { kind: "search", at: [2.5, 0], label: "Index copy", load: 26 },
    i3: { kind: "search", at: [2.5, 1.2], label: "Index copy", load: 25 },
    db: { kind: "db", at: [3.8, 0], label: "Chargers", tag: { text: "a few changes a minute", tone: "good" } },
  },
  links: ["driver <> app", "app <> i1", "app <> i2", "app <> i3", "db ~> i1", "db ~> i2", "db ~> i3"],
  flows: ["req+res 2: driver > app", "req+res 2: app > i1|i2|i3", "event 0.4: db > i1|i2|i3"],
});

const moving = scene({
  nodes: {
    driver: { kind: "phone", at: [0, -0.7], label: "Driver", tag: { text: "battery at 0%", tone: "bad" } },
    vans: { kind: "users", at: [0, 0.8], count: 12, label: "40,000 rescue vans", sub: "each reports every 5 s" },
    app: { kind: "server", at: [1.3, 0], label: "App servers" },
    db: { kind: "db", at: [2.5, 0], label: "Chargers and vans", load: 98, state: "hot", tag: { text: "8,000 updates a second", tone: "bad" } },
    i1: { kind: "search", at: [3.7, 0], label: "Index copies", tag: { text: "40 s behind", tone: "bad" } },
  },
  links: ["driver <> app @x", "vans > app @x", "app <> db", "db ~> i1"],
  flows: ["write 2.5: vans > app", "write 2.5: app > db", "slow 1: db > i1", "req+slow 0.5: driver > app"],
});

const positions = scene({
  nodes: {
    driver: { kind: "phone", at: [0, 0], label: "Driver" },
    app: { kind: "server", at: [1.3, 0], label: "App servers" },
    i1: { kind: "search", at: [2.6, 0], label: "Index copies", sub: "chargers only" },
    vans: { kind: "users", at: [0, 1.4], count: 12, label: "40,000 rescue vans", sub: "each reports every 5 s" },
    receiver: { kind: "service", at: [1.3, 1.4], label: "Positions in" },
    spots: { kind: "cache", at: [2.6, 1.4], label: "Vans right now", tag: { text: "gone after 30 s", tone: "good" }, load: 22 },
    history: { kind: "log", at: [1.3, 2.7], label: "Where they were", fill: [6, 7] },
  },
  links: ["driver <> app", "app <> i1", "app <> spots @z", "vans > receiver", "receiver > spots", "receiver > history"],
  flows: ["req+res 0.8: driver > app > i1", "req+res 0.8: app > spots", "write 2.4: vans > receiver > spots", "event 0.8: receiver > history"],
});

const river = scene({
  nodes: {
    water: { kind: "zone", at: [0.75, 0.1], size: [0.62, 3.9], label: "River", tone: "blue" },
    driver: { kind: "phone", at: [0, 0], label: "Driver" },
    v12: { kind: "client", at: [1.6, 0], label: "Van 12", icon: "cart", tag: { text: "1.2 km, but no bridge", tone: "bad" } },
    v31: { kind: "client", at: [0, 1.6], label: "Van 31", icon: "cart", tag: { text: "2.6 km, clear road", tone: "good" } },
    v07: { kind: "client", at: [-1.5, 0.3], label: "Van 7", icon: "cart", tag: "3.9 km" },
  },
  links: ["v12 x> driver", "v31 > driver", "v07 ~> driver"],
  flows: ["event 0.7: v31 > driver"],
  note: { title: "Minutes by road", rows: [{ label: "Van 31", value: 30, text: "6 min", tone: "good" }, { label: "Van 7", value: 45, text: "9 min", tone: "good" }, { label: "Van 12", value: 95, text: "19 min", tone: "bad" }] },
});

const finished = vary(positions, {
  nodes: {
    driver: { label: "Drivers" },
    app: { sub: "9 squares, then measure" },
    i1: { sub: "chargers by square" },
    db: { kind: "db", at: [3.8, 0], label: "Chargers" },
    roads: { kind: "external", at: [2.6, -1.3], label: "Road times", icon: "pin", sub: "for the best 20" },
    spots: { load: undefined, tag: undefined, sub: "gone after 30 s" },
    vans: { sub: undefined },
    history: null,
  },
  links: ["db ~> i1", "app <> roads"],
  flows: ["req+res 1: driver > app > i1", "req+res 0.8: app > spots", "req+res 0.4: app > roads", "write 1.8: vans > receiver > spots", "event 0.2: db > i1"],
});

export const nearby: Lesson = {
  id: "nearby",
  title: "Finding what’s nearby",
  summary: "Cut the map into squares, look next door as well, and keep moving things out of the database.",
  minutes: 12,
  level: "intermediate",
  metrics: [
    { key: "p95", label: "Search p95", unit: "ms", warn: 150, bad: 500 },
    { key: "rows", label: "Rows looked at", warn: 2000, bad: 10000 },
    { key: "missed", label: "Nearby ones missed", unit: "%", warn: 2, bad: 10 },
  ],
  goals: [
    { text: "Explain why ordinary indexes struggle with a map", step: 2 },
    { text: "Turn a position into a name that a database can look up", step: 4 },
    { text: "Search across borders without missing anything", step: 6 },
    { text: "Treat things that move differently from things that don’t", step: 11 },
  ],
  steps: [
    {
      title: "What are we building?",
      short: "The brief",
      kind: "problem",
      body: [
        "You are driving an electric car in Amsterdam with 9% left. The app must show the nearest chargers within two kilometres, quickly. If you run out altogether, it sends the nearest rescue van.",
        "There are two million chargers in Europe and 50 million searches a day, 2,500 a second at peak. Chargers hardly ever move. **Vans never stop moving.** Those will turn out to be two different problems.",
      ],
      aside: { kind: "key", text: "Ask of every kind of data how often it is read and how often it changes. Here both live on the same map and have nothing else in common." },
      metrics: { p95: "–", rows: "–", missed: "–" },
      scene: brief,
    },
    {
      title: "Two indexes don’t make a map",
      short: "Two strips",
      kind: "problem",
      body: [
        "Each charger has a latitude and a longitude, and each has an index. Ask for the right latitude and you get a strip four kilometres high that runs **right across Europe**, with 12,000 chargers in it.",
        "The longitude index gives another strip, from Norway to Spain. What you want is the little square where they cross. The database has to read at least one strip and throw almost all of it away.",
      ],
      metrics: { p95: 540, rows: 21000, missed: 0 },
      scene: strips,
    },
    {
      title: "Cut the map into squares",
      short: "Squares",
      kind: "idea",
      body: [
        "An index is good at one thing: finding rows with a given value. So give the map values. Draw a grid of squares a few kilometres wide, give each one a name, and store the name beside every charger.",
        "“What is near me?” becomes “what is in **B2**?”. That is a lookup on a single column, and any database can do it. Two directions have become one word.",
      ],
      changed: ["+ A column with the name of the square", "+ An index on that column"],
      metrics: { p95: 45, rows: 600, missed: "?" },
      scene: squares,
    },
    {
      title: "Names that fit inside each other",
      short: "Geohash",
      kind: "detail",
      body: [
        "A [[geohash]] names squares in a clever way. Divide the world into 32 boxes with a letter or digit each. Divide each box into 32 again, and add a character. The longer the name, the smaller the square.",
        "Everything in `u173z` starts with `u173`, so one stored name serves every size: ask for all names beginning with those letters. An ordinary index is sorted, which makes that quick.",
      ],
      aside: { kind: "tip", text: "The sizes are for the equator. Further north the boxes get narrower: in Amsterdam a “4.9 km” box is only about 3 km wide. Other grids, such as S2 and H3, keep their shape better." },
      metrics: { p95: 45, rows: 600, missed: "?" },
      scene: nested,
    },
    {
      title: "The charger across the street",
      short: "The border",
      kind: "problem",
      body: [
        "You are parked near the edge of `u173z`. There is a free charger 80 metres away, on the other side of an invisible line, in `u179b`. The search finds one 1.8 km away and never mentions it.",
        "The two names don’t look alike either, although they are neighbours. A shared beginning means two places are close. **A different beginning doesn’t mean they are far apart.** On average, two in five of the chargers near you are missed.",
      ],
      metrics: { p95: 45, rows: 600, missed: 41 },
      scene: border,
    },
    {
      title: "Always look next door",
      short: "Nine squares",
      kind: "build",
      body: [
        "Search your own square and the eight around it. Ours are three kilometres wide or more and we search two, so nothing within reach can hide outside those nine. The names of the neighbours are worked out from yours, without asking the database.",
        "Nine squares are a rough net, and catch too much. So measure the real distance to each charger, drop what is more than two kilometres away, and sort the rest.",
      ],
      changed: ["+ Eight neighbouring squares in every search", "+ A distance check on what comes back"],
      metrics: { p95: 160, rows: 5400, missed: 0 },
      scene: nine,
    },
    {
      title: "Town and country",
      short: "Quadtree",
      kind: "idea",
      body: [
        "In the city a square holds 600 chargers; in the hills, perhaps two. No single size suits both. A [[quadtree]] lets the data decide: start with one big square, and wherever there are more than 100 chargers, split it into four. Repeat.",
        "The centre ends up in tiny squares and the hills in one large one. Every search touches a few hundred rows, wherever you are parked.",
      ],
      metrics: { p95: 40, rows: 400, missed: 0 },
      scene: tree,
    },
    {
      title: "Grid or tree?",
      short: "Which one",
      kind: "tradeoff",
      body: [
        "The grid is a column in a table you already have, and moving an item means changing one value. The tree adapts to crowds and answers “the nearest 20” well, but it is a structure in memory that your own code builds and keeps in step.",
        "We take the grid and borrow the good idea: store long names, search with a **short name in the hills and a longer one in town**, and widen the search if fewer than 20 turn up.",
      ],
      aside: { kind: "tip", text: "Look at what your database offers first. PostGIS, Redis, Elasticsearch and others have map indexes built in, and one of them is likely good enough." },
      metrics: { p95: 40, rows: 400, missed: 0 },
      scene: choose,
    },
    {
      title: "Many readers, hardly any changes",
      short: "Copies",
      kind: "build",
      body: [
        "For each charger the search needs an ID, a position and the name of its square: about 100 bytes. Two million of those is **200 MB**, which fits in the memory of a small server. So put the whole index on several, and let any of them answer.",
        "New chargers reach the copies within a minute, and nobody drives past in that time. Names, prices and photos are looked up afterwards, for the twenty on screen.",
      ],
      changed: ["+ Several complete copies of the index, in memory", "~ Search p95: 40 → 22 ms"],
      metrics: { p95: 22, rows: 400, missed: 0 },
      scene: serving,
    },
    {
      title: "Now things start moving",
      short: "Moving things",
      kind: "problem",
      body: [
        "Rescue vans go into the same table, since they are positions too. But 40,000 vans report every five seconds. That is **8,000 updates a second**, each one written to disk, indexed again and copied to every replica.",
        "The database can hardly keep up, and the copies are 40 seconds behind. At 50 km/h a van has gone half a kilometre by then. All that work preserves something nobody will ask for in a minute.",
      ],
      metrics: { p95: 380, rows: 400, missed: 12 },
      scene: moving,
    },
    {
      title: "Keep the present in memory",
      short: "Live positions",
      kind: "build",
      body: [
        "Where a van is now belongs in memory: a list of vans per square, overwritten with each report. An entry disappears after 30 seconds of silence, so a van that is switched off removes itself. If the memory is lost, it fills again **within five seconds**.",
        "Where a van has been goes to a log, written in large batches for whoever needs routes and invoices. Searching for vans uses the same squares with shorter names, since vans are rarer.",
      ],
      changed: ["+ Live positions in memory, gone after 30 s", "+ A log for the history", "- Vans in the chargers table"],
      metrics: { p95: 25, rows: 400, missed: 0 },
      scene: positions,
    },
    {
      title: "Nearest is not always quickest",
      short: "Across the river",
      kind: "detail",
      body: [
        "Van 12 is only 1.2 km away, on the other bank, and the bridge is in the next town. Van 31 is twice as far and arrives in six minutes. A straight line knows nothing about rivers, motorways or one-way streets.",
        "Asking for road times is slow and costs money, so don’t do it for everybody. Let the squares pick the **twenty best candidates**, and send only those to a routing service.",
      ],
      changed: ["+ Road times for the 20 closest"],
      metrics: { p95: 70, rows: 400, missed: 0 },
      scene: river,
    },
    {
      title: "Finding what’s nearby, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Give each square of the map a name, look up your own and the eight around it, then measure. Use smaller squares where it is crowded. Copy the index of things that stay put, and hold the things that move in memory for as long as they are true.",
        "It is a funnel: cheap and rough first, exact and expensive last, on fewer and fewer candidates.",
      ],
      aside: { kind: "key", text: "Most searches on a map work in two steps: a cheap filter that never misses, then an exact check on what is left." },
      metrics: { p95: 70, rows: 400, missed: 0 },
      scene: finished,
    },
  ],
};
