import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const calls = scene({
  nodes: {
    depot: { kind: "client", at: [0, 1], label: "Depot scanners", icon: "lens" },
    scan: { kind: "service", at: [0, 0], label: "Scan service", tag: { text: "waits for all three", tone: "bad" } },
    tracking: { kind: "service", at: [2, -1], label: "Tracking page", tone: "green" },
    billing: { kind: "service", at: [2, 0], label: "Billing", tone: "plum", state: "hot" },
    texts: { kind: "service", at: [2, 1], label: "Text messages", tone: "ochre" },
  },
  links: ["depot <> scan", "scan <> tracking", "scan <> billing", "scan <> texts"],
  flows: ["req+slow 0.8: depot > scan", "req+res 0.8: scan > tracking", "slow+res 0.8: scan > billing", "req+res 0.8: scan > texts"],
  note: { title: "One scan, 900 ms", rows: [["tracking", "80 ms"], ["billing", "700 ms"], ["text messages", "120 ms"]] },
});

const published = vary(calls, {
  nodes: {
    scan: { tag: { text: "writes once, moves on", tone: "good" } },
    log: { kind: "log", at: [1, 0], label: "Parcel events", fill: [5, 12] },
    billing: { state: undefined },
  },
  unlink: ["scan > tracking", "scan > billing", "scan > texts"],
  links: ["scan > log", "log > tracking,billing,texts"],
  flows: ["req+res 1.2: depot > scan", "event 1.2: scan > log", "event 1.2: log > tracking", "event 1.2: log > billing", "event 1.2: log > texts"],
});

const offsets = vary(published, {
  nodes: {
    scan: { tag: undefined },
    log: { fill: [11, 12] },
    stats: { kind: "service", at: [1, -1], label: "Statistics", tone: "orange", sub: "new, starts from 0" },
  },
  links: ["log > stats"],
  flows: ["event 1.2: scan > log", "event 0.8: log > tracking", "event 0.8: log > billing", "event 0.8: log > texts", "event 1.6: log > stats"],
  note: { title: "Bookmarks", rows: [["Tracking page", "258,090,412"], ["Text messages", "258,090,411"], ["Billing", "258,090,409"], ["Statistics", "61,020,118"]] },
});

const behind = vary(published, {
  nodes: {
    scan: { tag: undefined, sub: "12,000 scans a second" },
    log: { fill: [12, 12], tag: { text: "4.2 million unread", tone: "bad" } },
    tracking: null,
    texts: null,
    billing: { load: 100, state: "hot", sub: "reads 5,000 a second" },
  },
  links: ["log > billing"],
  flows: ["req+res 2: depot > scan", "event 2.8: scan > log", "event 1: log > billing"],
});

const lanes = scene({
  nodes: {
    depot: { kind: "client", at: [0, 1], label: "Depot scanners", icon: "lens" },
    scan: { kind: "service", at: [0, 0], label: "Scan service" },
    group: { kind: "zone", at: [2, 0.25], size: [1, 3.5], label: "billing group" },
    p0: { kind: "log", at: [1, -1], label: "Partition 0", fill: [4, 12] },
    log: { kind: "log", at: [1, 0], label: "Partition 1", fill: [5, 12] },
    p2: { kind: "log", at: [1, 1], label: "Partition 2", fill: [3, 12] },
    b0: { kind: "service", at: [2, -1], label: "Billing 1", tone: "plum", load: 80 },
    billing: { kind: "service", at: [2, 0], label: "Billing 2", tone: "plum", load: 80 },
    b2: { kind: "service", at: [2, 1], label: "Billing 3", tone: "plum", load: 80 },
  },
  links: ["depot <> scan", "scan > p0,log,p2", "p0 > b0", "log > billing", "p2 > b2"],
  flows: ["req+res 1: depot > scan", "event 2.4: scan > p0|log|p2", "event 0.8: p0 > b0", "event 0.8: log > billing", "event 0.8: p2 > b2"],
});

