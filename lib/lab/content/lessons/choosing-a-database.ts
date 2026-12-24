import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const argument = scene({
  nodes: {
    shoppers: { kind: "users", at: [0, 0], count: 6, label: "Shoppers" },
    app: { kind: "server", at: [1, 0], label: "Plant shop" },
    a: { kind: "db", at: [2, -1], state: "ghost", label: "Relational?", sub: "“everyone knows it”" },
    b: { kind: "db", at: [2, 0], state: "ghost", label: "Document?", sub: "“no schema”" },
    c: { kind: "db", at: [2, 1], state: "ghost", label: "Key-value?", sub: "“it scales”" },
  },
  links: ["shoppers <> app", "app .. a,b,c"],
  flows: ["req+res 1: shoppers > app"],
});

const questions = scene({
  nodes: {
    order: { kind: "client", at: [0, -1], icon: "cart", label: "Place an order", sub: "must be right" },
    find: { kind: "client", at: [0, 0], icon: "lens", label: "Find a fern", sub: "must be quick" },
    heat: { kind: "client", at: [0, 1], icon: "pulse", label: "Is bed 14 too hot?", sub: "never stops" },
    app: { kind: "server", at: [1, 0], label: "Plant shop" },
    main: { kind: "db", at: [2, 0], state: "ghost", label: "Some database" },
  },
  links: ["order > app @x", "find > app", "heat > app @x", "app .. main"],
  flows: ["write 0.4: order > app", "req 0.8: find > app", "event 2: heat > app"],
  note: {
    title: "What the shop will ask",
    rows: [["read a basket", "500/s"], ["open a plant page", "400/s"], ["search by words", "40/s"], ["place an order", "3/s"], ["sensor readings", "6,000/s"]],
  },
});

const table = (label: string, at: [number, number]) => ({ kind: "service" as const, tone: "plum" as const, icon: "grid" as const, label, at });

const tables = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "Plant shop" },
    box: { kind: "zone", at: [2, -0.5], size: [2.1, 2.1], label: "Relational database" },
    orders: { ...table("orders", [1.5, 0]), tag: { text: "all or nothing", tone: "good" } },
    customers: table("customers", [1.5, -1]),
    lines: table("order_lines", [2.5, 0]),
    plants: { ...table("plants", [2.5, -1]), tag: { text: "stock ≥ 0", tone: "good" } },
  },
  links: ["app <> orders", "orders > customers", "lines > orders", "lines > plants"],
  flows: ["write 0.6: app > orders", "req+res 0.8: app > orders > customers", "req 0.6: lines > plants"],
});

const base = scene({
  nodes: {
    shoppers: { kind: "users", at: [0, 0], count: 6, label: "Shoppers" },
    app: { kind: "server", at: [1, 0], label: "Plant shop" },
    main: { kind: "db", at: [2, 0], label: "Main database", sub: "relational", load: 80 },
  },
  links: ["shoppers <> app", "app <> main"],
  flows: ["req+res 1: shoppers > app"],
});

const keyValue = vary(base, {
  nodes: { baskets: { kind: "db", at: [1, -1], tone: "green", icon: "key", label: "Baskets", sub: "key-value", tag: { text: "one key, one answer", tone: "good" } } },
  links: ["app <> baskets | 1 ms"],
  flows: ["req+res 1.2: shoppers > app", "req+res 2.2: app > baskets", "write 0.3: app > main"],
  note: { title: "Everything it knows", rows: ["basket:71f → 2 ferns, 1 pot", "basket:90c → 1 cactus", "basket:a08 → empty"] },
});

const paper = (label: string, sub: string, at: [number, number]) => ({ kind: "client" as const, icon: "page" as const, label, sub, at });

const documents = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "Plant shop" },
    box: { kind: "zone", at: [1.6, 0], size: [1.2, 3.2], label: "Documents" },
    cactus: { ...paper("Cactus", "light, spines, height", [1.6, -1]) },
    hose: { ...paper("Garden hose", "length, bore, fittings", [1.6, 0]), tag: { text: "read whole", tone: "good" } },
    soil: { ...paper("Potting soil", "litres, pH", [1.6, 1]) },
  },
  links: ["app > cactus", "app <> hose", "app > soil"],
  flows: ["req+res 1: app > hose", "req+res 0.4: app > cactus", "req+res 0.4: app > soil"],
});

