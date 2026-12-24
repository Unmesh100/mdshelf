import { scene, vary } from "../../scene";
import type { Lesson, SceneNode } from "../../types";

/** A page of the table, and a page of an index. */
const row = (label: string, at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "service", tone: "plum", icon: "page", label, at, ...more });
const key = (label: string, at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "service", tone: "ochre", icon: "log", label, at, ...more });

const scan = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], icon: "lens", label: "Lost-bag desk", sub: "tag 0125417220" },
    box: { kind: "zone", at: [2, -0.5], size: [3.1, 2.2], label: "bags, 60 m rows" },
    p1: row("Page 1", [1, 0]),
    p2: row("Page 2", [2, 0]),
    p3: row("Page 3", [3, 0]),
    p4: row("Page 702,311", [3, -1], { tag: { text: "found it", tone: "good" } }),
    p5: row("Page 702,312", [2, -1]),
    p6: row("Page 1,000,000", [1, -1], { tag: { text: "reads on to the end", tone: "bad" } }),
  },
  links: ["desk > p1", "p1 > p2", "p2 > p3", "p3 ~> p4", "p4 > p5", "p5 ~> p6"],
  flows: ["slow 1.2: desk > p1 > p2 > p3 > p4 > p5 > p6"],
});

const sorted = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], icon: "lens", label: "Lost-bag desk", sub: "tag 0125417220" },
    list: key("Index on tag", [1, 0], { sub: "sorted, 1.2 GB", tag: { text: "tag → page", tone: "good" } }),
    p1: row("Page 88,102", [2.4, 1]),
    p2: row("Page 4", [2.4, 0]),
    p4: row("Page 702,311", [2.4, -1]),
  },
  links: ["desk > list", "list ~> p1", "list ~> p2", "list > p4"],
  flows: ["req+res 0.9: desk > list > p4"],
  note: { title: "Three entries, side by side", rows: ["0125417218 → page 88,102", "0125417219 → page 4", "0125417220 → page 702,311"] },
});

const walk = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], icon: "lens", label: "Lost-bag desk" },
    root: key("Root page", [1, 0], { sub: "1 page", icon: "sign" }),
    side: key("374 more", [2, 0], { state: "off", icon: "sign" }),
    inner: key("Middle page", [1, -1], { sub: "1 of 375", icon: "sign" }),
    spare: key("Leaf", [1, -2], { state: "off" }),
    leaf: key("Leaf page", [2, -1], { sub: "1 of 150,000" }),
    p4: row("Page 702,311", [2, -2], { sub: "the bag itself", tag: { text: "4th read", tone: "good" } }),
  },
  links: ["desk > root", "root > inner", "root .. side", "inner .. spare", "inner > leaf", "leaf > p4"],
  flows: ["req+res 0.7: desk > root > inner > leaf > p4"],
});

const range = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], icon: "lens", label: "Lost-bag desk", sub: "300 bags, one flight" },
    root: key("Root page", [1, 0], { icon: "sign" }),
    inner: key("Middle page", [1, -1], { icon: "sign" }),
    leaf: key("Leaf page", [2, -1], { sub: "…7000 to …7239", tag: { text: "start here", tone: "plain" } }),
    next: key("Next leaf", [2, -2], { sub: "…7240 to …7599", tag: { text: "stop at …7300", tone: "good" } }),
    after: key("Leaf after that", [3, -2], { state: "off" }),
    pages: row("300 table pages", [3, -1], { sub: "one per bag", tag: { text: "the slow part", tone: "warn" } }),
  },
  links: ["desk > root", "root > inner", "inner > leaf", "leaf > next", "next .. after", "leaf > pages"],
  flows: ["req 0.6: desk > root > inner > leaf > next", "slow+res 2: leaf > pages"],
});

const single = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], label: "Lisbon desk", sub: "waiting, oldest first" },
    list: key("Index on airport", [1, 0], { tag: { text: "1,400,000 matches", tone: "bad" } }),
    a: row("Table pages", [2.4, -1.5]),
    b: row("Table pages", [2.4, -0.5]),
    c: row("Table pages", [2.4, 0.5]),
    d: row("Table pages", [2.4, 1.5]),
  },
  links: ["desk > list", "list > a,b,c,d"],
  flows: ["req 0.5: desk > list", "slow+bad 2: list > a|c", "slow+res 0.4: list > b", "slow+bad 1: list > d"],
  note: { title: "Rows at each stage", rows: [{ label: "says LIS", value: 100, text: "1.4 M", tone: "bad" }, { label: "waiting", value: 3, text: "900", tone: "warn" }, { label: "shown", value: 1, text: "50", tone: "good" }] },
});

