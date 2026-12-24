import { scene, vary } from "../../scene";
import type { Blueprint } from "../../types";

const s1 = scene({
  nodes: {
    eaters: { kind: "users", at: [0, 0], count: 3, label: "Customers" },
    app: { kind: "server", at: [2, 0], load: 4 },
    db: { kind: "db", at: [2, -1], label: "Database" },
    pay: { kind: "external", at: [3, -2], label: "Cards and maps" },
  },
  links: ["eaters <> app", "app <> db", "app > pay @z"],
  flows: ["req+res 0.8: eaters > app > db", "req+res 0.3: app > pay"],
});

const s2 = vary(s1, {
  nodes: {
    eaters: { count: 5 },
    couriers: { kind: "phone", at: [0, 1], label: "Couriers", sub: "21 positions/s" },
    app: { load: 14 },
    db: { tag: "index on location" },
  },
  links: ["couriers > app @x"],
  flows: ["req+res 0.9: eaters > app > db", "write 0.9: couriers > app > db", "req+res 0.3: app > pay"],
});

const s3 = vary(s2, {
  nodes: {
    eaters: { count: 7 },
    couriers: { sub: "210 positions/s" },
    lb: { kind: "balancer", at: [1, 0] },
    app: { label: "App servers", load: 34, tag: "×2" },
    db: { tag: { text: "+ standby copy", tone: "good" } },
    jobs: { kind: "queue", at: [3, 0], label: "Paid orders", fill: [2, 5] },
    dispatch: { kind: "worker", at: [4, 0], label: "Dispatch" },
  },
  unlink: ["eaters > app"],
  links: ["eaters <> lb", "lb <> app", "app > jobs", "jobs > dispatch", "dispatch <> db @y"],
  flows: ["req+res 1: eaters > lb > app > db", "write 1.4: couriers > app > db", "event 0.5: app > jobs > dispatch", "write 0.4: dispatch > db", "req+res 0.2: app > pay"],
});

const s4 = vary(s3, {
  nodes: {
    eaters: { count: 9 },
    couriers: { sub: "2,100 positions/s" },
    app: { load: 40, tag: "×4 at lunch" },
    track: { kind: "service", at: [2, 1], icon: "pin", label: "Live tracking", sub: "17,000 open lines" },
    live: { kind: "cache", at: [3, 1], label: "Positions", sub: "in memory" },
  },
  unlink: ["couriers > app"],
  links: ["couriers <> track", "track <> live", "eaters <> track @s", "dispatch <> live @y"],
  flows: ["req+res 1: eaters > lb > app > db", "write 1.5: couriers > track > live", "event 0.7: track > eaters", "event 0.4: app > jobs > dispatch", "req+res 0.4: dispatch > live", "write 0.3: dispatch > db"],
});

const s5 = vary(s4, {
  nodes: {
    eaters: { count: 11 },
    couriers: { sub: "21,000 positions/s" },
    app: { load: 45, tag: "×20 at lunch" },
    db: { tag: "+ 3 read copies" },
    jobs: null,
    events: { kind: "log", at: [3, 0], label: "Order events", fill: [4, 6] },
    dispatch: { tag: "a round every 5 s" },
    track: { sub: "170,000 open lines" },
    search: { kind: "search", at: [3, -1], label: "Kitchen search" },
  },
  unlink: ["dispatch > db"],
  links: ["app > events", "events <> dispatch", "app <> search @z"],
  flows: ["req+res 0.8: eaters > lb > app > db", "req+res 0.6: app > search", "write 1.5: couriers > track > live", "event 0.7: track > eaters", "event 0.7: app > events > dispatch", "req+res 0.5: dispatch > live", "write 0.3: dispatch > events"],
});

const s6 = vary(s5, {
  nodes: {
    eaters: { count: 12 },
    couriers: { sub: "210,000 positions/s" },
    cell: { kind: "zone", at: [3, 0], size: [2.75, 2.75], label: "Cell 7", tone: "green" },
    cells: { kind: "service", at: [1, -1], icon: "grid", label: "Other cells", tag: "19 more like this" },
    lb: { sub: "by city" },
    app: { load: 42, tag: "×10" },
    db: { tag: "40 cities" },
    dispatch: { tag: undefined },
    track: { sub: "83,000 open lines" },
  },
  links: ["lb <> cells"],
  flows: ["req+res 0.8: eaters > lb > app > db", "req+res 0.7: eaters > lb > cells", "req+res 0.4: app > search", "write 1.2: couriers > track > live", "event 0.6: track > eaters", "event 0.6: app > events > dispatch", "req+res 0.4: dispatch > live", "write 0.3: dispatch > events"],
});

