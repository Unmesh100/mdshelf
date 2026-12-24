import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const broken = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 12, label: "Drivers", sub: "trying to pay" },
    app: { kind: "server", at: [1.7, 0], label: "Parking app", state: "down", tag: { text: "down since 17:40", tone: "bad" } },
    wardens: { kind: "users", at: [0, -1.5], count: 2, label: "Wardens", sub: "still writing fines" },
    db: { kind: "db", at: [1.7, -1.5], label: "Parking sessions", state: "off" },
  },
  links: ["drivers x> app", "wardens > drivers | fines", "app .. db"],
  flows: ["bad 2.4: drivers > app !", "event 0.5: wardens > drivers"],
});

const nines = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 9, label: "Drivers" },
    app: { kind: "server", at: [1.5, 0], label: "Parking app", tag: { text: "last month: 99.0%", tone: "bad" } },
    council: { kind: "client", at: [1.5, -1.5], label: "City council", tag: "contract says 99.9%", icon: "page" },
  },
  links: ["drivers <> app", "council ~> app"],
  flows: ["req+res 2: drivers > app", "bad 0.2: drivers > app !"],
  note: {
    title: "Down, per month",
    rows: [["99%", "7 h 18 min"], ["99.9%", "44 min"], ["99.95%", "22 min"], ["99.99%", "4 min"], ["99.999%", "26 seconds"]],
  },
});

const chain = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 9, label: "Drivers", tag: { text: "all five, or no ticket", tone: "bad" } },
    app: { kind: "server", at: [1.3, 0], label: "Parking app", sub: "99.5%" },
    db: { kind: "db", at: [2.8, -1.8], label: "Parking sessions", sub: "99.8%" },
    signin: { kind: "auth", at: [2.8, -0.6], label: "Sign-in", sub: "99.9%" },
    plates: { kind: "external", at: [2.8, 0.6], label: "Plate lookup", sub: "99.9%" },
    pay: { kind: "external", at: [2.8, 1.8], label: "Card payments", sub: "99.9%", icon: "coin" },
  },
  links: ["drivers <> app", "app <> db,signin,plates,pay"],
  flows: ["req+res 1: drivers > app", "req+res 2.4: app > db|signin|plates|pay"],
});

const shorter = vary(chain, {
  nodes: {
    drivers: { tag: undefined },
    signin: { sub: "asked once a month", tag: { text: "optional", tone: "good" } },
    plates: { sub: "checked afterwards", tag: { text: "optional", tone: "good" } },
  },
  links: ["app ~> signin", "app ~> plates"],
  flows: ["req+res 1: drivers > app", "req+res 1.8: app > db|pay", "event 0.3: app > signin|plates"],
});

const pair = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 9, label: "Drivers" },
    lb: { kind: "balancer", at: [1.2, 0], sub: "99.99%" },
    app: { kind: "server", at: [2.5, -0.8], label: "Parking app 1", sub: "99.5%" },
    app2: { kind: "server", at: [2.5, 0.8], label: "Parking app 2", sub: "99.5%", tag: { text: "new", tone: "good" } },
    db: { kind: "db", at: [3.9, -0.8], label: "Parking sessions", sub: "99.8%" },
    pay: { kind: "external", at: [3.8, 0.8], label: "Card payments", sub: "99.9%", icon: "coin" },
  },
  links: ["drivers <> lb", "lb <> app,app2", "app <> db", "app2 <> pay", "app2 <> db", "app <> pay"],
  flows: ["req+res 1.6: drivers > lb > app|app2", "req+res 0.8: app > db", "req+res 0.8: app2 > pay"],
  note: { title: "Both down at once", rows: [["one is down", "0.5% of time"], ["two together", "0.5% × 0.5%"], ["which is", "0.0025%"]] },
});

const rack = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 12, label: "Drivers" },
    lb: { kind: "balancer", at: [1.2, 0], tag: { text: "nobody to send you to", tone: "bad" } },
    shelf: { kind: "zone", at: [2.6, -0.1], size: [1.5, 3], label: "One rack, one switch" },
    app: { kind: "server", at: [2.6, -0.8], label: "Parking app 1", state: "down" },
    app2: { kind: "server", at: [2.6, 0.6], label: "Parking app 2", state: "down" },
  },
  links: ["drivers <> lb", "lb x> app,app2"],
  flows: ["bad 1.6: drivers > lb", "bad 1.6: lb > app|app2 !"],
});