const readings = scene({
  nodes: {
    sensors: { kind: "client", at: [0, 0], icon: "pulse", label: "Soil sensors", sub: "12,000, every 2 s" },
    box: { kind: "zone", at: [1.6, 0], size: [1.4, 3.3], label: "Wide-column store" },
    bed14mon: { kind: "log", at: [1.6, 1], tone: "plum", fill: [8, 8], label: "bed 14, Monday" },
    bed14tue: { kind: "log", at: [1.6, 0], tone: "plum", fill: [5, 8], label: "bed 14, Tuesday", tag: { text: "read top to bottom", tone: "good" } },
    bed15tue: { kind: "log", at: [1.6, -1], tone: "plum", fill: [5, 8], label: "bed 15, Tuesday" },
    grower: { kind: "client", at: [3, 0], label: "Grower", sub: "“bed 14, today”" },
  },
  links: ["sensors > bed14tue", "sensors > bed15tue", "grower <> bed14tue"],
  flows: ["event 3: sensors > bed14tue|bed15tue", "req+res 0.5: grower > bed14tue"],
});

const search = vary(base, {
  nodes: {
    main: { load: 22 },
    find: { kind: "search", at: [1, -1], label: "Search engine", tag: { text: "“shady hydranga”", tone: "plain" } },
  },
  links: ["app <> find | 14 ms", "main ~> find | copies @y"],
  flows: ["req+res 1: shoppers > app", "req+res 1.4: app > find", "event 0.5: main > find"],
  note: { title: "Word → products", rows: [["fern", "12, 88, 431"], ["hydrangea", "31, 77, 209"], ["shade", "31, 88, 209"], ["both", "31, 209"]] },
});

const plant = (label: string, at: [number, number]) => ({ kind: "service" as const, tone: "green" as const, icon: "spark" as const, label, at });

const graph = scene({
  nodes: {
    tomato: { ...plant("Tomato", [0, 0]), tag: { text: "start here", tone: "plain" } },
    basil: plant("Basil", [1, 0]),
    carrot: plant("Carrot", [0, 1]),
    marigold: { ...plant("Marigold", [1, -1]) },
    onion: plant("Onion", [1, 1]),
    pepper: { ...plant("Pepper", [2, 0]), tag: { text: "two steps away", tone: "good" } },
    beet: { ...plant("Beetroot", [2, 1]), tag: { text: "three steps", tone: "good" } },
  },
  links: ["tomato <> basil", "tomato <> carrot", "basil <> marigold", "basil <> pepper", "carrot <> onion", "onion <> beet"],
  flows: ["req 0.7: tomato > basil > pepper", "req 0.7: tomato > carrot > onion > beet", "req 0.4: tomato > basil > marigold"],
});

const six = scene({
  nodes: {
    app: { kind: "server", at: [1, 1], label: "Plant shop" },
    find: { kind: "search", at: [0, 0], label: "Search", tag: { text: "fern €12", tone: "bad" } },
    products: { kind: "db", at: [0, 1], tone: "ochre", icon: "page", label: "Documents", tag: { text: "fern €12", tone: "bad" } },
    main: { kind: "db", at: [2, 0], label: "Relational", tag: { text: "fern €15", tone: "good" } },
    baskets: { kind: "db", at: [2, 1], tone: "green", icon: "key", label: "Key-value" },
    readings: { kind: "db", at: [1, 2], tone: "blue", icon: "grid", label: "Wide-column" },
    companions: { kind: "db", at: [1, 0], tone: "violet", icon: "link", label: "Graph" },
  },
  links: ["app <> products", "app <> main", "app <> baskets", "app <> readings", "app <> companions", "app <> find"],
  flows: ["write 0.6: app > main", "bad 0.6: app > products", "req+res 0.6: app > baskets", "event 1: app > readings", "req+res 0.4: app > companions"],
  note: { title: "Times six", rows: ["backups, and restoring them", "upgrades", "passwords and access", "dashboards and alarms", "someone who understands it"] },
});