export const foodDelivery: Blueprint = {
  id: "food-delivery",
  title: "A food-delivery app",
  example: "Ladle, lunch from kitchens nearby",
  blurb: "Customers, kitchens and couriers meet over one order, usually at half past twelve. Follow it from one neighbourhood to eight hundred cities.",
  icon: "pin",
  tone: "green",
  traits: ["Everything is local", "Positions go stale", "Lunch is the peak", "Late means cold"],
  unit: "orders a day",
  gauges: [
    { key: "rps", label: "Peak requests", unit: "/s" },
    { key: "pos", label: "Courier positions", unit: "/s" },
    { key: "db", label: "Database load", unit: "%", warn: 65, bad: 85 },
    { key: "cost", label: "Monthly bill", unit: "$" },
  ],
  assumes:
    "a fifth of the day’s orders in the busiest hour, 50 requests for each order plus 50 map refreshes until connections stay open, and couriers reporting every 4 seconds for 25 minutes. Map, message and card fees are extra.",
  reads: ["learning-systems/08-promising-a-delivery-time", "systems-at-scale/10-tracking-parcels"],
  parts: {
    eaters: {
      name: "Customers",
      what: "People looking for something to eat. They browse for a few minutes, order once, then watch a map for twenty-five. Most of them do it at the same time of day.",
      see: "estimation/4",
    },
    couriers: {
      name: "Couriers",
      what: "The app on a courier’s phone reports where it is every four seconds during a delivery. A lost report doesn’t matter, because the next one replaces it.",
      see: "nearby/10",
    },
    lb: {
      name: "Load balancer",
      what: "The one address the apps know. It shares requests between healthy servers. With twenty cells it also looks up which of them your city lives in.",
      see: "load-balancing/2",
    },
    app: {
      name: "App servers",
      what: "Menus, baskets, prices, orders and the kitchen’s screen. They keep nothing of their own between requests, so any server can answer anyone.",
      see: "scaling/7",
    },
    db: {
      name: "Order database",
      what: "Kitchens, menus, orders and who was paid what. An order touches several tables that must agree, which is what a relational database is good at.",
      see: "choosing-a-database/3",
    },
    pay: {
      name: "Cards and maps",
      what: "Outside companies that charge cards and work out driving times. Call them with a time limit, and never while holding a lock on an order.",
      see: "payments/2",
    },
    jobs: {
      name: "Paid orders",
      what: "A queue between paying and everything that follows. Checkout writes a job and answers. The job stays until a worker reports that it is done.",
      see: "queues/2",
    },
    dispatch: {
      name: "Dispatch",
      what: "Decides which courier takes which order. At first it offers each order to the nearest free person; later it plans a whole district at once. Receipts and kitchen messages start out here too.",
      see: "transactions/5",
    },
    track: {
      name: "Live tracking",
      what: "Holds a connection to every courier on the road and every customer who is waiting. It takes positions in on one side and sends moving dots out on the other.",
      see: "realtime/5",
    },
    live: {
      name: "Courier positions",
      what: "The latest place of every courier, in memory, grouped by map square. After a restart it is empty for about four seconds, then the phones have filled it again.",
      see: "nearby/11",
    },
    events: {
      name: "Order events",
      what: "A log of what happened to each order: paid, accepted, picked up, delivered. Dispatch, payouts and support each read it at their own speed.",
      see: "event-logs/2",
    },
    search: {
      name: "Kitchen search",
      what: "An index of kitchens and dishes that answers by words, distance and opening hours together. It is a copy, and can be rebuilt from the database.",
      see: "choosing-a-database/7",
    },
    cells: {
      name: "Other cells",
      what: "Nineteen more copies of everything inside the dashed line, each serving its own cities. They share the front door and very little else, so trouble in one stays there.",
      see: "sharding/2",
    },
  },
  stages: [
    {
      mark: "100",
      title: "One server and a group chat",
      story: [
        "A hundred orders a day from a dozen kitchens in one neighbourhood. Even at lunch that is one order every three minutes, so one server and a managed database are more than enough.",
        "Somebody at Ladle watches the orders come in and messages a courier. It works, and it shows you what dispatch has to do before you write any of it.",
      ],
      adds: [
        { part: "app", name: "One app server", why: "Menus, checkout and the kitchen’s screen in one program. There is one thing to deploy and one log to read.", see: "scaling/9" },
        { part: "db", name: "A managed database", why: "A hosted Postgres holds kitchens, menus and orders. The provider makes the backups; you check that they can be restored.", see: "choosing-a-database/3" },
        { part: "pay", why: "Card payments and maps come from companies that do nothing else. No card number ever reaches your server.", see: "retries/2" },
      ],
      notYet: [
        { name: "Automatic dispatch", why: "With twenty orders in the busiest hour, a person with a phone makes better matches than a first algorithm would." },
        { name: "A live map", why: "“Picked up, about twelve minutes” answers the question. Nobody needs a moving dot yet." },
        { name: "Separate services", why: "Three people work on this. Splitting the program would give them network failures to debug and nothing in return." },
      ],
      grow: [
        "More than 40 orders arrive in one hour, and the person assigning couriers falls behind",
        "One order in ten brings a message asking where the food is",
      ],
      also: [
        { text: "Let the phone give every order a key, so that a double tap pays once", see: "idempotency/3" },
        { text: "Talk to the card company with nothing locked in the database", see: "transactions/11" },
      ],
      values: { rps: 0.3, pos: "–", db: 3, cost: 90 },
      scene: s1,
    },
    {
      mark: "1K",
      title: "Couriers appear on the map",
      story: [
        "Every courier’s phone now sends its position every four seconds during a delivery. At lunch that makes about twenty updates a second. Each one overwrites the last, so two columns in the database will do.",
        "The other new question is “who cooks near me?” An index on location answers it without measuring the distance to every kitchen in town.",
      ],
      adds: [
        { part: "couriers", why: "With their positions known, the app can suggest the nearest courier, and customers can look at a map instead of writing to you.", see: "realtime/2" },
        { part: "db", name: "An index on location", why: "It finds the open kitchens within three kilometres by reading a few map squares. PostGIS adds this to Postgres, and most databases have an equivalent.", see: "nearby/3" },
      ],
      notYet: [
        { name: "A separate store for positions", why: "Twenty tiny writes a second are nothing to a database. Moving them now creates two places that can disagree." },
        { name: "Open connections to every phone", why: "The customer’s app can ask again every thirty seconds. That is fresh enough to know when to lay the table." },
        { name: "A search engine", why: "A hundred kitchens fit on one screen, sorted by distance." },
      ],
      grow: [
        "Ten minutes of downtime at 12:30 would cost more than a second server does in a month",
        "Receipts and kitchen messages push checkout past one second",
        "Assigning couriers by hand takes more than one person",
      ],
      also: [
        { text: "Lock the courier’s row while assigning, so two orders can’t get the same person", see: "transactions/5" },
        { text: "Keep photos of the food in an object store, not in the database", see: "object-storage/3" },
      ],
      values: { rps: 6, pos: 21, db: 12, cost: 400 },
      scene: s2,
    },
    {
      mark: "10K",
      title: "Lunch survives a broken server",
      story: [
        "At lunch an order now arrives every two seconds. Ten minutes of downtime loses over three hundred meals, so everything that takes orders needs a spare.",
        "Work that can wait a moment also leaves the request. The customer sees “paid” at once, and a worker finds the courier, tells the kitchen and sends the receipt.",
      ],
      adds: [
        { part: "lb", why: "It shares requests between two app servers and stops sending to one that fails its health check. You can deploy at noon again.", see: "load-balancing/4" },
        { part: "jobs", name: "A queue of paid orders", why: "If finding a courier is slow or crashes halfway, the order waits in line instead of getting lost.", see: "queues/2" },
        { part: "dispatch", name: "Automatic dispatch", why: "It offers each order to the nearest free courier, and to the next one if there is no answer in thirty seconds.", see: "nearby/12" },
        { part: "db", name: "A standby database", why: "A copy in another building follows every write and takes over within a minute or so if the main one fails.", see: "failover/4" },
      ],
      notYet: [
        { name: "Sharding", why: "Orders write a few rows a second. It is the positions that fill the database, and there is a cheaper answer for those." },
        { name: "One service per team", why: "Everyone still fits in one meeting. Clear modules inside one program give you most of the benefit." },
      ],
      grow: [
        "The database passes 65% at lunch, and nearly all its writes are courier positions",
        "The oldest unassigned order has been waiting for more than a minute",
        "Half of all requests are phones refreshing the map",
      ],
      also: [
        { text: "Expect the queue to deliver a job twice, and make the second time harmless", see: "idempotency/8" },
        { text: "Alert on what customers feel: orders per minute, failed payments", see: "observability/7" },
      ],
      values: { rps: 56, pos: 210, db: 58, cost: 2500 },
      scene: s3,
    },
    {
      mark: "100K",
      title: "Give positions a place of their own",
      story: [
        "At lunch 8,000 couriers are on the road, sending 2,100 positions a second. Each is worthless four seconds later, yet the database has been saving every one to disk.",
        "So they move to memory, where losing them costs nothing. The phones stop asking for the map, too: a tracking service keeps a connection open and sends the dot whenever it moves.",
      ],
      adds: [
        { part: "live", why: "“Who is free near this kitchen?” now reads a few map squares in memory. The database is left with orders, which are worth keeping.", see: "nearby/11" },
        { part: "track", why: "It sends positions out as they come in. Map refreshes were half of all requests, and they are gone.", see: "realtime/5" },
        { part: "app", name: "Servers that arrive before lunch", why: "Traffic triples between 11:30 and 12:15. A schedule starts the extra servers at eleven, because reacting to load would be too late.", see: "stateless/9" },
      ],
      notYet: [
        { name: "A history of every position", why: "Save one a minute, for pay and disputes. Nobody will read the rest." },
        { name: "Dispatch that plans ahead", why: "Offering each order to the nearest courier still delivers warm food. Planning pays off once orders crowd together." },
        { name: "A second region", why: "Crossing the continent takes a request 40 ms. The food takes twenty-five minutes." },
      ],
      grow: [
        "One order in twenty waits more than a minute for a courier while others ride half empty",
        "Kitchen search takes over 300 ms at p95",
        "Five teams have to change the order code whenever they want to know about an order",
      ],
      also: [
        { text: "If tracking is down, keep taking orders and show an estimate instead", see: "retries/8" },
        { text: "After a deploy, have phones reconnect at random moments", see: "realtime/8" },
      ],
      values: { rps: 280, pos: 2100, db: 46, cost: 18000 },
      scene: s4,
    },
    {
      mark: "1M",
      title: "Fifty-six orders a second",
      story: [
        "A dozen teams now want to know about each order: dispatch, payouts, support, fraud. Order code that calls all of them is slow, and it fails when any of them does. So it writes **one event** and is finished.",
        "Dispatch changes as well. It stops handling orders one by one, and every few seconds matches everything waiting in a district.",
      ],
      adds: [
        { part: "events", why: "A log replaces the queue. Each team reads the same events at its own pace, and can read them again after fixing a bug.", see: "event-logs/2" },
        { part: "dispatch", name: "Dispatch in rounds", why: "Waiting five seconds lets it compare all open orders with all free couriers. Two meals from one street can share a ride.", see: "latency/9" },
        { part: "search", why: "It finds “spicy noodles, open now, nearby” among 80,000 kitchens, and forgives the spelling.", see: "choosing-a-database/7" },
        { part: "db", name: "Read copies", why: "Order history and kitchen reports read from replicas. The main database keeps its time for new orders.", see: "replication/2" },
      ],
      notYet: [
        { name: "Sharding orders", why: "Fifty-six orders a second, a dozen small writes each, still fits on one good machine. Move last year’s orders out first." },
        { name: "Fifty services", why: "Split off what has a load of its own, as tracking and dispatch do. The rest can stay together." },
      ],
      grow: [
        "The main database passes 65% on the largest machine you can sensibly rent",
        "Ten bad minutes at noon cost 30,000 orders, because every city runs on the same system",
        "Opening ten cities makes lunch slower in all the others",
      ],
      also: [
        { text: "When lunch is too big, turn away browsing before you turn away orders", see: "rate-limiting/11" },
        { text: "Follow one order through every service by a single id", see: "observability/6" },
      ],
      values: { rps: 2800, pos: 21000, db: 57, cost: 140000 },
      scene: s5,
    },
    {
      mark: "10M",
      title: "Twenty copies of the whole thing",
      story: [
        "An order in Porto has nothing to do with an order in Oslo, so this product is easy to cut. The entire system is copied into twenty **cells**, and every city lives in one of them.",
        "Each cell carries half a million orders a day, half of what you have already run. When one fails, the other nineteen have lunch as usual.",
      ],
      adds: [
        { part: "cells", why: "You grow by adding a cell of a size you know, and no single one has to get bigger. A bad deploy reaches one twentieth of the customers.", see: "sharding/2" },
        { part: "lb", name: "A front door that knows cities", why: "It reads the city and passes the request on. All cells share it, so it is kept as thin as possible.", see: "service-discovery/9" },
        { part: "db", name: "Orders, split by city", why: "Every cell has its own order database. Nearly all queries name one city, so they never have to ask two cells.", see: "sharding/3" },
      ],
      notYet: [
        { name: "One worldwide order database", why: "Nobody orders dinner from another continent. Logins and payouts are the few things that need to be global." },
        { name: "A hundred smaller cells", why: "Each brings its own spare machines and its own alarms. Twenty are already a lot to look after." },
      ],
      grow: [
        "A city outgrows its cell: move it to an emptier one, and rehearse that before you need it",
        "Courier time costs far more than servers: better routes now save more than better code",
        "Cells drift apart: keep them on one version, never more than a day behind",
      ],
      also: [
        { text: "Change one cell, watch it through lunch, then do the others", see: "deploys/5" },
        { text: "Watch for the one city that is far bigger than the rest", see: "sharding/6" },
      ],
      values: { rps: 28000, pos: 210000, db: 44, cost: 1100000 },
      scene: s6,
    },
  ],
};
