import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const alone = scene({
  nodes: {
    users: { kind: "users", at: [0, 0], count: 9, label: "Passengers" },
    app: { kind: "server", at: [1, 0], label: "Booking app", tag: { text: "nothing to ask", tone: "warn" } },
    db: { kind: "db", at: [2, 0], label: "Bookings", state: "down", tag: { text: "08:10, power supply", tone: "bad" } },
  },
  links: ["users <> app", "app x> db"],
  flows: ["req+bad 1.4: users > app"],
});

const remove = vary(alone, {
  nodes: {
    app: { tag: { text: "only one", tone: "bad" } },
    db: { state: undefined, tag: { text: "only one, holds the data", tone: "bad" } },
  },
  links: ["app <> db"],
  flows: ["req+res 1.2: users > app > db"],
  note: {
    title: "Take it away, and…",
    rows: [["app", "no sales"], ["database", "no sales, no data"], ["power feed", "both"], ["DNS account", "nobody finds us"], ["Petra", "who has the keys?"]],
  },
});

const pair = vary(remove, {
  nodes: {
    lb: { kind: "balancer", at: [1, 0], sub: "a pair of its own" },
    app: { at: [2, -1], label: "Booking app 1", tag: undefined, load: 48 },
    app2: { kind: "server", at: [2, 0], label: "Booking app 2", state: "down", tag: { text: "3 checks missed", tone: "bad" } },
    db: { at: [3, -1], tag: { text: "still only one", tone: "warn" } },
  },
  unlink: ["users > app"],
  links: ["users <> lb", "lb > app", "lb x> app2", "app <> db"],
  flows: ["req+res 1.4: users > lb > app > db", "ping 0.5: lb > app2 !", "ping 0.4: lb > app"],
});

const standby = vary(pair, {
  nodes: {
    app: { load: 24 },
    app2: { state: undefined, tag: undefined, load: 24 },
    db: { sub: "primary", tag: undefined },
    db2: { kind: "db", at: [3, 0], label: "Standby", sub: "4 s behind", tag: { text: "no traffic yet", tone: "plain" } },
  },
  links: ["lb > app2", "app2 > db", "db ~> db2"],
  flows: ["req+res 1.4: users > lb > app|app2 > db", "event 1: db > db2"],
});

const promote = vary(standby, {
  nodes: {
    db: { sub: "was primary", state: "down", tag: { text: "disk gone", tone: "bad" } },
    db2: { label: "Bookings", sub: "now primary", tag: { text: "promoted", tone: "good" } },
  },
  links: ["db .. db2", "app2 <> db2", "app > db2"],
  unlink: ["app2 > db", "app > db"],
  flows: ["req+res 1.4: users > lb > app|app2 > db2"],
  note: {
    title: "Where the minute goes",
    rows: [
      { label: "notice", value: 25, text: "15 s", tone: "warn" },
      { label: "promote", value: 50, text: "30 s", tone: "warn" },
      { label: "reconnect", value: 25, text: "15 s", tone: "warn" },
    ],
  },
});

const building = vary(standby, {
  nodes: {
    hall: { kind: "zone", at: [2.05, -0.5], size: [2.95, 2.1], label: "Harbour", tone: "red" },
    lb: { state: "down", sub: undefined },
    app: { state: "down", load: undefined },
    app2: { state: "down", load: undefined },
    db: { state: "down", tag: { text: "feed cut at 14:20", tone: "bad" } },
    db2: { state: "down", sub: "no use to anyone", tag: undefined },
  },
  links: ["users x> lb", "db .. db2"],
  flows: ["bad 1.4: users > lb !"],
});

const zones = vary(standby, {
  nodes: {
    za: { kind: "zone", at: [2.5, -1.6], size: [1.95, 1.2], label: "Zone A", tone: "blue" },
    zb: { kind: "zone", at: [2.5, 0], size: [1.95, 1.2], label: "Zone B", tone: "green" },
    lb: { sub: "in both zones" },
    app: { at: [2, -1.6] },
    db: { at: [3, -1.6] },
    db2: { sub: "in step", tag: undefined },
  },
  links: ["db ~> db2 | 2 ms, and wait"],
  flows: ["req+res 1.4: users > lb > app|app2 > db", "write+res 0.8: db > db2"],
});