const keyed = vary(lanes, {
  nodes: {
    p0: { sub: "parcels 12, 88" },
    log: { sub: "parcels 7, 45" },
    p2: { sub: "parcels 9, 60" },
    b0: { load: undefined },
    billing: { load: undefined },
    b2: { load: undefined },
    group: null,
  },
  note: { title: "Parcel 88, in partition 0", rows: ["key 88 → partition 0", "…  loaded on van 6", "…  out for delivery", "…  delivered, 11:42"] },
});

const rebalance = vary(lanes, {
  nodes: {
    billing: { state: "down", load: undefined },
    log: { fill: [9, 12], sub: "now Billing 3’s" },
    b2: { load: 95 },
  },
  links: ["log x> billing", "log > b2 @z"],
  flows: ["req+res 1: depot > scan", "event 2.4: scan > p0|log|p2", "event 0.8: p0 > b0", "event 1: log > b2", "event 0.8: p2 > b2"],
});

const replay = vary(offsets, {
  nodes: {
    log: { fill: [12, 12], sub: "7 days of events" },
    billing: { sub: "reading again" },
    stats: { sub: undefined },
  },
  flows: ["event 1: scan > log", "event 0.6: log > tracking", "event 3: log > billing", "event 0.6: log > texts", "event 0.6: log > stats"],
  note: { title: "Billing’s bookmark", rows: [["Thursday", "1,810 million"], ["set to Monday", "1,033 million"], ["to read again", "777 million"], ["at 12,000 a second net", "18 h"]] },
});

const retention = vary(published, {
  nodes: {
    scan: { tag: undefined },
    log: { fill: [12, 12], sub: "3 copies, 7 days", tag: { text: "day 8 is dropped", tone: "warn" } },
    texts: null,
    archive: { kind: "store", at: [1, 1], label: "Archive", sub: "cheap, for years" },
  },
  links: ["log ~> archive"],
  flows: ["event 1.2: scan > log", "event 0.8: log > tracking", "event 0.8: log > billing", "write 0.5: log > archive"],
  note: { title: "How much disk?", rows: [["average scans", "3,000 /s"], ["one event", "300 bytes"], ["a day", "78 GB"], ["7 days × 3 copies", "1.6 TB"]] },
});

const versus = scene({
  nodes: {
    scan: { kind: "service", at: [0, 0], label: "Scan service" },
    queue: { kind: "queue", at: [1, -1], label: "Queue: print labels", fill: [2, 12] },
    w1: { kind: "worker", at: [2, -1.5], label: "Printer 1" },
    w2: { kind: "worker", at: [2, -0.5], label: "Printer 2" },
    log: { kind: "log", at: [1, 1], label: "Log: parcel events", fill: [11, 12] },
    billing: { kind: "service", at: [2, 0.5], label: "Billing", tone: "plum" },
    tracking: { kind: "service", at: [2, 1.5], label: "Tracking page", tone: "green" },
  },
  links: ["scan > queue", "queue > w1,w2", "scan > log", "log > billing,tracking"],
  flows: ["event 1.2: scan > queue", "event 1.2: queue > w1|w2", "event 1: scan > log", "event 1: log > billing", "event 1: log > tracking"],
  note: { title: "Queue · log", rows: [["an item goes to", "one · all"], ["after reading", "gone · kept"], ["order", "loose · per key"], ["read it again", "no · yes"], ["more readers", "any · capped"]] },
});

const recap = vary(published, {
  nodes: {
    scan: { tag: undefined },
    log: { fill: [11, 12], sub: "keyed by parcel" },
    billing: { sub: "3 readers" },
    stats: { kind: "service", at: [1, -1], label: "Statistics", tone: "orange" },
    archive: { kind: "store", at: [1, 1], label: "Archive" },
  },
  links: ["log > stats", "log ~> archive"],
  flows: ["req+res 1: depot > scan", "event 1.2: scan > log", "event 0.8: log > tracking", "event 0.8: log > billing", "event 0.8: log > texts", "event 0.6: log > stats", "write 0.3: log > archive"],
});

