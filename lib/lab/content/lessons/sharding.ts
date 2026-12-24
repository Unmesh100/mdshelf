import { scene, vary } from "../../scene";
import type { Lesson, SceneNode } from "../../types";

const one = scene({
  nodes: {
    kitchens: { kind: "users", at: [0, 0], count: 12, label: "Kitchens, couriers", sub: "Friday, 8 p.m." },
    app: { kind: "server", at: [1, 0], label: "Order service", load: 52 },
    primary: { kind: "db", at: [2, 0], label: "Primary", load: 96, state: "hot", tag: { text: "12,000 writes/s", tone: "bad" } },
    r1: { kind: "db", at: [3.2, -0.9], label: "Replica 1", sub: "repeats every write" },
    r2: { kind: "db", at: [3.2, 0.9], label: "Replica 2", sub: "repeats every write" },
  },
  links: ["kitchens <> app", "app <> primary", "primary ~> r1", "primary ~> r2"],
  flows: ["write 2: kitchens > app", "slow+res 2: app > primary", "event 1: primary > r1", "event 1: primary > r2"],
});

const shard = (name: string, y: number, more: Partial<SceneNode> = {}): SceneNode => {
  const tone = { A: "plum", B: "blue", C: "ochre", D: "green" }[name] as SceneNode["tone"];
  return { kind: "db", at: [2.3, y], label: `Shard ${name}`, tone, load: 24, ...more };
};

const split = scene({
  nodes: {
    kitchens: { kind: "users", at: [0, 0], count: 12, label: "Kitchens, couriers" },
    app: { kind: "server", at: [1, 0], label: "Order service", sub: "knows who holds what" },
    a: shard("A", 1.5),
    b: shard("B", 0.5),
    c: shard("C", -0.5),
    d: shard("D", -1.5),
  },
  links: ["kitchens <> app", "app <> a,b,c,d"],
  flows: ["write 1.6: kitchens > app", "write+res 3: app > a|c|b|d"],
});

const choice = scene({
  nodes: {
    order: { kind: "client", at: [0, 0], icon: "cart", label: "One order", sub: "goes to which shard?" },
    created: { kind: "service", at: [1.3, -1.3], tone: "ink", icon: "clock", label: "created_at", tag: { text: "all of today on one shard", tone: "bad" } },
    orderId: { kind: "service", at: [1.3, 0], tone: "ink", icon: "key", label: "order_id", tag: { text: "kitchens must ask all four", tone: "warn" } },
    restaurant: { kind: "service", at: [1.3, 1.3], tone: "orange", icon: "pin", label: "restaurant_id", tag: { text: "spread out, always known", tone: "good" } },
  },
  links: ["order .. created", "order .. orderId", "order > restaurant"],
  flows: ["req 1: order > restaurant"],
  note: { title: "Queries that name it", rows: [{ label: "restaurant_id", value: 82, text: "82%", tone: "good" }, { label: "order_id", value: 31, text: "31%", tone: "warn" }, { label: "customer_id", value: 9, text: "9%", tone: "bad" }, { label: "created_at", value: 6, text: "6%", tone: "bad" }] },
});

const ranges = vary(split, {
  nodes: {
    app: { sub: undefined },
    a: { sub: "1 – 50,000", load: 4 },
    b: { sub: "50,001 – 100,000", load: 6 },
    c: { sub: "100,001 – 150,000", load: 7 },
    d: { sub: "150,001 and up", load: 79, tag: { text: "all the new cities", tone: "bad" } },
  },
  flows: ["write 1.6: kitchens > app", "write+res 2.8: app > d", "write+res 0.3: app > a|b|c"],
});

const hashed = vary(split, {
  nodes: {
    app: { sub: "hash(4711) = 201" },
    a: { sub: "buckets 0 – 63", load: 24 },
    b: { sub: "buckets 64 – 127", load: 25 },
    c: { sub: "buckets 128 – 191", load: 23 },
    d: { sub: "buckets 192 – 255", load: 24 },
  },
  note: { title: "Restaurant → bucket → shard", rows: [["4711", "bucket 201 → D"], ["4712", "bucket 17 → A"], ["4713", "bucket 98 → B"], ["90210", "bucket 133 → C"]] },
});

const brand = vary(split, {
  nodes: {
    app: { sub: undefined },
    brand: { kind: "users", at: [0, 1.2], count: 12, label: "Fry Day", sub: "900 kitchens, one id" },
    c: { load: 88, state: "hot", tag: { text: "restaurant 90210", tone: "bad" } },
  },
  links: ["brand > app @x"],
  flows: ["write 1: kitchens > app", "write 2: brand > app", "slow+res 2.6: app > c", "write+res 0.8: app > a|b|d"],
});

