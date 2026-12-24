import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    riders: { kind: "users", at: [0, 0], count: 7, label: "Riders", sub: "5 page views a second" },
    app: { kind: "server", at: [1.2, 0], label: "Bike site", load: 22 },
    docks: { kind: "client", at: [1.2, 1.3], label: "Docking stations", sub: "a million rides a week", icon: "pin" },
    db: { kind: "db", at: [2.5, 0], label: "rides table", sub: "24 million rows", load: 95, state: "hot" },
  },
  links: ["riders <> app", "docks > app", "app <> db"],
  flows: ["req+slow 1: riders > app", "slow+res 1.8: app > db", "write 0.4: docks > app"],
  note: {
    title: "Time to open “My rides”",
    rows: [
      { label: "week 1", value: 2, text: "40 ms", tone: "good" },
      { label: "week 8", value: 24, text: "600 ms", tone: "warn" },
      { label: "week 16", value: 56, text: "1.4 s", tone: "bad" },
      { label: "week 24", value: 100, text: "2.5 s", tone: "bad" },
    ],
  },
});

const bigger = vary(start, {
  nodes: { db: { load: 49, state: undefined, tag: { text: "16 cores, was 8", tone: "good" } } },
  note: {
    title: "Time to open “My rides”",
    rows: [
      { label: "before", value: 76, text: "2.5 s", tone: "bad" },
      { label: "today", value: 52, text: "1.7 s", tone: "warn" },
      { label: "week 48", value: 100, text: "3.3 s", tone: "bad" },
    ],
  },
});

const byTime = vary(start, {
  nodes: {
    idx: { kind: "service", at: [2.5, -1.3], tone: "ochre", icon: "log", label: "Index on start time", sub: "everyone’s, newest first", tag: { text: "reads back to week 1", tone: "bad" } },
    db: { load: 100 },
  },
  links: ["app > idx", "idx <> db"],
  flows: ["req+slow 1: riders > app", "slow 1.2: app > idx", "slow+bad 2.2: idx > db", "write 0.4: docks > app"],
  note: { title: "Looking for rider 5512", rows: [["Sunday 18:40", "someone else"], ["Sunday 18:40", "someone else"], ["Sunday 18:39", "someone else"], "… 24 million of these"] },
});

const byRider = vary(start, {
  nodes: {
    idx: { kind: "service", at: [2.5, -1.3], tone: "ochre", icon: "log", label: "rider, start time", sub: "sorted by both", tag: { text: "the 20 lie side by side", tone: "good" } },
    db: { load: 6, state: undefined },
  },
  links: ["app > idx", "idx <> db"],
  flows: ["req+res 1: riders > app", "req 1: app > idx", "req+res 1.4: idx > db", "write 0.4: docks > app > db"],
  note: { title: "Looking for rider 5512", rows: [["5512, Sunday", "row 1"], ["5512, Friday", "row 2"], ["5512, Tuesday", "row 3"], "… stop after 20"] },
});

const cached = vary(start, {
  nodes: {
    cache: { kind: "cache", at: [1.2, -1.3], label: "Page cache", sub: "one page per rider", tag: { text: "found here: 15%", tone: "warn" } },
    db: { load: 84 },
  },
  links: ["app <> cache"],
  flows: ["req+slow 1: riders > app", "req+bad 1: app > cache", "slow+res 1.6: app > db", "write 0.4: docks > app"],
});

const archived = vary(start, {
  nodes: {
    db: { sub: "12 million rows", load: 50, state: undefined, tag: { text: "still reads all of them", tone: "warn" } },
    old: { kind: "db", at: [3.8, 0], label: "Older rides", sub: "12 million rows", state: "off" },
  },
  links: ["db ~> old"],
  flows: ["req+slow 1: riders > app", "slow+res 1.4: app > db", "write 0.4: docks > app", "event 0.4: db > old"],
});

