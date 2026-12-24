import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const train = scene({
  nodes: {
    catalogueTeam: { kind: "users", at: [0, -1.2], count: 4, label: "Catalogue team" },
    ordersTeam: { kind: "users", at: [0, 0], count: 4, label: "Orders team" },
    shippingTeam: { kind: "users", at: [0, 1.2], count: 4, label: "Shipping team" },
    release: { kind: "queue", at: [1.4, 0], label: "Thursday release", fill: [7, 7], tag: { text: "30 changes at once", tone: "warn" } },
    app: { kind: "server", at: [2.6, 0], label: "The shop", sub: "one codebase" },
    db: { kind: "db", at: [3.6, 0] },
  },
  links: ["catalogueTeam > release", "ordersTeam > release", "shippingTeam > release", "release > app", "app <> db"],
  flows: ["write 1.5: catalogueTeam|ordersTeam|shippingTeam > release", "slow 0.3: release > app"],
});

const modules = scene({
  nodes: {
    zone: { kind: "zone", at: [1.4, 0], size: [1, 3.1], label: "One app", tone: "blue" },
    customers: { kind: "users", at: [0, 0], count: 7, label: "Customers" },
    shipping: { kind: "service", at: [1.4, -1], label: "Shipping" },
    orders: { kind: "service", at: [1.4, 0], label: "Orders" },
    catalogue: { kind: "service", at: [1.4, 1], label: "Catalogue" },
    db: { kind: "db", at: [2.7, 0] },
  },
  links: ["customers <> orders", "customers <> catalogue", "orders > shipping", "shipping <> db", "orders <> db", "catalogue <> db"],
  flows: ["req+res 1.6: customers > orders|catalogue", "req+res 1.6: orders|catalogue > db", "req 0.5: orders > shipping"],
});

const dragged = vary(modules, {
  nodes: {
    customers: { count: 12 },
    shipping: { state: "hot", load: 99, tag: { text: "9,000 labels as PDFs", tone: "bad" } },
    orders: { load: 97, tag: { text: "waiting for a CPU", tone: "bad" } },
    catalogue: { load: 95 },
  },
  flows: ["req+slow 2: customers > orders|catalogue", "slow 1.4: orders > shipping", "slow+res 0.8: orders|catalogue > db"],
});

const choose = vary(modules, {
  nodes: {
    shipping: { tag: { text: "leaves first", tone: "good" } },
  },
  note: {
    title: "Reasons to leave",
    rows: [
      { label: "Shipping", value: 90, text: "strong", tone: "good" },
      { label: "Catalogue", value: 40, text: "some", tone: "warn" },
      { label: "Orders", value: 15, text: "weak", tone: "bad" },
    ],
  },
});

const strangle = vary(modules, {
  nodes: {
    customers: { at: [0, 0.4] },
    shipping: { label: "Old module", state: "off", tag: "95% of labels" },
    labels: { kind: "service", at: [2.7, -1.6], label: "Shipping service", tone: "green", tag: { text: "5% of labels", tone: "good" } },
    db: { at: [2.7, 0.3] },
  },
  links: ["orders > labels", "labels <> db"],
  flows: ["req+res 1.4: customers > orders|catalogue", "req 1.2: orders > shipping", "req 0.25: orders > labels", "req+res 0.25: labels > db"],
});

const sharedDb = vary(strangle, {
  nodes: {
    zone: { at: [1.4, 0.5], size: [1, 2.1], label: "Shop app" },
    shipping: null,
    labels: { at: [2.7, -1], tag: "renamed a column" },
    orders: { state: "hot", tag: { text: "no column “address”", tone: "bad" } },
    db: { at: [2.7, 0.5], label: "Shared database" },
  },
  links: ["orders > labels"],
  flows: ["write 0.4: labels > db", "bad+bad 1.2: orders > db", "req+bad 1: customers > orders", "req+res 0.8: customers > catalogue > db"],
});

const ownData = vary(sharedDb, {
  nodes: {
    orders: { state: undefined, tag: undefined },
    labels: { tag: undefined },
    db: { label: "Shop database" },
    shipDb: { kind: "db", at: [3.7, -1], label: "Shipments", tone: "green" },
  },
  unlink: ["labels > db"],
  links: ["labels <> shipDb", "orders <> labels | API"],
  flows: ["req+res 1.4: customers > orders|catalogue > db", "req+res 0.7: orders > labels > shipDb"],
  note: { title: "shipments", rows: [["order", "50713"], ["address", "copied"], ["parcel", "2.4 kg"], ["label", "printed"]] },
});