const salted = vary(brand, {
  nodes: {
    a: { load: 40, tag: { text: "parts 0 and 4", tone: "good" } },
    b: { load: 40, tag: { text: "parts 1 and 5", tone: "good" } },
    c: { load: 40, state: undefined, tag: { text: "parts 2 and 6", tone: "good" } },
    d: { load: 40, tag: { text: "parts 3 and 7", tone: "good" } },
  },
  flows: ["write 1: kitchens > app", "write 2: brand > app", "write+res 3: app > c|a|d|b"],
});

const scatter = scene({
  nodes: {
    diner: { kind: "phone", at: [0, 0], label: "Tomás", sub: "“my orders”" },
    app: { kind: "server", at: [1, 0], label: "Order service", tag: { text: "waits for all four", tone: "warn" } },
    a: shard("A", 1.5, { load: undefined, sub: "9 ms" }),
    b: shard("B", 0.5, { load: undefined, sub: "12 ms" }),
    c: shard("C", -0.5, { load: undefined, sub: "11 ms" }),
    d: shard("D", -1.5, { load: undefined, sub: "64 ms", tag: { text: "the slowest decides", tone: "bad" } }),
  },
  links: ["diner <> app", "app <> a,b,c,d"],
  flows: ["req+res 0.6: diner > app", "req+res 0.6: app > a", "req+res 0.6: app > b", "req+res 0.6: app > c", "slow+slow 0.6: app > d"],
});

const second = scene({
  nodes: {
    kitchens: { kind: "users", at: [0, 0], count: 9, label: "Kitchens, couriers" },
    app: { kind: "server", at: [1, 0], label: "Order service" },
    byKitchen: { kind: "db", at: [2.1, 0], label: "Orders by kitchen", sub: "4 shards, the truth" },
    feed: { kind: "log", at: [2.1, -1.2], fill: [4, 9], label: "Order changes" },
    byDiner: { kind: "db", at: [1, -1.2], tone: "violet", label: "Orders by customer", sub: "4 shards, a copy", tag: { text: "about a second behind", tone: "warn" } },
    diner: { kind: "phone", at: [0, -1.2], label: "Tomás", sub: "“my orders”" },
  },
  links: ["kitchens <> app", "app <> byKitchen", "byKitchen ~> feed", "feed ~> byDiner", "app <> byDiner", "diner <> app"],
  flows: ["write 1.2: kitchens > app > byKitchen", "event 0.9: byKitchen > feed > byDiner", "req+res 0.6: diner > app > byDiner"],
});

const more = (name: string, y: number, tone: SceneNode["tone"]): SceneNode => ({ kind: "db", at: [3.5, y], label: `Shard ${name}`, tone, load: 24 });

const reshard = vary(split, {
  nodes: {
    kitchens: { sub: "twice as many" },
    app: { sub: undefined },
    e: more("E", 1.5, "plum"),
    f: more("F", 0.5, "blue"),
    g: more("G", -0.5, "ochre"),
    h: { ...more("H", -1.5, "green"), tag: { text: "buckets 224 – 255", tone: "good" } },
  },
  links: ["a ~> e", "b ~> f", "c ~> g", "d ~> h"],
  flows: ["write 1.6: kitchens > app", "write+res 2: app > a|c|b|d", "event 0.6: a > e", "event 0.6: b > f", "event 0.6: c > g", "event 0.6: d > h"],
  note: { title: "256 buckets, always", rows: [["on 4 machines", "64 each"], ["on 8 machines", "32 each"], ["on 16 machines", "16 each"]] },
});

const first = scene({
  nodes: {
    kitchens: { kind: "users", at: [0, 0], count: 12, label: "Kitchens, couriers" },
    app: { kind: "server", at: [1, 0], label: "Order service" },
    cache: { kind: "cache", at: [1, -1.1], sub: "menus, prices" },
    primary: { kind: "db", at: [2.1, 0], label: "Primary", sub: "twice the machine", load: 71 },
    archive: { kind: "store", at: [2.1, 1.1], label: "Archive", sub: "orders over 90 days" },
    couriers: { kind: "db", at: [2.1, -1.1], tone: "blue", icon: "pin", label: "Courier positions", sub: "moved out" },
  },
  links: ["kitchens <> app", "app <> cache", "app <> primary", "app > couriers", "primary ~> archive"],
  flows: ["write 1.6: kitchens > app", "write+res 1.6: app > primary", "req+res 1: app > cache", "write 1: app > couriers", "event 0.3: primary > archive"],
  note: { title: "What sharding takes away", rows: ["joins across restaurants", "one check for “email taken”", "a transaction on two shards", "one backup, one upgrade"] },
});