export const slowerEveryWeek: Incident = {
  kind: "incident",
  id: "slower-every-week",
  title: "Slower every week",
  blurb: "At launch the page opened in 40 milliseconds. Nobody has changed it since, and now it takes two and a half seconds.",
  level: "beginner",
  minutes: 5,
  lesson: "indexes",
  brief: [
    "A bike-hire company has a page called “My rides”, which shows your last twenty trips. It opened in 40 ms at launch. It has been a little slower every week since, and riders now wait **two and a half seconds** for it.",
    "The `rides` table gains a million rows a week and holds 24 million. Traffic is flat, about five views a second. The database is at **95% CPU**, nearly all of it on one query: the twenty newest rides of one rider, for which it reads 400,000 pages. Most riders have made fewer than twenty.",
  ],
  ask: "What do you do about it?",
  gauges: [
    { key: "p95", label: "“My rides”, p95", unit: "ms", warn: 300, bad: 1000 },
    { key: "cpu", label: "Database CPU", unit: "%", warn: 70, bad: 90 },
    { key: "pages", label: "Pages per view", warn: 1000, bad: 100000 },
    { key: "save", label: "Time to save", unit: "ms", warn: 10, bad: 30 },
  ],
  start: { scene: start, values: { p95: 2500, cpu: 95, pages: 400000, save: 14 } },
  options: [
    {
      text: "Move the database to a machine with twice the cores and memory",
      verdict: "ok",
      title: "Half as busy, for 24 weeks",
      why: [
        "The queries stop queueing for a processor, so the page drops to 1.7 seconds and the CPU to 49%. Tonight that is a relief.",
        "Each view still reads all 400,000 pages, on one core. The table keeps growing by a million rows a week, so in 24 weeks you’re back at 95%, with **a bill twice the size**.",
      ],
      scene: bigger,
      values: { p95: 1700, cpu: 49, pages: 400000, save: 5 },
    },
    {
      text: "Add an index on the start time, since the page shows the newest rides first",
      verdict: "bad",
      title: "Sorted, but by the wrong thing",
      why: [
        "The database now walks back through everybody’s rides, newest first, and checks each one: is this rider 5512? It may stop once it has found twenty. Most riders have fewer than that, so it reads **to the very first ride** and never gets to stop.",
        "Going through the index and the table together costs more than reading the table alone. An index only narrows a search from its first column, and here the first column has to be the rider.",
      ],
      scene: byTime,
      values: { p95: 3900, cpu: 100, pages: 460000, save: 19 },
    },
    {
      text: "Add an index on the rider and then the start time, as the query asks",
      verdict: "best",
      title: "From 400,000 pages to 23",
      why: [
        "One rider’s trips now lie next to each other in the index, already in order of time. Three pages lead to the right spot and twenty more hold the rides. It will take as long next year, because the walk hardly grows with the table.",
        "Every new ride has one more place to be written, a fraction of a millisecond. Build the index with the option that **lets writes continue**. Otherwise nobody can end a ride until it’s finished.",
      ],
      scene: byRider,
      values: { p95: 45, cpu: 6, pages: 23, save: 4 },
    },
    {
      text: "Put a cache in front, and keep each rider’s page there for ten minutes",
      verdict: "bad",
      title: "Everyone’s page is different",
      why: [
        "A cache pays off when many people ask for the same thing. Here each entry is for one rider, who opens the page once after a trip and then not for days. **Fifteen views in a hundred** find a copy. The rest are as slow as before.",
        "There’s a new complaint as well: someone who looks twice doesn’t see the ride that ended in between.",
      ],
      scene: cached,
      values: { p95: 2400, cpu: 84, pages: 340000, save: 12 },
    },
    {
      text: "Move rides older than twelve weeks to a separate table every Sunday",
      verdict: "ok",
      title: "It stops getting worse",
      why: [
        "The table stays at 12 million rows from now on, so the page takes 0.9 seconds and goes on taking 0.9 seconds. That is a real gain, and useful housekeeping for later.",
        "But the database still reads **the whole table** for twenty rows, only a smaller one. And a trip from last spring is on a second page now, which is slow for the same reason.",
      ],
      scene: archived,
      values: { p95: 900, cpu: 50, pages: 200000, save: 5 },
    },
  ],
  takeaway: "When a page slows down as its table grows, count the rows it reads against the rows it shows. An index in the order of the question closes that gap. More hardware only pays for it.",
  see: "indexes/6",
};