const calls = vary(ownData, {
  nodes: {
    jobs: { kind: "queue", at: [1.4, -1], label: "Label jobs", fill: [3, 7] },
    labels: { tag: { text: "can be down for an hour", tone: "good" } },
  },
  unlink: ["orders > labels"],
  links: ["orders > jobs", "jobs > labels"],
  flows: ["req+res 1.4: customers > orders|catalogue > db", "event 0.6: orders > jobs > labels", "write 0.6: labels > shipDb"],
});

const tangle = scene({
  nodes: {
    customers: { kind: "users", at: [0, 0], count: 7, label: "Customers" },
    cart: { kind: "service", at: [1.2, 0], label: "Cart", tag: { text: "one click, 11 calls", tone: "bad" } },
    stock: { kind: "service", at: [1.2, 1.1], label: "Stock" },
    prices: { kind: "service", at: [1.2, -1.1], label: "Prices" },
    offers: { kind: "service", at: [2.3, -1.1], label: "Offers" },
    orders: { kind: "service", at: [2.3, 0], label: "Orders" },
    tax: { kind: "service", at: [2.3, 1.1], label: "Tax" },
    db: { kind: "db", at: [3.4, 0], label: "Still shared", tag: { text: "every table shared", tone: "bad" } },
  },
  links: ["customers <> cart", "cart <> prices", "cart <> stock", "cart <> orders", "prices <> offers", "offers <> orders", "orders <> tax", "stock <> tax", "offers <> db", "orders <> db", "tax <> db"],
  flows: ["slow+res 0.8: customers > cart", "req+res 0.8: cart > prices > offers > db", "req+res 0.8: cart > orders > tax > db", "req+res 0.8: cart > stock > tax"],
  note: { title: "Every service needs", rows: ["its own pipeline", "its own data", "dashboards and alerts", "somebody on call", "timeouts for each caller"] },
});

const finished = vary(calls, {
  nodes: {
    labels: { load: 78, tag: { text: "busy on its own", tone: "good" } },
    orders: { load: 34 },
    catalogue: { load: 41 },
  },
});