const split = vary(zones, {
  nodes: {
    app: { load: 24 },
    db: { sub: "primary", tag: { text: "cabin 14 → Lena", tone: "bad" } },
    db2: { label: "Bookings", sub: "also primary", tag: { text: "cabin 14 → Tomas", tone: "bad" } },
    judge: { kind: "monitor", at: [2.5, 1.2], label: "Watcher", sub: "sees only zone B" },
  },
  unlink: ["app2 > db"],
  links: ["db x> db2 | cable cut", "app2 <> db2", "judge > db2 | promote @x"],
  flows: ["req+res 1.6: users > lb > app|app2", "write+res 0.8: app > db", "write+res 0.8: app2 > db2", "event 0.4: judge > db2"],
});

const fence = vary(split, {
  nodes: {
    judge: null,
    zc: { kind: "zone", at: [4.1, -0.8], size: [0.95, 1.1], label: "Zone C", tone: "ochre" },
    witness: { kind: "monitor", at: [4.1, -0.8], label: "Witness", sub: "votes, holds no data" },
    app: { state: "off", load: undefined },
    app2: { load: 48 },
    db: { sub: "1 of 3 votes", state: "off", tag: { text: "fenced: writes refused", tone: "warn" } },
    db2: { sub: "primary", tag: { text: "2 of 3 votes", tone: "good" } },
  },
  links: ["lb .. app", "app .. db", "db x> db2", "db x> witness @y", "witness <> db2 @y"],
  flows: ["req+res 1.6: users > lb > app2 > db2", "ping+ping 0.6: db2 > witness", "bad 0.4: db > witness !"],
});

const steady = vary(zones, {
  nodes: {
    zc: { kind: "zone", at: [4.1, -0.8], size: [0.95, 1.1], label: "Zone C", tone: "ochre" },
    witness: { kind: "monitor", at: [4.1, -0.8], label: "Witness", sub: "votes, holds no data" },
    db: { sub: "primary" },
  },
  links: ["witness <> db @y", "witness <> db2 @y", "db ~> db2 | in step"],
  flows: ["req+res 1.4: users > lb > app|app2 > db", "write+res 0.8: db > db2", "ping+ping 0.4: witness > db|db2"],
});

const both = vary(steady, {
  nodes: {
    app: { load: 46, tag: { text: "working", tone: "good" } },
    app2: { load: 46, tag: { text: "working", tone: "good" } },
    db: { sub: "all writes" },
    db2: { sub: "waiting" },
  },
  flows: ["req+res 2.4: users > lb > app|app2 > db", "event 0.8: db > db2"],
  note: {
    title: "When one zone goes",
    rows: [
      { label: "46% each", value: 92, text: "92%", tone: "warn" },
      { label: "70% each", value: 100, text: "140%", tone: "bad" },
      { label: "3 at 60%", value: 90, text: "90%", tone: "warn" },
    ],
  },
});

const drill = vary(steady, {
  nodes: {
    app: { state: "off", load: undefined, tag: { text: "switched off on purpose", tone: "warn" } },
    db: { state: "off", sub: "standby today" },
    app2: { load: 47 },
    db2: { label: "Bookings", sub: "primary today", tag: { text: "Tuesday, 10:00", tone: "good" } },
  },
  unlink: ["app2 > db", "app > db"],
  links: ["lb .. app", "db .. db2", "app2 <> db2", "witness .. db @y"],
  flows: ["req+res 1.6: users > lb > app2 > db2", "ping+ping 0.4: witness > db2"],
  note: { title: "What the first drill found", rows: ["an expired certificate", "a missing firewall rule", "a password only Petra had"] },
});