const composite = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], label: "Lisbon desk", sub: "waiting, oldest first" },
    root: key("Root and middle", [1, 0], { icon: "sign", sub: "2 reads" }),
    lost: key("LIS, lost", [2, 1], { state: "off" }),
    leaf: key("LIS, waiting", [2, 0], { sub: "1 read", tag: { text: "50 in a row", tone: "good" } }),
    madrid: key("MAD, lost", [2, -1], { state: "off" }),
    pages: row("50 table pages", [3, 0]),
  },
  links: ["desk > root", "root > leaf", "lost -- leaf", "leaf -- madrid", "leaf > pages"],
  flows: ["req 0.7: desk > root > leaf", "req+res 1.6: leaf > pages"],
  note: { title: "airport, status, scanned_at", rows: [["LIS waiting", "09:02"], ["LIS waiting", "09:05"], ["LIS waiting", "09:07"]] },
});

const prefix = scene({
  nodes: {
    q1: { kind: "client", at: [0, -1], label: "LIS and waiting", sub: "columns 1 and 2" },
    q2: { kind: "client", at: [0, 0], label: "Everything at LIS", sub: "column 1" },
    q3: { kind: "client", at: [0, 1], label: "Waiting, anywhere", sub: "column 2 only" },
    list: key("Composite index", [1.4, 0], { sub: "airport, status, time", tag: { text: "sorted by airport first", tone: "plain" } }),
    pages: row("Whole table", [0, 2.1], { tag: { text: "4 s", tone: "bad" } }),
  },
  links: ["q1 > list @x", "q2 > list", "q3 x> list @x", "q3 > pages"],
  flows: ["req+res 0.8: q1 > list", "req+res 0.8: q2 > list", "slow 0.8: q3 > pages"],
});

const covering = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], label: "Lisbon desk", sub: "waiting, oldest first" },
    root: key("Root and middle", [1, 0], { icon: "sign", sub: "2 reads" }),
    leaf: key("LIS, waiting", [2, 0], { sub: "+ tag, belt", tag: { text: "whole answer is here", tone: "good" } }),
    pages: row("50 table pages", [3, 0], { state: "off", sub: "not needed" }),
  },
  links: ["desk > root", "root > leaf", "leaf .. pages"],
  flows: ["req+res 1.4: desk > root > leaf"],
  note: { title: "What the leaf holds now", rows: [["waiting 09:02", "…7220 belt 4"], ["waiting 09:05", "…8811 belt 1"], ["waiting 09:07", "…0364 belt 4"]] },
});

const planner = scene({
  nodes: {
    desk: { kind: "client", at: [0, 0], label: "Yearly report", sub: "status = delivered" },
    plan: { kind: "service", at: [1, 0], tone: "orange", icon: "fork", label: "Query planner", tag: { text: "expects 59 million rows", tone: "warn" } },
    list: key("Index on status", [1, -1.2], { state: "off", sub: "59 million hops" }),
    pages: row("Whole table", [2.2, 0], { sub: "in order, once", tag: { text: "cheaper", tone: "good" } }),
  },
  links: ["desk > plan", "plan .. list", "plan > pages"],
  flows: ["req 0.6: desk > plan", "slow+res 1.6: plan > pages"],
  note: { title: "Rows with each status", rows: [{ label: "delivered", value: 98, text: "98%", tone: "bad" }, { label: "moving", value: 2, text: "1.9%", tone: "good" }, { label: "lost", value: 1, text: "0.06%", tone: "good" }, { label: "waiting", value: 1, text: "0.04%", tone: "good" }] },
});

const writes = scene({
  nodes: {
    gun: { kind: "client", at: [0, 0], icon: "pulse", label: "Belt scanners", sub: "3,200 scans/s" },
    main: { kind: "db", at: [1, 0], icon: "grid", label: "bags table" },
    byTag: key("tag", [1, -1.1]),
    byDesk: key("airport, status…", [2.1, 0], { sub: "+ time, tag, belt" }),
    repeats: key("2 repeats", [2.1, -1.1], { state: "ghost", sub: "same first column" }),
    unused: key("2 unused", [2.1, 1.1], { state: "ghost", sub: "no reads since May" }),
    byFlight: key("flight", [1, 1.1]),
  },
  links: ["gun > main", "main > byTag", "main > byDesk", "main > byFlight", "main .. repeats", "main .. unused"],
  flows: ["write 1.6: gun > main", "write 1: main > byTag", "write 1: main > byDesk", "write 1: main > byFlight"],
});