export const services: Lesson = {
  id: "services",
  title: "From monolith to services",
  summary: "When one codebase holds many teams back, how to take one piece out, and when to leave it alone.",
  minutes: 9,
  level: "intermediate",
  metrics: [
    { key: "releases", label: "Releases a week", warn: 4, bad: 2 },
    { key: "p95", label: "Checkout p95", unit: "ms", warn: 500, bad: 1000 },
    { key: "blast", label: "Down if labels die", unit: "%", warn: 25, bad: 75 },
  ],
  goals: [
    { text: "Draw boundaries in the code before drawing them on the network", step: 2 },
    { text: "Choose the first piece to take out, and move it safely", step: 5 },
    { text: "Split the data along with the code", step: 7 },
    { text: "Know what a network call costs, and when not to split", step: 9 },
  ],
  steps: [
    {
      title: "Forty people, one release",
      short: "One release",
      kind: "problem",
      body: [
        "An online plant shop began as one program with three developers. Now there are forty, in three teams, and it is still one program: a [[monolith]]. Everything they finish goes live together, on Thursday.",
        "Thirty changes travel in each release. When one of them is broken, all thirty are rolled back. The shipping team’s bug costs the catalogue team a week.",
      ],
      aside: { kind: "key", text: "The first thing to hurt is usually the people, long before the machines. One deploy is a queue, and every team is standing in it." },
      metrics: { releases: 1, p95: 180, blast: 100 },
      scene: train,
    },
    {
      title: "Draw the lines in the code first",
      short: "Modules",
      kind: "idea",
      body: [
        "Before moving anything, sort the code into modules: catalogue, orders, shipping. Each has a small public surface, and nobody reaches past it into another module’s functions or tables. This is a [[modular monolith]].",
        "It still runs as one program, so calls between modules are ordinary function calls. Teams stop editing the same files, and a second release each week becomes possible.",
      ],
      changed: ["~ One tangle of code → three modules with public surfaces", "~ Releases: 1 a week → 2"],
      aside: { kind: "tip", text: "A boundary in the wrong place takes an afternoon to move here. Once it is a network call between two teams, it takes a quarter." },
      metrics: { releases: 2, p95: 180, blast: 100 },
      scene: modules,
    },
    {
      title: "One module starves the others",
      short: "Shared fate",
      kind: "problem",
      body: [
        "In the week before Mother’s Day, shipping has to turn 9,000 orders into printable labels. Drawing PDFs eats every processor, and checkout is on the same machines, waiting for its turn.",
        "Modules share a process, so they share its fate. If the label code leaks memory, the whole shop restarts. If labels need ten more servers, you buy ten more copies of everything.",
      ],
      metrics: { releases: 2, p95: 1900, blast: 100 },
      scene: dragged,
    },
    {
      title: "Which part should leave first?",
      short: "What to pick",
      kind: "idea",
      body: [
        "A good first [[microservice]] has a load unlike the rest, changes on its own schedule, and has few ties to other modules. Shipping scores on all three: it is heavy, seasonal, and only orders ever calls it.",
        "Orders is the tempting choice because it matters most. It is also tied to everything, so taking it out first means cutting every string at once.",
      ],
      aside: { kind: "careful", text: "Split along what the business does (shipping, catalogue), not along layers. A “database service” and a “screen service” have to change together every time." },
      metrics: { releases: 2, p95: 180, blast: 100 },
      scene: choose,
    },
    {
      title: "Move the traffic a little at a time",
      short: "Strangler",
      kind: "build",
      body: [
        "Build the shipping service beside the old module and put a switch where orders asks for a label. Send it **5%** of the work and compare the results. Then a quarter, then all of it, and only then delete the old code.",
        "This is the [[strangler fig]] pattern, named after a plant that grows around a tree until the tree can go. At every point there is something that works, and a way back.",
      ],
      changed: ["+ A shipping service with its own servers and releases", "+ A switch that splits label requests between old and new"],
      metrics: { releases: 3, p95: 185, blast: 95 },
      scene: strangle,
    },
    {
      title: "Two programs, one set of tables",
      short: "Shared tables",
      kind: "problem",
      body: [
        "All labels now come from the new service, but it still reads and writes the shop’s tables. On Tuesday the shipping team renames `address` to `ship_to`. Their tests pass. Orders, which reads the same column, breaks within a minute.",
        "With a [[shared database]] the code is apart and the teams are not. Every table is a promise between them that nobody wrote down.",
      ],
      metrics: { releases: 3, p95: 190, blast: 60 },
      scene: sharedDb,
    },
    {
      title: "Give the service its own data",
      short: "Own data",
      kind: "build",
      body: [
        "Shipping gets a database of its own, and nobody else may connect to it. Anyone who wants to know about a shipment asks through the API, which the team promises to keep stable while the tables behind it change freely.",
        "You lose something: no more joining orders to shipments in one query. Shipping keeps a **copy** of the address, taken when the order was placed. For a parcel that is the right address to have anyway.",
      ],
      changed: ["+ A database only the shipping service can touch", "- Direct queries from one team’s code into another’s tables"],
      metrics: { releases: 12, p95: 240, blast: 40 },
      scene: ownData,
    },
    {
      title: "A function call became a network call",
      short: "Network calls",
      kind: "detail",
      body: [
        "The old call took a microsecond and always came back. The new one takes several milliseconds, and sometimes it is slow, or lost. If checkout waits for shipping, each has to be up: two services at 99.9% give 99.8% together.",
        "So ask whether checkout needs the answer now. It doesn’t: a label can be printed in ten minutes. Orders leaves a job in a queue and carries on.",
      ],
      changed: ["+ A queue of label jobs between orders and shipping", "~ Checkout no longer waits for shipping"],
      metrics: { releases: 12, p95: 175, blast: 0 },
      scene: calls,
    },
    {
      title: "When not to split",
      short: "When not to",
      kind: "tradeoff",
      body: [
        "Carry on splitting without a reason and you arrive here: six services that call each other for every click, share one database, and can only be released together. That is a [[distributed monolith]], with the costs of both designs.",
        "Each service needs a pipeline, dashboards and a person who answers at night. A team of five is better off with one well-kept program. Split when a team or a workload keeps getting in another’s way.",
      ],
      metrics: { releases: 1, p95: 1100, blast: 100 },
      scene: tangle,
    },
    {
      title: "Splitting up, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Sort the code into modules first. Take out one piece that has a reason to leave, moving its traffic gradually, and take its data with it. Where the caller can carry on without an answer, put a queue in between.",
        "Then stop and look. The plant shop has two deployables instead of one, and may never need a third.",
      ],
      aside: { kind: "key", text: "Services buy independence for teams. You pay for it in network calls, copies of data and more things to run." },
      metrics: { releases: 14, p95: 175, blast: 0 },
      scene: finished,
    },
  ],
};