export const eventLogs: Lesson = {
  id: "event-logs",
  title: "Event logs and pub/sub",
  summary: "Write down what happened once, and let every team read it at its own speed.",
  minutes: 11,
  level: "intermediate",
  reads: ["systems-at-scale/10-tracking-parcels", "systems-at-scale/05-work-that-can-wait"],
  metrics: [
    { key: "scan", label: "Time per scan", unit: "ms", warn: 200, bad: 500 },
    { key: "lag", label: "Billing lag", unit: "events", warn: 10000, bad: 1000000 },
    { key: "read", label: "Billing can read", unit: "/s" },
  ],
  goals: [
    { text: "Tell many readers about one event with one write", step: 2 },
    { text: "Explain what an offset is and who keeps it", step: 3 },
    { text: "Read in parallel and still keep each key in order", step: 6 },
    { text: "Replay the past after a bug", step: 8 },
    { text: "Choose between a queue and a log", step: 10 },
  ],
  steps: [
    {
      title: "Every scan makes three phone calls",
      short: "Three calls",
      kind: "problem",
      body: [
        "A parcel company scans each parcel at every stop. The scan service then tells the tracking page, billing and the text messages, one after the other. Billing is slow today, so the person with the scanner waits **900 ms** per parcel.",
        "Next month a statistics team wants to know as well. That means changing the scan service again, and one more thing that can hold up a depot.",
      ],
      metrics: { scan: 900, lag: 0, read: "–" },
      scene: calls,
    },
    {
      title: "Say it once",
      short: "Publish",
      kind: "build",
      body: [
        "The scan service now writes one [[event]], “parcel 88 was loaded on van 6”, to a shared [[event log]] and is finished in 12 ms. Whoever cares reads it from there.",
        "This is [[publish-subscribe]]. The publisher doesn’t know who is listening, and a slow reader slows down only itself. A named stream of events such as this one is called a topic.",
      ],
      changed: ["+ A log of parcel events", "- Direct calls to three services", "~ Time per scan: 900 ms → 12 ms"],
      metrics: { scan: 12, lag: 0, read: 5000 },
      scene: published,
    },
    {
      title: "Reading takes nothing away",
      short: "Offsets",
      kind: "idea",
      body: [
        "In a queue, a finished message is deleted. In a log, events stay where they were written, each with a number. A reader keeps a bookmark, its [[offset]]: “I have read up to 258,090,409.”",
        "So four teams can read the same events without sharing them out, and each at its own pace. Statistics joined this morning, began at the very first event, and is catching up without anyone else noticing.",
      ],
      aside: { kind: "key", text: "The log remembers what happened. Each reader remembers how far it has got." },
      metrics: { scan: 12, lag: 3, read: 5000 },
      scene: offsets,
    },
    {
      title: "One reader is too slow",
      short: "Falling behind",
      kind: "problem",
      body: [
        "In the evening every van comes home and scans jump to 12,000 a second. Billing reads 5,000. After ten minutes it is **4.2 million events** behind, and the distance is still growing. That distance is called [[consumer lag]].",
        "A second copy of billing doesn’t help yet. Both would keep their own bookmark in the same single line, and either charge for everything twice or have to agree on every event.",
      ],
      metrics: { scan: 12, lag: 4200000, read: 5000 },
      scene: behind,
    },
    {
      title: "Several lines instead of one",
      short: "Partitions",
      kind: "build",
      body: [
        "Cut the topic into [[partition]]s: separate logs that can sit on separate machines. Three copies of billing form a [[consumer group]], and the group gives each partition to exactly one of them.",
        "Together they read 15,000 a second, enough to keep up and to win back the 4.2 million in under half an hour. Other teams have their own groups and their own bookmarks, so nothing changes for them.",
      ],
      changed: ["~ One log → three partitions", "~ Billing: 1 reader → a group of 3"],
      aside: { kind: "careful", text: "A group can’t use more readers than there are partitions. Start with more than you need, because adding some later changes which one a key belongs to." },
      metrics: { scan: 12, lag: 900, read: 15000 },
      scene: lanes,
    },
    {
      title: "Delivered before it was loaded",
      short: "Order by key",
      kind: "detail",
      body: [
        "Order holds **inside a partition** and nowhere else. If events were dealt out at random, “delivered” for parcel 88 could be read before “loaded”, because a different reader got to it first.",
        "So the publisher gives each event a [[partition key]], here the parcel’s number. The same key always lands in the same partition, and parcel 88’s story stays in order. Nobody needs parcel 88 and parcel 7 to be in order with each other.",
      ],
      aside: { kind: "careful", text: "Pick a key with many values and no giants. Keyed by depot, the biggest depot would fill one partition while the others sat idle." },
      metrics: { scan: 12, lag: 900, read: 15000 },
      scene: keyed,
    },
    {
      title: "A reader drops out",
      short: "Rebalance",
      kind: "detail",
      body: [
        "Billing 2 crashes. The group notices that its heartbeats have stopped and hands partition 1 to Billing 3, which carries on from the last saved bookmark. This is a [[rebalance]].",
        "Bookmarks are saved every few seconds, not after each event, so the last couple of hundred events are read again. Billing must treat a repeat as harmless, for instance by storing each charge under the event’s own id.",
      ],
      metrics: { scan: 12, lag: 38000, read: 10000 },
      scene: rebalance,
    },
    {
      title: "Read Monday again",
      short: "Replay",
      kind: "detail",
      body: [
        "On Thursday somebody finds that billing has undercharged heavy parcels since Monday. The events are still in the log. Fix the bug, set billing’s offset back to Monday, and let it work everything out again. That is a [[replay]], and this one takes about 18 hours.",
        "The other readers don’t move. But think before replaying a reader that touches the outside world: nobody wants Monday’s text messages a second time.",
      ],
      metrics: { scan: 12, lag: "777 million", read: 15000 },
      scene: replay,
    },
    {
      title: "How long to keep it",
      short: "Retention",
      kind: "detail",
      body: [
        "A log that never forgets fills its disks. A [[retention]] period sets the limit, by age or by size; here it is seven days, or 1.6 TB with three copies of everything.",
        "Seven days is also how long a reader may be broken before it starts losing events, so choose it with a long weekend in mind. Older events go to cheap object storage. Some topics keep only the newest event for each key instead, which is called [[log compaction]].",
      ],
      metrics: { scan: 12, lag: 900, read: 15000 },
      scene: retention,
    },
    {
      title: "Queue or log?",
      short: "Queue or log",
      kind: "tradeoff",
      body: [
        "Printing a label is a **job**: one machine should do it, once, and then it is over. Use a queue. “Parcel 88 was loaded” is a **fact** that several teams use in their own way, perhaps again next month. Use a log.",
        "A log asks more of you: partitions to plan, keys to choose, lag to watch. One slow event also holds up everything behind it in its partition. For a handful of background jobs, a queue is less to run.",
      ],
      metrics: { scan: 12, lag: 900, read: 15000 },
      scene: versus,
    },
    {
      title: "Event logs, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Write each fact once. Readers keep their own offsets, so they can be slow, new, or starting over without disturbing anyone.",
        "Partitions give you speed, keys keep order where order matters, and a consumer group shares the work. Expect repeats, watch the lag, and keep events for longer than your worst outage.",
      ],
      aside: { kind: "key", text: "A queue holds work that is still to be done. A log holds what has already happened." },
      metrics: { scan: 12, lag: 900, read: 15000 },
      scene: recap,
    },
  ],
};