const zones = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 9, label: "Drivers" },
    lb: { kind: "balancer", at: [1.1, 0], sub: "a managed pair" },
    zoneA: { kind: "zone", at: [3.05, -0.85], size: [2.6, 1.4], label: "Building A" },
    zoneB: { kind: "zone", at: [3.05, 0.85], size: [2.6, 1.4], label: "Building B" },
    app: { kind: "server", at: [2.4, -0.9], label: "Parking app 1" },
    app2: { kind: "server", at: [2.4, 0.8], label: "Parking app 2" },
    db: { kind: "db", at: [3.75, -0.9], label: "Parking sessions" },
    db2: { kind: "db", at: [3.75, 0.8], label: "Standby copy" },
  },
  links: ["drivers <> lb", "lb <> app,app2", "app <> db", "app2 <> db", "db ~> db2"],
  flows: ["req+res 1.8: drivers > lb > app|app2", "req+res 0.9: app > db", "event 0.8: db > db2"],
});

const window_ = vary(zones, {
  nodes: {
    drivers: { count: 12, tag: { text: "back at 07:00, sorry", tone: "bad" } },
    lb: { sub: undefined },
    app: { state: "off", tag: "upgrading" },
    app2: { state: "off", tag: "upgrading" },
    db: { state: "off", tag: "upgrading" },
    db2: { state: "off" },
  },
  links: ["drivers x> lb"],
  flows: ["bad 1.8: drivers > lb !"],
});

const later = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 9, label: "Drivers", tag: { text: "parked, will pay", tone: "good" } },
    app: { kind: "server", at: [1.4, 0], label: "Parking app", sub: "in both buildings" },
    db: { kind: "db", at: [1.4, -1.5], label: "Parking sessions", sub: "and its standby" },
    owed: { kind: "queue", at: [2.8, 0], label: "Charges to collect", fill: [5, 8] },
    pay: { kind: "external", at: [4.2, 0], label: "Card payments", icon: "coin", state: "down", tag: { text: "down for 20 min", tone: "warn" } },
  },
  links: ["drivers <> app", "app <> db", "app > owed", "owed ~> pay"],
  flows: ["req+res 1.6: drivers > app", "req+res 1.6: app > db", "write 0.8: app > owed"],
});

const budget = vary(later, {
  nodes: {
    drivers: { tag: undefined },
    pay: { state: undefined, tag: undefined },
    owed: { fill: [1, 8] },
    watch: { kind: "monitor", at: [0, -1.5], label: "Measured here", sub: "started within 2 s?", tag: { text: "99.98% yes", tone: "good" } },
  },
  links: ["watch ~> drivers"],
  flows: ["req+res 1.6: drivers > app", "req+res 1.6: app > db", "write 0.8: app > owed > pay", "ping 0.6: watch > drivers"],
  note: {
    title: "22 min to spend a month",
    rows: [
      { label: "Failures", value: 45, text: "10 min", tone: "warn" },
      { label: "Releases", value: 18, text: "4 min" },
      { label: "Left", value: 37, text: "8 min", tone: "good" },
    ],
  },
});

const nextNine = scene({
  nodes: {
    drivers: { kind: "users", at: [0, 0], count: 9, label: "Drivers" },
    here: { kind: "zone", at: [1.75, -1.1], size: [1.6, 1.6], label: "This city" },
    app: { kind: "server", at: [1.7, -1.15], label: "Everything today", sub: "two buildings", tag: { text: "99.98%", tone: "good" } },
    there: { kind: "zone", at: [1.75, 1], size: [1.6, 1.6], label: "Another city" },
    twin: { kind: "server", at: [1.7, 0.95], label: "All of it, again", state: "ghost", tag: "and people awake at 3 am" },
  },
  links: ["drivers <> app", "drivers .. twin"],
  flows: ["req+res 2: drivers > app"],
  note: {
    title: "Cost of a month",
    rows: [
      { label: "99.0%", value: 5, text: "$900" },
      { label: "99.98%", value: 12, text: "$2,200", tone: "good" },
      { label: "99.99%", value: 47, text: "$8,500", tone: "warn" },
      { label: "99.999%", value: 100, text: "$18,000+", tone: "bad" },
    ],
  },
});