const two = scene({
  nodes: {
    shoppers: { kind: "users", at: [0, 0], count: 6, label: "Shoppers" },
    app: { kind: "server", at: [1, 0], label: "Plant shop" },
    main: { kind: "db", at: [2, 0], label: "Main database", sub: "relational", load: 37, tag: { text: "+ baskets, JSON, text index", tone: "good" } },
    sensors: { kind: "client", at: [0, 1], icon: "pulse", label: "Soil sensors", sub: "6,000 readings/s" },
    readings: { kind: "db", at: [1, 1], tone: "blue", icon: "grid", label: "Readings", sub: "wide-column", load: 41 },
  },
  links: ["shoppers <> app", "app <> main", "sensors > readings"],
  flows: ["req+res 1.4: shoppers > app", "req+res 1.4: app > main", "event 2.4: sensors > readings"],
});

const recap = vary(two, {
  note: {
    title: "The question → the store",
    rows: [["joins, money", "relational"], ["by one key", "key-value"], ["nested, varied", "document"], ["endless writes", "wide-column"], ["by words", "search"], ["many hops", "graph"]],
  },
});

export const choosingADatabase: Lesson = {
  id: "choosing-a-database",
  title: "Choosing a database",
  summary: "Start from the questions you will ask, not from the product names, and add a second store late.",
  minutes: 10,
  level: "beginner",
  reads: ["systems-at-scale/03-choosing-where-data-lives"],
  metrics: [
    { key: "slow", label: "Slowest question", unit: "ms", warn: 300, bad: 1000 },
    { key: "load", label: "Main database load", unit: "%", warn: 65, bad: 85 },
    { key: "upkeep", label: "Upkeep per week", unit: "h", warn: 9, bad: 15 },
  ],
  goals: [
    { text: "List what you will ask before picking a product", step: 2 },
    { text: "Know what each of the six families is good at", step: 8 },
    { text: "Count the real cost of a second store", step: 9 },
    { text: "Decide when one database is enough", step: 10 },
  ],
  steps: [
    {
      title: "Three engineers, three favourites",
      short: "The argument",
      kind: "problem",
      body: [
        "An online plant nursery opens next spring with 40,000 products and expects 60,000 orders a day in the season. Its three engineers have argued for a week about which database to use.",
        "Every name on the whiteboard is a good product. But nobody has said what the shop will **ask** its database, so there is nothing to settle the argument with.",
      ],
      metrics: { slow: "–", load: "–", upkeep: "–" },
      scene: argument,
    },
    {
      title: "Write the questions down first",
      short: "The questions",
      kind: "idea",
      body: [
        "Put the product names away. List what the software will ask, how often, and what happens if the answer is late or wrong. These are your [[access patterns]], and they are the real specification.",
        "The nursery’s list is mixed. Orders are rare but must be exactly right. Baskets are read on every page view. The greenhouse sensors never stop talking.",
      ],
      aside: { kind: "key", text: "Every kind of database makes some questions cheap by making others expensive. You can only choose once you know which ones you ask." },
      metrics: { slow: "–", load: "–", upkeep: "–" },
      scene: questions,
    },
    {
      title: "Orders want tables",
      short: "Relational",
      kind: "build",
      body: [
        "An order points at a customer and at the plants in it. A [[relational database]] keeps each kind of thing once, in its own table, and joins them when asked. Questions nobody planned for, like “which suppliers sold out last May?”, are one more query.",
        "It also refuses bad data. Stock can’t go below zero, and inside a [[transaction]] an order is saved whole or not at all.",
      ],
      changed: ["+ One relational database, holding everything for now"],
      aside: { kind: "tip", text: "If you are unsure, start here. Plenty of products run on one relational database for their whole life." },
      metrics: { slow: 2400, load: 88, upkeep: 3 },
      scene: tables,
    },
    {
      title: "A basket is one key",
      short: "Key-value",
      kind: "build",
      body: [
        "Every page view reads the shopper’s basket, 500 times a second at the peak, always by its id. Nobody ever asks which baskets contain a fern.",
        "A [[key-value store]] does only that: give it a key, get the value back, in about a millisecond. No question spans two keys, so it spreads over many machines easily. The price is that **every other question** is closed to you.",
      ],
      changed: ["+ Baskets in a key-value store", "~ Main database load: 88% → 80%"],
      metrics: { slow: 2400, load: 80, upkeep: 6 },
      scene: keyValue,
    },
    {
      title: "No two products alike",
      short: "Document",
      kind: "build",
      body: [
        "A cactus has spines and light needs. A hose has a length and a bore. Give every such detail a column and you get two hundred of them, mostly empty.",
        "A [[document database]] stores each product as one nested document with its own fields. The product page reads one document and joins nothing. The structure hasn’t gone away, though. It has moved **into your code**, which must cope with every shape ever saved.",
      ],
      changed: ["+ Product details as documents", "~ Main database load: 80% → 76%"],
      aside: { kind: "tip", text: "Most relational databases can store documents too, in a JSON column. If the rest of your data fits tables, that is often enough." },
      metrics: { slow: 2400, load: 76, upkeep: 9 },
      scene: documents,
    },
    {
      title: "Readings that never stop",
      short: "Wide-column",
      kind: "build",
      body: [
        "The greenhouses hold 12,000 sensors, each reporting every two seconds. That is **6,000 writes a second**, half a billion rows a day, and nobody ever edits one.",
        "A [[wide-column store]] groups rows by a key you choose, here one bed and one day, and keeps each group together, sorted by time. More machines means more groups and more writes. The grower’s question reads one group from top to bottom.",
      ],
      changed: ["+ Sensor readings in a wide-column store", "~ Main database load: 76% → 28%"],
      aside: { kind: "careful", text: "The table is built around one question. A new question often means a second table with the same data in another order." },
      metrics: { slow: 2400, load: 28, upkeep: 13 },
      scene: readings,
    },
    {
      title: "Words, spelled wrong",
      short: "Search",
      kind: "build",
      body: [
        "A shopper types “shady hydranga”. The main database compares that text with 40,000 descriptions and two million reviews, takes 2.4 seconds, and finds nothing.",
        "A [[search engine]] keeps an [[inverted index]]: for each word, the products that contain it. It forgives spelling and ranks what it finds. It works on **copies** sent over from the main database, so it can be a second behind, and it can be rebuilt if lost.",
      ],
      changed: ["+ A search engine fed from the main database", "~ Word search: 2,400 ms → 14 ms"],
      metrics: { slow: 900, load: 22, upkeep: 16 },
      scene: search,
    },
    {
      title: "Who grows well beside whom",
      short: "Graph",
      kind: "build",
      body: [
        "Basil helps tomatoes, and peppers like basil. “What else could go in this bed?” means following such pairs three or four steps out. In tables every step is another join over a bigger pile of rows, and the page takes 900 ms.",
        "A [[graph database]] stores the connections themselves and walks from neighbour to neighbour. It earns its place when you **don’t know how many steps** you’ll need. For one or two, a join is fine.",
      ],
      changed: ["+ Companion plants in a graph database", "~ Companion lookup: 900 ms → 8 ms"],
      metrics: { slow: 14, load: 20, upkeep: 19 },
      scene: graph,
    },
    {
      title: "Six stores, three engineers",
      short: "The bill",
      kind: "problem",
      body: [
        "Each choice made sense by itself. Together they are six systems to back up, upgrade, secure and understand at three in the morning. Upkeep has grown from 3 hours a week to 19.",
        "They also disagree. The fern’s price went up in the relational database, the search engine hasn’t heard yet, and the product document never will, because that write failed. **No transaction covers two stores.**",
      ],
      metrics: { slow: 14, load: 20, upkeep: 19 },
      scene: six,
    },
    {
      title: "Keep two",
      short: "Fewer stores",
      kind: "tradeoff",
      body: [
        "The team takes four out. Baskets become a table, odd product details a JSON column, companions a table of pairs. Search uses the text index built into the database: 45 ms, and less forgiving of typos.",
        "The sensors keep their own store. They write 2,000 times as often as shoppers order, and a problem with thermometers should never stop a sale.",
      ],
      changed: ["- Key-value, document, search and graph stores", "~ Upkeep: 19 h → 6 h a week"],
      aside: { kind: "key", text: "Add a store when a question you can name is too slow or too big where it lives today, and indexing it didn’t help. Write that reason down." },
      metrics: { slow: 45, load: 37, upkeep: 6 },
      scene: two,
    },
    {
      title: "Choosing a database, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Write down the questions, how often each is asked, and how wrong the answer may be. Match the busiest and the strictest ones to a family of databases, and only then look at products.",
        "Start with one relational database unless the list says otherwise. When you do add a second, decide which store holds the truth. The other one keeps a copy.",
      ],
      metrics: { slow: 45, load: 37, upkeep: 6 },
      scene: recap,
    },
  ],
};