const recap = vary(walk, {
  nodes: {
    desk: { label: "One query", icon: undefined },
    leaf: { sub: "sorted, linked in a row" },
    p4: { label: "Table page", sub: "if the index lacks it", tag: undefined },
  },
  links: ["leaf ~> p4"],
  flows: ["req+res 1: desk > root > inner > leaf", "req+res 0.3: leaf > p4"],
});

export const indexes: Lesson = {
  id: "indexes",
  title: "Indexes",
  summary: "Find one row among sixty million in four reads, and know what each index costs you afterwards.",
  minutes: 10,
  level: "beginner",
  metrics: [
    { key: "pages", label: "Pages read", warn: 1000, bad: 100000 },
    { key: "ms", label: "Query time", unit: "ms", warn: 100, bad: 1000 },
    { key: "write", label: "Scans it can save", unit: "/s", warn: 4000, bad: 3200 },
  ],
  goals: [
    { text: "Follow a lookup down a B-tree, page by page", step: 3 },
    { text: "Put the columns of a composite index in the right order", step: 7 },
    { text: "Answer a query from the index alone", step: 8 },
    { text: "Tell when an index is ignored, and when it isn’t worth it", step: 10 },
  ],
  reads: ["systems-at-scale/03-choosing-where-data-lives"],
  steps: [
    {
      title: "One bag among sixty million",
      short: "Full scan",
      kind: "problem",
      body: [
        "A traveller at the lost-bag desk reads out her tag: 0125 417 220. The airline’s `bags` table holds 60 million rows in the order they arrived, spread over a million [[database pages]] of 8 kB each.",
        "Nothing says which page her bag is on, so the database reads **all of them** and compares every tag. This [[full table scan]] moves 8 GB and takes four seconds. Every desk in every airport does the same.",
      ],
      metrics: { pages: 1000000, ms: 4000, write: 9000 },
      scene: scan,
    },
    {
      title: "Keep a sorted copy of one column",
      short: "Sorted copy",
      kind: "idea",
      body: [
        "The back of a book has the same trick. Copy out one column, sort it, and beside each value note where the full row lives. That is an [[index]].",
        "In a sorted list you never look at everything. Open it in the middle, see whether you are too high or too low, and drop half. Sixty million tags take **26 looks** instead of sixty million.",
      ],
      aside: { kind: "key", text: "The table itself doesn’t move. An index is a second, smaller structure that points into it, and the database keeps the two in step." },
      metrics: { pages: 27, ms: 3, write: 7200 },
      scene: sorted,
    },
    {
      title: "Three pages down, one across",
      short: "The B-tree",
      kind: "build",
      body: [
        "Databases do better than halving. An index page holds about 400 tags, so one read can narrow the search 400 times. Pages point to pages, and the result is a [[B-tree]]: a root, a layer of signposts, and the [[leaf pages]] with the sorted entries.",
        "Root, middle, leaf, then the row itself. **Four reads** where there were a million.",
      ],
      changed: ["+ A B-tree index on tag", "~ Pages read: 1,000,000 → 4"],
      aside: { kind: "tip", text: "400 × 400 × 400 is 64 million, so three levels are enough here. A fourth level would cover 25 billion rows. Trees stay shallow." },
      metrics: { pages: 4, ms: 0.4, write: 7200 },
      scene: walk,
    },
    {
      title: "The neighbours come cheap",
      short: "Ranges",
      kind: "detail",
      body: [
        "A flight checks in 300 bags, with tags printed one after another. The database walks down once to the first tag, then reads sideways: each leaf points to the next. A [[range query]] costs one descent and a short stroll.",
        "The rows are another matter. They lie wherever they were stored, so each of the 300 entries can send the database to **a different page** of the table.",
      ],
      aside: { kind: "tip", text: "Sorted leaves also give you ORDER BY, smallest and largest without a separate sort." },
      metrics: { pages: 304, ms: 30, write: 7200 },
      scene: range,
    },
    {
      title: "Lisbon has too many bags",
      short: "Too many hits",
      kind: "problem",
      body: [
        "The Lisbon desk wants the bags that are waiting, oldest first, fifty at a time. Somebody has added an index on `airport`, and it finds the Lisbon rows at once: **1.4 million of them**.",
        "The index knows nothing about status, so those rows have to be fetched from three quarters of the table’s pages, checked, mostly thrown away, and sorted. It is hardly better than reading everything.",
      ],
      metrics: { pages: 750000, ms: 3100, write: 6000 },
      scene: single,
    },
    {
      title: "Sort by the whole question",
      short: "Composite",
      kind: "build",
      body: [
        "Build one index on `airport, status, scanned_at`. A [[composite index]] sorts by the first column, breaks ties with the second, then with the third, like a phone book does with surname and first name.",
        "Now all waiting bags in Lisbon sit next to each other, already in order of time. Walk to the first one, read fifty entries, stop.",
      ],
      changed: ["+ Index on airport, status, scanned_at", "~ Pages read: 750,000 → 53"],
      metrics: { pages: 53, ms: 5, write: 5100 },
      scene: composite,
    },
    {
      title: "The order of the columns decides",
      short: "Column order",
      kind: "detail",
      body: [
        "“Everything at Lisbon” can use the new index too, because Lisbon is one unbroken stretch of it. “Everything that is waiting” can’t: waiting bags are scattered through every airport’s stretch. An index helps only from its **leftmost column** onwards.",
        "So put columns you compare with `=` first, and the one you sort by or give a range last. After a range, the columns behind it no longer narrow the search.",
      ],
      aside: { kind: "careful", text: "Some databases can skip through an index whose first column has only a few values. It is a rescue, slower than the right order, so don’t design for it." },
      metrics: { pages: 53, ms: 5, write: 5100 },
      scene: prefix,
    },
    {
      title: "Skip the table altogether",
      short: "Covering",
      kind: "build",
      body: [
        "Fifty of those 53 reads fetch rows, and the desk only shows two things from them: the tag and the belt. Store both in the leaves, next to the sorted columns, and the table is never opened. That is a [[covering index]].",
        "It suits a query you run all day. The index gets wider, so fewer entries fit on a page, and every change to a belt has to be written **here as well**.",
      ],
      changed: ["+ tag and belt kept in the index leaves", "~ Pages read: 53 → 3"],
      metrics: { pages: 3, ms: 0.3, write: 4900 },
      scene: covering,
    },
    {
      title: "When the index is ignored",
      short: "The planner",
      kind: "detail",
      body: [
        "The yearly report asks for delivered bags, and there is an index on `status`. The [[query planner]] leaves it alone. Delivered means 98% of the rows, and hopping between index and table 59 million times is far slower than reading the table in order.",
        "The switch comes earlier than you’d guess, often at a few percent of the rows. Wrapping a column in a function, as in `lower(colour)`, also hides it from an ordinary index.",
      ],
      aside: { kind: "tip", text: "Don’t guess. `EXPLAIN` shows the path the database chose and how many rows it expected to find on it." },
      metrics: { pages: 1000000, ms: 4000, write: 4600 },
      scene: planner,
    },
    {
      title: "Every index has to be written",
      short: "The price",
      kind: "tradeoff",
      body: [
        "Each new bag goes into the table and into every index, each at its own place. By summer the table has eight of them and can save 3,000 scans a second. The evening peak brings 3,200, and the belts back up.",
        "Four turn out to be dead weight. Two serve reports nobody opens. Two repeat the first column of a composite index, which already answers their queries. **Dropping them** makes room for 4,500 scans a second.",
      ],
      changed: ["- Four indexes nobody needed", "~ Scans it can save: 3,000/s → 4,500/s"],
      aside: { kind: "careful", text: "Databases count how often each index is used. Look at a full month before dropping one: some work is only done at month’s end." },
      metrics: { pages: 3, ms: 0.3, write: 4500 },
      scene: writes,
    },
    {
      title: "Indexes, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "An index is a sorted copy of some columns, arranged so that three or four page reads reach any row. It also gives you ranges and order, because neighbours sit together.",
        "Design it from the query: exact matches first, then the range or the sort, and extra columns if they save the trip to the table. Then check that it is used, and drop the ones that aren’t.",
      ],
      aside: { kind: "key", text: "Reads get faster one query at a time. Writes get slower all at once." },
      metrics: { pages: 3, ms: 0.3, write: 4500 },
      scene: recap,
    },
  ],
};