const finished = vary(zones, {
  nodes: {
    lb: { sub: undefined },
    owed: { kind: "queue", at: [1.1, -1.9], label: "Charges to collect", fill: [2, 8] },
    pay: { kind: "external", at: [2.5, -2.3], label: "Card payments", icon: "coin" },
  },
  links: ["app > owed @y", "owed ~> pay"],
  flows: ["req+res 1.8: drivers > lb > app|app2", "req+res 0.8: app > db", "event 0.6: db > db2"],
});

export const availability: Lesson = {
  id: "availability",
  title: "Counting the nines",
  summary: "What 99.9% allows, why every part you add lowers it, and what the next nine will cost you.",
  minutes: 10,
  level: "beginner",
  metrics: [
    { key: "up", label: "Availability", unit: "%", warn: 99.9, bad: 99.5 },
    { key: "down", label: "Down per month", unit: "min", warn: 44, bad: 200 },
    { key: "cost", label: "Cost per month", unit: "$" },
  ],
  goals: [
    { text: "Turn a percentage into minutes", step: 2 },
    { text: "Work out what a chain of parts can promise", step: 3 },
    { text: "Know when a second copy helps, and when it doesn’t", step: 6 },
    { text: "Set a target and spend the error budget", step: 10 },
  ],
  reads: ["systems-at-scale/07-when-things-fail"],
  steps: [
    {
      title: "Drivers fined while the app was down",
      short: "The outage",
      kind: "problem",
      body: [
        "A city lets you pay for parking with an app. Last month the app was down five times, for **seven hours** in all. The wardens kept walking, so people who had tried to pay came back to a fine.",
        "The company’s report says the app “worked 99% of the time”. That is true, and it sounds rather good. The council is not impressed.",
      ],
      metrics: { up: 99.0, down: 437, cost: 900 },
      scene: broken,
    },
    {
      title: "Percentages hide the hours",
      short: "The nines",
      kind: "idea",
      body: [
        "[[Availability]] is the share of time a service does its job. Turn it into minutes and it becomes something you can feel: at 99% you may be down for seven hours a month, at 99.9% for 44 minutes, at 99.99% for four.",
        "People talk about these as [[nines]]. Each extra nine means **a tenth of the downtime**. The council’s contract asks for three of them.",
      ],
      aside: { kind: "tip", text: "Averages are kind to bad timing. Seven hours spread over quiet nights and seven hours on market day give the same percentage." },
      metrics: { up: 99.0, down: 437, cost: 900 },
      scene: nines,
    },
    {
      title: "Every part has to work",
      short: "In a chain",
      kind: "idea",
      body: [
        "To sell one ticket the app needs its own server, the database, the sign-in service, the plate lookup and card payments. If any one of them is down, so are you.",
        "Parts [[in series]] multiply: 0.995 × 0.998 × 0.999 × 0.999 × 0.999 makes **0.990**. Not one of the five is worse than 99.5%, and together they lose seven hours a month.",
      ],
      aside: { kind: "key", text: "A chain is always worse than its weakest link, and each new dependency makes it a little worse still." },
      metrics: { up: 99.0, down: 437, cost: 900 },
      scene: chain,
    },
    {
      title: "Need fewer things",
      short: "Fewer links",
      kind: "build",
      body: [
        "The cheapest improvement is to stop depending on things you can do without. A phone that signed in last week can stay signed in. A plate can be checked an hour after the car is parked.",
        "Both services still exist, but when they fail drivers don’t notice. Three links in the chain instead of five, and **an hour and a half** of downtime gone, without buying anything.",
      ],
      changed: ["~ Sign-in is remembered for a month", "~ Plates are checked after the sale", "~ Down per month: 437 → 350 min"],
      metrics: { up: 99.2, down: 350, cost: 900 },
      scene: shorter,
    },
    {
      title: "Two of the weakest part",
      short: "In parallel",
      kind: "build",
      body: [
        "The app server is the worst link at 99.5%, so run two behind a load balancer. Now it takes both failing at the same moment to stop you. Each is down 0.5% of the time, both together 0.0025%.",
        "This is [[redundancy]]: parts [[in parallel]] multiply their **failures** instead of their successes. Two mediocre servers beat one excellent server.",
      ],
      changed: ["+ A second app server", "+ A load balancer, itself 99.99%", "~ Down per month: 350 → 137 min"],
      metrics: { up: 99.69, down: 137, cost: 1250 },
      scene: pair,
    },
    {
      title: "They failed together",
      short: "Shared fate",
      kind: "problem",
      body: [
        "On Thursday a network switch dies, and both servers vanish for 80 minutes. They were standing in the same rack.",
        "The multiplication in the last step only holds when failures are **independent**. Two servers sharing a switch, a power feed, a bad configuration or a release at 5 pm are closer to one server than to two. Look for whatever they have in common.",
      ],
      metrics: { up: 99.5, down: 217, cost: 1250 },
      scene: rack,
    },
    {
      title: "Separate buildings, and a spare database",
      short: "Two buildings",
      kind: "build",
      body: [
        "Put the two servers in different buildings with their own power and network. Cloud providers call these [[availability zones]]. Then do the same for the database: a standby in the second building copies every change and takes over if the first one dies.",
        "Taking over needs a minute or two each time, so a pair of databases comes out nearer 99.99% than the formula suggests.",
      ],
      changed: ["~ One app server in each building", "+ A standby database", "~ Down per month: 217 → 54 min"],
      metrics: { up: 99.88, down: 54, cost: 2100 },
      scene: zones,
    },
    {
      title: "Planned downtime is downtime",
      short: "Maintenance",
      kind: "problem",
      body: [
        "To keep all this up to date, the team announces a window: one Sunday a month, 06:20 to 07:00, everything off. It was planned, so nobody counts it. The drivers at the flower market do.",
        "Those 40 minutes nearly double the total. But there are **two of everything** now. Update one building while the other works, then swap, and the window isn’t needed.",
      ],
      metrics: { up: 99.79, down: 94, cost: 2100 },
      scene: window_,
    },
    {
      title: "Park now, pay in a minute",
      short: "Charge later",
      kind: "build",
      body: [
        "With the window gone we are back at 54 minutes, and 44 of those belong to the card company. We can’t repair their system. We can stop waiting for it.",
        "Record the parking session, tell the driver they’re covered, and put the charge in a queue. If payments are down it waits there. A few charges will fail later and cost some money. That is **a business decision**, and here an easy one.",
      ],
      changed: ["- The monthly maintenance window", "+ A queue of charges to collect", "~ Down per month: 94 → 10 min"],
      metrics: { up: 99.98, down: 10, cost: 2200 },
      scene: later,
    },
    {
      title: "Decide how much failure is fine",
      short: "Error budget",
      kind: "idea",
      body: [
        "Pick something drivers care about and measure it: the share of parking sessions that start within two seconds. That is a [[service level indicator]]. The team’s goal for it, 99.95%, is the [[service level objective]]. It is stricter than the 99.9% in the contract, the [[service level agreement]].",
        "The goal leaves 22 bad minutes a month, an [[error budget]]. While some is left, release and experiment. **When it’s spent, stop and fix.**",
      ],
      metrics: { up: 99.98, down: 10, cost: 2200 },
      scene: budget,
    },
    {
      title: "What the next nine costs",
      short: "The next nine",
      kind: "tradeoff",
      body: [
        "To promise 99.99% you have about four minutes a month, which is less than it takes to wake somebody up. So recovery has to be automatic, probably with a second city ready to take over, and people paid to be on call.",
        "The bill roughly **quadruples to save six minutes**. A hospital may need that. For parking, drivers’ own phones and mobile networks fail more often than this, so nobody would notice.",
      ],
      metrics: { up: 99.98, down: 10, cost: 2200 },
      scene: nextNine,
    },
    {
      title: "Availability, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Turn percentages into minutes. Parts you must have multiply your risk; spare parts divide it, as long as they don’t fail for the same reason.",
        "So first depend on less, then double what remains, keep the doubles apart, and count planned downtime like any other. Set a goal your users would notice, and stop when you reach it.",
      ],
      metrics: { up: 99.98, down: 10, cost: 2200 },
      scene: finished,
    },
  ],
};