const recap = vary(split, {
  nodes: {
    app: { sub: "hashes the restaurant" },
    a: { label: "Shards A, E" },
    b: { label: "Shards B, F" },
    c: { label: "Shards C, G" },
    d: { label: "Shards D, H" },
    byDiner: { kind: "db", at: [1, -1.6], tone: "violet", label: "Orders by customer", sub: "a copy" },
  },
  links: ["app <> byDiner"],
  flows: ["write 1.4: kitchens > app", "write+res 2.6: app > a|c|b|d", "req+res 0.5: app > byDiner"],
});

export const sharding: Lesson = {
  id: "sharding",
  title: "Sharding",
  summary: "When one machine can’t take the writes, split the rows over several, and choose the split with care.",
  minutes: 12,
  level: "intermediate",
  reads: ["systems-at-scale/06-splitting-and-copying"],
  metrics: [
    { key: "busy", label: "Busiest machine", unit: "%", warn: 65, bad: 85 },
    { key: "cap", label: "Writes it can take", unit: "/s", warn: 25000, bad: 16000 },
    { key: "mine", label: "“My orders” p95", unit: "ms", warn: 50, bad: 200 },
  ],
  goals: [
    { text: "Tell a write problem from a read problem", step: 1 },
    { text: "Choose a shard key from the queries you run", step: 5 },
    { text: "Deal with one key that is hotter than the rest", step: 7 },
    { text: "Answer questions that span every shard", step: 9 },
    { text: "Add machines without reshuffling everything", step: 10 },
  ],
  steps: [
    {
      title: "Friday night, twelve thousand writes a second",
      short: "Too many writes",
      kind: "problem",
      body: [
        "A food delivery service takes 600 orders a second on Friday evening. Each is updated about twenty times on its way: accepted, cooking, picked up, two streets away. That makes 12,000 writes a second, and the database tops out at 12,500.",
        "It has two replicas already. They help with reading, but **each one repeats every write**, so more of them won’t help here. And there is no larger machine to buy.",
      ],
      metrics: { busy: 96, cap: 12500, mine: 380 },
      scene: one,
    },
    {
      title: "Four databases, a quarter each",
      short: "Shards",
      kind: "build",
      body: [
        "Split the rows. Four databases have the same tables, and each order lives in exactly one of them. That is [[sharding]], and each part is a [[shard]]. A write now touches one machine in four, and the others don’t hear of it.",
        "The order service has to know where each order lives. Every shard is still an ordinary database, with replicas of its own for when a disk dies.",
      ],
      changed: ["+ Four shards, each with its own rows", "~ Busiest machine: 96% → 24%"],
      aside: { kind: "key", text: "Replication puts the same rows on several machines. Sharding puts different rows on each. Large systems do both." },
      metrics: { busy: 24, cap: 50000, mine: 64 },
      scene: split,
    },
    {
      title: "One column decides everything",
      short: "The shard key",
      kind: "idea",
      body: [
        "Which shard does an order go to? One of its columns has to say so: the [[shard key]]. Look for a column with **many values**, spread evenly, that is named in nearly every query. A query that names it goes to one shard. Any other has to go to all of them.",
        "Kitchens refresh “my open orders” all evening, so `restaurant_id` wins. Changing the key later means moving almost every row, so take your time here.",
      ],
      metrics: { busy: 24, cap: 50000, mine: 64 },
      scene: choice,
    },
    {
      title: "Splitting by range",
      short: "Ranges",
      kind: "problem",
      body: [
        "The first try is the obvious one: restaurants 1 to 50,000 on shard A, the next 50,000 on B, and so on. This is [[range sharding]].",
        "But numbers are handed out in order. The old ones include years of closed restaurants, and the newest belong to the big cities that opened this year. Shard D runs at **79%** while the others are nearly idle, so four machines can take little more than one could.",
      ],
      aside: { kind: "tip", text: "Ranges have their place. They keep neighbours together, which is what you want when queries read long stretches in order." },
      metrics: { busy: 79, cap: 15200, mine: 64 },
      scene: ranges,
    },
    {
      title: "Splitting by hash",
      short: "Hashing",
      kind: "build",
      body: [
        "Run the id through a hash function first. Neighbours like 4711 and 4712 come out nowhere near each other, and old and new restaurants are mixed evenly. This is [[hash sharding]].",
        "The hash picks one of 256 **buckets**, and a small table says which shard holds which bucket. That extra step looks fussy now, and will save a lot of work later. The cost: “restaurants 100 to 200” is no longer one stretch on one machine.",
      ],
      changed: ["~ Restaurants placed by hash, not by number", "~ Busiest machine: 79% → 25%"],
      metrics: { busy: 25, cap: 48000, mine: 64 },
      scene: hashed,
    },
    {
      title: "One restaurant is not like the others",
      short: "Hot key",
      kind: "problem",
      body: [
        "Fry Day is a delivery-only brand: 900 kitchens under a single restaurant id. On Friday it gives away free chips, and that one id brings 8,000 extra writes a second.",
        "A hash spreads **different** keys. The same key always lands in the same place, so all of it goes to shard C, a [[hot shard]] at 88%. More machines wouldn’t change that: one id still means one bucket, and one bucket lives on one machine.",
      ],
      metrics: { busy: 88, cap: 22700, mine: 240 },
      scene: brand,
    },
    {
      title: "Give the hot key several names",
      short: "Split the key",
      kind: "build",
      body: [
        "For this one restaurant, add a number from 0 to 7, taken from the order’s own id, before hashing. `90210-0` to `90210-7` land in eight buckets, here two on each shard, and the load evens out at 40%. This is [[key salting]].",
        "Reading all of Fry Day’s orders now takes eight lookups. That is why you do it **only for the few keys that need it**, from a short list the service keeps.",
      ],
      changed: ["~ Restaurant 90210 stored in eight parts", "~ Busiest machine: 88% → 40%"],
      aside: { kind: "tip", text: "Another way is to give a very large customer a shard of its own. It is easier to reason about, until that customer outgrows it." },
      metrics: { busy: 40, cap: 50000, mine: 64 },
      scene: salted,
    },
    {
      title: "A question with no shard key in it",
      short: "Ask them all",
      kind: "problem",
      body: [
        "Tomás opens “my orders” on his phone. He has eaten at thirty restaurants, and nothing in his question says which shards they are on. So the service asks **every shard** and merges the answers, a [[scatter-gather]] query.",
        "It takes as long as the slowest of the four. Each extra shard makes a slow one more likely, and every diner’s tap costs work on every machine.",
      ],
      metrics: { busy: 40, cap: 50000, mine: 64 },
      scene: scatter,
    },
    {
      title: "Keep a second copy, sorted his way",
      short: "Second copy",
      kind: "build",
      body: [
        "Store the orders twice: once sharded by restaurant, which is the truth, and once by customer. Each change to the first is passed on to the second. Now “my orders” names its shard key too, and one machine answers in 9 ms.",
        "The copy takes extra space and runs about a second behind. That is fine for a list of past meals. It would not be fine for the kitchen’s screen, which reads **the original**.",
      ],
      changed: ["+ A copy of the orders, sharded by customer", "~ “My orders”: 64 ms → 9 ms"],
      metrics: { busy: 41, cap: 49000, mine: 9 },
      scene: second,
    },
    {
      title: "From four machines to eight",
      short: "Resharding",
      kind: "detail",
      body: [
        "A year later the traffic has doubled. If the rule were “hash, then divide by the number of machines”, going from four to five would send most rows somewhere else. With buckets the hash never changes. **Only the table does.**",
        "Half of each shard’s buckets move to a new machine. Copy a bucket, let the copy catch up, switch its line in the table, delete the old one. This is [[resharding]], done one bucket at a time while orders keep coming.",
      ],
      changed: ["+ Four more shards", "~ 32 buckets on each machine, not 64"],
      aside: { kind: "tip", text: "Have far more buckets than machines from the first day. The number of buckets is the one thing you can’t easily change." },
      metrics: { busy: 24, cap: 100000, mine: 9 },
      scene: reshard,
    },
    {
      title: "Try the cheaper things first",
      short: "Before you shard",
      kind: "tradeoff",
      body: [
        "Sharding is hard to undo, and it takes away things you may not notice you rely on. So use up the easier steps first: index and cache, archive old rows, move one busy table to its own database, buy the bigger machine.",
        "Here those might have carried the service to about 17,000 writes a second, **another year** on one primary. Some databases split rows for you. The shard key is still your choice, and so are its mistakes.",
      ],
      metrics: { busy: 71, cap: 17000, mine: 25 },
      scene: first,
    },
    {
      title: "Sharding, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Shard when writes, or sheer size, outgrow one machine. Pick a key that spreads evenly and appears in the queries you run most. Hash it into many buckets, and let a table place the buckets.",
        "Then deal with the exceptions: split the rare hot key, and keep a second copy for the question that doesn’t fit the first split.",
      ],
      aside: { kind: "key", text: "Four machines give you four times the room only if the load is even. Watch the busiest shard, never the average." },
      metrics: { busy: 24, cap: 100000, mine: 9 },
      scene: recap,
    },
  ],
};