export const failover: Lesson = {
  id: "failover",
  title: "Redundancy and failover",
  summary: "Machines break on their own schedule. Keep a second one ready, and make sure only one is in charge.",
  minutes: 11,
  level: "intermediate",
  metrics: [
    { key: "out", label: "Worst outage", unit: "min", warn: 15, bad: 60 },
    { key: "lost", label: "Bookings lost", warn: 1, bad: 50 },
    { key: "cost", label: "Monthly bill", unit: "$" },
  ],
  goals: [
    { text: "Find the parts that can stop everything on their own", step: 2 },
    { text: "Take over from a dead database in about a minute", step: 5 },
    { text: "Survive losing a building", step: 7 },
    { text: "Keep two machines from both taking charge", step: 9 },
    { text: "Know that the spare works before you need it", step: 11 },
  ],
  steps: [
    {
      title: "One power supply, and no ferries",
      short: "Broken",
      kind: "problem",
      body: [
        "Harbour Line sells ferry tickets from two machines: one runs the booking app, the other holds the database. At 08:10 on a Saturday in July the database machine’s power supply dies and takes the disk with it.",
        "Someone drives out with a spare and restores last night’s backup. Sales resume at 11:50. That is **220 minutes** of outage, and 640 bookings made since midnight are gone.",
      ],
      aside: { kind: "key", text: "Nothing unusual happened here. Disks, fans and power supplies wear out, so a part you own one of will stop on some day you did not pick." },
      metrics: { out: 220, lost: 640, cost: 300 },
      scene: alone,
    },
    {
      title: "Point at a box and take it away",
      short: "Weak points",
      kind: "idea",
      body: [
        "Go through the diagram one box at a time and ask what happens if it vanishes. Wherever the answer is “everything stops”, you have found a [[single point of failure]].",
        "The list is longer than the drawing. Both machines share one power feed. The domain name sits in one account. And Petra is the only person who knows how to restore a backup.",
      ],
      aside: { kind: "tip", text: "You don’t have to fix every line. Write down how likely each one is and how long it would take to recover, then start at the top." },
      metrics: { out: 220, lost: 640, cost: 300 },
      scene: remove,
    },
    {
      title: "Two apps, and something that keeps asking",
      short: "Health checks",
      kind: "build",
      body: [
        "The app holds no data, so it is the easy half. Run two copies behind a load balancer, which asks each one “are you well?” every five seconds. This is a [[health check]].",
        "App 2 has missed three in a row, so after 15 seconds the balancer stopped sending it passengers. One missed check is often a hiccup; three is a pattern. The **database** is still alone, so the worst case hasn’t moved.",
      ],
      changed: ["+ A second booking app", "+ A load balancer that checks both every 5 s"],
      metrics: { out: 220, lost: 640, cost: 460 },
      scene: pair,
    },
    {
      title: "A second database that follows the first",
      short: "Standby",
      kind: "build",
      body: [
        "Data can’t be copied after the disk has died, so copy it all the time. Every booking written to the primary is sent on to a [[standby]], which takes no traffic of its own.",
        "One works and one waits: that is [[active-passive]]. The copy runs about four seconds behind, and Harbour Line sells one ticket every two seconds, so a crash now costs about **two bookings** instead of 640.",
      ],
      changed: ["+ A standby database, copying continuously", "~ Bookings at risk: 640 → 2"],
      aside: { kind: "careful", text: "A standby is no substitute for backups. Delete the wrong table and the standby deletes it too, four seconds later." },
      metrics: { out: 1, lost: 2, cost: 700 },
      scene: standby,
    },
    {
      title: "The minute in which it happens",
      short: "Failover",
      kind: "detail",
      body: [
        "The primary dies. A monitor notices, promotes the standby, and points the apps at it. The whole hand-over is called a [[failover]], and here it takes about a minute.",
        "Agree on two numbers before you build one. How long may you be down? That is the [[recovery time objective]]. How much recent data may you lose? That is the [[recovery point objective]]. Harbour Line settled on **five minutes**, and the last **twenty seconds** of bookings.",
      ],
      aside: { kind: "tip", text: "Checking more often makes failover faster and false alarms more common. A database that is busy for ten seconds should not lose its job." },
      metrics: { out: 1, lost: 2, cost: 700 },
      scene: promote,
    },
    {
      title: "Both copies are in the same building",
      short: "One building",
      kind: "problem",
      body: [
        "A digger goes through the power feed outside. Two apps, two databases and a balancer all stop together, and the repair takes **nine hours**.",
        "Spares only help when they fail for different reasons. These shared a rack, a feed and a street. When one cause takes out several parts at once, that is a [[correlated failure]], and counting machines won’t reveal it.",
      ],
      metrics: { out: 540, lost: 2, cost: 700 },
      scene: building,
    },
    {
      title: "Two buildings that fail separately",
      short: "Two zones",
      kind: "build",
      body: [
        "Cloud providers sell this as an [[availability zone]]: a site with its own power, cooling and network, a few kilometres from the next. Put an app and a database in each.",
        "The zones are close enough that a round trip takes about 2 ms. So the primary can now **wait** for the standby’s copy before it tells the passenger “booked”, and a failover loses nothing.",
      ],
      changed: ["~ Each zone holds one app and one database", "~ A booking counts once both databases have it"],
      aside: { kind: "tip", text: "Zones cover a building. A flood or a provider-wide mistake can take a whole region, and a second region costs far more in money and in waiting." },
      metrics: { out: 1, lost: 0, cost: 940 },
      scene: zones,
    },
    {
      title: "Both sides think they are in charge",
      short: "Split brain",
      kind: "problem",
      body: [
        "Nothing breaks except the private cable out of zone A. The watcher now sees only zone B, takes the primary for dead and promotes the standby. The primary is fine. It stops waiting for its lost partner, as this one is set up to do, and keeps selling.",
        "For eight minutes there are two primaries: a [[split brain]]. Cabin 14 is sold **twice**, and when the cable is mended, 120 bookings on one side have to be thrown out.",
      ],
      metrics: { out: 1, lost: 120, cost: 940 },
      scene: split,
    },
    {
      title: "Shut the old one out before promoting",
      short: "Fencing",
      kind: "build",
      body: [
        "Two changes. A small **witness** in a third zone gets a vote, and nobody is primary without two votes out of three. Zone A, cut off, can count only its own, so it steps down.",
        "And before the new primary takes a booking, the old one is locked out: its power is cut, or its access to storage revoked. That is [[fencing]]. It covers the machine that was only slow, and wakes up believing it is still in charge.",
      ],
      changed: ["+ A witness in a third zone", "+ The old primary is fenced off before the new one starts"],
      metrics: { out: 1, lost: 0, cost: 960 },
      scene: fence,
    },
    {
      title: "Should the spare be working?",
      short: "Both working",
      kind: "tradeoff",
      body: [
        "Letting both sides serve is called [[active-active]]. Nothing sits idle, and you know the second one works because it is working. For the apps it is an easy choice.",
        "Databases are harder. Two that accept writes can disagree about the same cabin, so many teams keep one writer and use the other for failover. Watch the arithmetic too: if two zones each run at **70%**, neither can carry the other.",
      ],
      aside: { kind: "key", text: "Spare capacity is the thing you are paying for. With two sites, each has to stay under half full; with three, under two thirds." },
      metrics: { out: 1, lost: 0, cost: 960 },
      scene: both,
    },
    {
      title: "The spare nobody has tried",
      short: "Drill",
      kind: "detail",
      body: [
        "On a quiet Tuesday, Harbour Line switched zone A off on purpose. It should have taken a minute. It took **23**: zone B had an expired certificate, a missing firewall rule, and a step that needed Petra, who was on a ferry.",
        "Practising a failure while everyone is awake is called a [[game day]]. Run one every few months, and after the switch stay on the other side for a while. That proves it can carry a real day.",
      ],
      changed: ["~ Zone B is in charge until the next drill"],
      metrics: { out: 23, lost: 0, cost: 960 },
      scene: drill,
    },
    {
      title: "Failover, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Find what you own one of. Duplicate it somewhere that fails for different reasons, check it constantly, and let the second take over without waiting for a person.",
        "Then guard the hand-over: a majority decides who is in charge, the old one is fenced off first, and a drill shows that the plan works.",
      ],
      aside: { kind: "key", text: "A spare counts when it fails for different reasons, takes over by itself, and has been tried." },
      metrics: { out: 1, lost: 0, cost: 960 },
      scene: steady,
    },
  ],
};
