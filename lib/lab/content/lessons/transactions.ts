import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

/** Two guests from two sides, one guesthouse in the middle. */
const race = scene({
  nodes: {
    mara: { kind: "phone", at: [0, -1], label: "Mara" },
    jon: { kind: "phone", at: [0, 1], label: "Jon" },
    s1: { kind: "server", at: [1, -1], label: "Server 1", tag: { text: "read: 1 left", tone: "warn" } },
    s2: { kind: "server", at: [1, 1], label: "Server 2", tag: { text: "read: 1 left", tone: "warn" } },
    db: { kind: "db", at: [2.2, 0], sub: "14 June: 1 room" },
  },
  links: ["mara <> s1", "jon <> s2", "s1 <> db", "s2 <> db"],
  flows: ["req+res 0.7: mara > s1 > db", "req+res 0.7: jon > s2 > db"],
  note: { title: "Same half second", rows: [["0 ms", "Mara reads 1"], ["12 ms", "Jon reads 1"], ["30 ms", "Mara writes 0"], ["41 ms", "Jon writes 0"], "two bookings, one room"] },
});

const crash = scene({
  nodes: {
    unit: { kind: "zone", at: [2.2, 0], size: [1.4, 3.5], label: "Transaction", tone: "plum" },
    mara: { kind: "phone", at: [0, 0], label: "Mara" },
    s1: { kind: "server", at: [1, 0], label: "Server 1" },
    rooms: { kind: "db", at: [2.2, -1.15], label: "Rooms left", tag: "1 → 0" },
    bookings: { kind: "db", at: [2.2, 0], label: "Bookings", tag: "+ Mara, 14 June" },
    invoices: { kind: "db", at: [2.2, 1.15], label: "Invoices", tag: "+ $120" },
  },
  links: ["mara <> s1", "s1 > rooms,bookings,invoices"],
  flows: ["req+res 0.7: mara > s1", "write 1.8: s1 > rooms|bookings|invoices"],
  note: { title: "One unit", rows: ["BEGIN", "  rooms left: minus one", "  add the booking", "  add the invoice", "COMMIT"] },
});

const still = vary(race, {
  nodes: {
    s1: { tag: { text: "committed", tone: "good" } },
    s2: { tag: { text: "committed", tone: "good" } },
    db: { sub: "14 June: 0 rooms", tag: { text: "Mara and Jon, room 4", tone: "bad" } },
  },
  flows: ["write+res 0.7: s1 > db", "write+res 0.7: s2 > db"],
});

/** Where Jon’s second look at the row ends up, by isolation level. */
const levels = scene({
  nodes: {
    s2: { kind: "server", at: [0, 0], label: "Jon’s transaction", sub: "looks at 14 June again" },
    db: { kind: "db", at: [1.6, -1.2], label: "The row as it is now", sub: "read committed", tag: { text: "0 left", tone: "warn" } },
    before: { kind: "client", icon: "page", at: [1.6, 0], label: "The row as it was", sub: "repeatable read", tag: { text: "still 1 left", tone: "warn" } },
    alone: { kind: "lock", at: [1.6, 1.2], label: "One after another", sub: "serializable", tag: { text: "waits, or starts again", tone: "good" } },
  },
  links: ["s2 <> db", "s2 <> before", "s2 <> alone"],
  flows: ["req+res 2.1: s2 > db|before|alone"],
});

const locked = scene({
  nodes: {
    mara: { kind: "phone", at: [0, -1], label: "Mara" },
    jon: { kind: "phone", at: [0, 1], label: "Jon" },
    s1: { kind: "server", at: [1, -1], label: "Server 1", tag: { text: "has the row", tone: "good" } },
    s2: { kind: "server", at: [1, 1], label: "Server 2", tag: { text: "waits 30 ms", tone: "warn" } },
    sat: { kind: "lock", at: [2.2, 0], label: "Row 14 June", sub: "1 room left" },
    db: { kind: "db", at: [3.3, 0], sub: "rooms and bookings" },
  },
  links: ["mara <> s1", "jon <> s2", "s1 > sat", "s2 x> sat", "sat > db"],
  flows: ["write 0.8: mara > s1 > sat > db", "slow 0.4: jon > s2", "bad 0.4: s2 > sat"],
  note: { title: "Jon, a moment later", rows: ["1  waits for the row", "2  Mara commits", "3  reads 0 left", "4  “Sorry, fully booked”"] },
});

const deadlock = scene({
  nodes: {
    mara: { kind: "phone", at: [0, -1], label: "Mara", sub: "13, then 14 June" },
    jon: { kind: "phone", at: [0, 1], label: "Jon", sub: "14, then 13 June" },
    s1: { kind: "server", at: [1, -1], label: "Server 1" },
    s2: { kind: "server", at: [1, 1], label: "Server 2" },
    fri: { kind: "lock", at: [2.4, -1], label: "Row 13 June", tag: "held for Mara" },
    sat: { kind: "lock", at: [2.4, 1], label: "Row 14 June", tag: "held for Jon" },
  },
  links: ["mara > s1", "jon > s2", "s1 > fri", "s2 > sat", "s1 x> sat @s", "s2 x> fri @z"],
  flows: ["bad 0.7: s1 > sat", "bad 0.7: s2 > fri"],
});

const ordered = vary(deadlock, {
  nodes: {
    mara: { sub: "13, then 14 June" },
    jon: { sub: "13, then 14 June" },
    fri: { tag: { text: "first, always", tone: "good" } },
    sat: { tag: { text: "second", tone: "good" } },
    s2: { tag: { text: "waits its turn", tone: "warn" } },
  },
  links: ["s1 > sat @s"],
  unlink: ["s2 > sat"],
  flows: ["write 0.8: s1 > fri", "write 0.8: s1 > sat", "bad 0.4: s2 > fri"],
});

const versions = scene({
  nodes: {
    mara: { kind: "phone", at: [0, -1], label: "Mara" },
    jon: { kind: "phone", at: [0, 1], label: "Jon" },
    s1: { kind: "server", at: [1, -1], label: "Server 1", tag: { text: "v7 → v8, 1 row", tone: "good" } },
    s2: { kind: "server", at: [1, 1], label: "Server 2", tag: { text: "v7? 0 rows changed", tone: "warn" } },
    db: { kind: "db", at: [2.2, 0], sub: "14 June: version 8" },
  },
  links: ["mara <> s1", "jon <> s2", "s1 <> db", "s2 <> db"],
  flows: ["write+res 0.8: s1 > db", "write+bad 0.8: s2 > db"],
  note: { title: "The update says", rows: ["SET left = 0, version = 8", "WHERE day = '14 June'", "  AND version = 7"] },
});

const contention = vary(versions, {
  nodes: {
    s1: { tag: undefined },
    s2: { tag: undefined },
    db: { sub: "one very popular row", state: "hot", load: 88 },
    mara: { kind: "users", count: 6, label: "Festival guests" },
    jon: { kind: "users", count: 6, label: "More of them" },
  },
  flows: ["req 1.2: mara > s1", "req 1.2: jon > s2", "write+bad 1.6: s1 > db", "write+bad 1.6: s2 > db"],
  note: {
    title: "Work thrown away",
    rows: [
      { label: "quiet night", value: 2, text: "1%", tone: "good" },
      { label: "weekend", value: 9, text: "9%", tone: "good" },
      { label: "festival", value: 85, text: "85%", tone: "bad" },
    ],
  },
});

const rule = scene({
  nodes: {
    mara: { kind: "phone", at: [0, -1], label: "Mara" },
    script: { kind: "worker", at: [1, 1], label: "Import script", sub: "written in a hurry" },
    s1: { kind: "server", at: [1, -1], label: "Server 1" },
    guard: { kind: "gateway", at: [2.2, 0], label: "Constraint", icon: "shield", sub: "rooms_left >= 0" },
    db: { kind: "db", at: [3.3, 0] },
  },
  links: ["mara <> s1", "s1 > guard", "script > guard", "guard > db"],
  flows: ["write 0.8: mara > s1 > guard > db", "bad 0.7: script > guard !"],
  note: { title: "One statement", rows: ["UPDATE rooms", "SET left = left - 1", "WHERE day = '14 June'", "  AND left > 0"] },
});

const hold = scene({
  nodes: {
    mara: { kind: "phone", at: [0, 0], label: "Mara", sub: "finding her card" },
    s1: { kind: "server", at: [1, 0], label: "Server 1" },
    db: { kind: "db", at: [2, 0], tag: { text: "held until 14:15", tone: "good" } },
    card: { kind: "external", at: [1, -1.2], label: "Card company", sub: "2 to 60 seconds" },
    sweep: { kind: "scheduler", at: [2, 1.2], label: "Every minute", sub: "frees expired holds" },
  },
  links: ["mara <> s1", "s1 <> db", "s1 <> card", "sweep > db"],
  flows: ["req+res 0.8: mara > s1", "write 0.4: s1 > db", "slow+res 0.4: s1 > card", "write 0.3: sweep > db"],
  note: { title: "Two short transactions", rows: ["1  hold the room, commit", "2  ask for the money", "3  confirm the booking", "or let the hold expire"] },
});

const finished = scene({
  nodes: {
    mara: { kind: "phone", at: [0, -1], label: "Mara", sub: "booked" },
    jon: { kind: "phone", at: [0, 1], label: "Jon", sub: "told it’s taken" },
    s1: { kind: "server", at: [1, -1], label: "Server 1" },
    s2: { kind: "server", at: [1, 1], label: "Server 2" },
    guard: { kind: "gateway", at: [2.2, 0], label: "Constraint", icon: "shield", sub: "rooms_left >= 0" },
    db: { kind: "db", at: [3.3, 0], sub: "14 June: 0 rooms" },
  },
  links: ["mara <> s1", "jon <> s2", "s1 <> guard", "s2 <> guard", "guard <> db"],
  flows: ["write+res 0.8: mara > s1 > guard > db", "write+bad 0.6: jon > s2 > guard"],
});

export const transactions: Lesson = {
  id: "transactions",
  title: "Transactions",
  summary: "Let many people change the same data at once, and end up with something that is true.",
  minutes: 12,
  level: "intermediate",
  reads: ["systems-at-scale/09-selling-the-last-seat"],
  metrics: [
    { key: "double", label: "Rooms sold twice", unit: "/week", warn: 0.5, bad: 1 },
    { key: "time", label: "Time to book", unit: "ms", warn: 200, bad: 1000 },
    { key: "retry", label: "Work redone", unit: "%", warn: 20, bad: 50 },
  ],
  goals: [
    { text: "Make several changes happen together or not at all", step: 2 },
    { text: "Know what isolation levels do and don’t stop", step: 4 },
    { text: "Protect a row with a lock, and avoid deadlock", step: 7 },
    { text: "Choose between waiting and retrying", step: 9 },
    { text: "Keep transactions short when payment is slow", step: 11 },
  ],
  steps: [
    {
      title: "One room, two happy guests",
      short: "The race",
      kind: "problem",
      body: [
        "A small guesthouse has one room left for 14 June. Mara and Jon press “Book” in the same half second, and their requests land on two different servers. Each server reads “1 left”, decides that is fine, and writes “0 left”.",
        "Both guests get a confirmation. This is a [[race condition]]: the answer was **true when it was read and false when it was used**. The guesthouse sees it about three times a week in summer.",
      ],
      metrics: { double: 3, time: 45, retry: 0 },
      scene: race,
    },
    {
      title: "All of it, or none of it",
      short: "Transaction",
      kind: "build",
      body: [
        "A booking is three changes: one room fewer, a new booking, an invoice. If the server crashes after the first, a room has vanished and nobody has it.",
        "Wrap them in a [[transaction]]. The database keeps the changes provisional until `COMMIT`. If anything fails before that, all three are undone. This is [[atomicity]]. Once committed, the changes also survive a power cut, which is [[durability]].",
      ],
      changed: ["+ BEGIN and COMMIT around the three changes", "- Half-finished bookings after a crash"],
      aside: { kind: "key", text: "Atomic means indivisible here. It says nothing yet about two transactions running side by side. That is another letter of [[ACID]]." },
      metrics: { double: 3, time: 48, retry: 0 },
      scene: crash,
    },
    {
      title: "Both committed, still one room",
      short: "Still twice",
      kind: "problem",
      body: [
        "The next Saturday, room 4 is sold twice again. Both transactions did everything properly: they read, they wrote, they committed. Each one was complete. They were **not separate**.",
        "The second write replaced the first without knowing it existed, which is called a [[lost update]]. Keeping concurrent transactions out of each other’s way is a different promise, [[isolation]], and databases sell it in several strengths.",
      ],
      metrics: { double: 3, time: 48, retry: 0 },
      scene: still,
    },
    {
      title: "How separate is separate?",
      short: "Isolation",
      kind: "idea",
      body: [
        "The [[isolation level]] is a setting. At **read committed**, the default in many databases, you never see unfinished work, but a value can change between reading it and acting on it. **Repeatable read** gives you one steady picture. **Serializable** behaves as if transactions ran one after another.",
        "The booking bug lives at read committed. You can raise the level, or stay there and protect the one row that matters.",
      ],
      aside: { kind: "careful", text: "The names promise different things in different products. PostgreSQL’s repeatable read stops this lost update with an error; MySQL’s does not. Read your database’s own page." },
      metrics: { double: 3, time: 48, retry: 0 },
      scene: levels,
    },
    {
      title: "Take the row before you look",
      short: "Row lock",
      kind: "build",
      body: [
        "Read with `SELECT … FOR UPDATE`. The database puts a [[row lock]] on 14 June and keeps it until the transaction ends. Mara’s server has it first. Jon’s server has to wait at the same line of code, about 30 ms.",
        "When his turn comes, he reads the **new** value: none left. This is [[pessimistic locking]]. It assumes there will be trouble, and makes everyone queue for that row only. Other dates are untouched.",
      ],
      changed: ["+ The row is locked when it is read", "~ Rooms sold twice: 3 a week → 0"],
      metrics: { double: 0, time: 78, retry: 0 },
      scene: locked,
    },
    {
      title: "Each waits for the other",
      short: "Deadlock",
      kind: "problem",
      body: [
        "Now guests can book two nights at once. Mara’s transaction locks 13 June and wants the 14th. Jon picked his dates in the other order: his has the 14th and wants the 13th. Neither will let go until it is finished, and **neither can finish**.",
        "That is a [[deadlock]]. Databases notice the circle, usually within a second, and break it by cancelling one of the two. That guest gets an error, or a long pause.",
      ],
      metrics: { double: 0, time: 1100, retry: 4 },
      scene: deadlock,
    },
    {
      title: "Always in the same order",
      short: "Lock order",
      kind: "build",
      body: [
        "A circle needs two people walking in opposite directions. So sort the dates first and lock the **earliest one first**, whatever order the guest clicked. Jon now waits at the 13th without holding anything Mara needs.",
        "Do the same with accounts, seats and parcels: pick an order and use it everywhere. Some deadlocks will still slip through, so be ready to run a cancelled transaction again from the top.",
      ],
      changed: ["~ Rows are locked in date order", "+ A cancelled transaction is retried"],
      metrics: { double: 0, time: 80, retry: 0.1 },
      scene: ordered,
    },
    {
      title: "Or don’t lock, and check at the end",
      short: "Versions",
      kind: "idea",
      body: [
        "Give each row a version number. Read “1 left, version 7” and take no lock. When writing, say “only if it is still version 7”. Mara’s update changes one row and makes it version 8. Jon’s finds no version 7, changes **zero rows**, and his server starts again.",
        "This is [[optimistic locking]]. It assumes clashes are rare and pays only when one happens. It also works across several requests, like a form that stays open for ten minutes.",
      ],
      metrics: { double: 0, time: 50, retry: 1 },
      scene: versions,
    },
    {
      title: "Wait, or try again?",
      short: "Which one",
      kind: "tradeoff",
      body: [
        "On a quiet night about 1% of optimistic bookings clash, and nobody ever waits. Then a festival comes to the village and hundreds of people want the same date. For each success many others fail and retry, which makes more clashes. Most of the work is **thrown away**.",
        "With locks the same crowd forms a queue. Everyone waits, but every wait ends in an answer. So: versions for rows that rarely collide, locks for the few that always do.",
      ],
      metrics: { double: 0, time: 900, retry: 85 },
      scene: contention,
    },
    {
      title: "Let the database hold the line",
      short: "Constraint",
      kind: "build",
      body: [
        "All this depends on every piece of code being careful. One day an import script isn’t. So give the table a rule of its own: `CHECK (rooms_left >= 0)`. A [[database constraint]] holds for everyone, and a write that breaks it fails.",
        "For a simple counter you can go further and leave out the separate read. One `UPDATE` that checks and subtracts **in the same statement** has no gap for anyone to slip into.",
      ],
      changed: ["+ CHECK (rooms_left >= 0)", "~ Read, then write → one conditional update"],
      aside: { kind: "tip", text: "If you book numbered rooms instead of counting them, a unique rule on room and night does the same job." },
      metrics: { double: 0, time: 47, retry: 0 },
      scene: rule,
    },
    {
      title: "Never hold a lock while paying",
      short: "Short holds",
      kind: "detail",
      body: [
        "Payment takes seconds, sometimes a minute. Keep a transaction open that long and the row stays locked, the connection stays busy, and the queue behind it grows.",
        "Make it **two short transactions**. The first writes a hold on the room with an expiry time, here 15 minutes, and commits. Then talk to the card company with nothing locked. The second turns the hold into a booking. If the guest wanders off, the hold runs out and the room is free again.",
      ],
      metrics: { double: 0, time: 52, retry: 0 },
      scene: hold,
    },
    {
      title: "Transactions, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "A transaction makes several changes one, and isolation decides how much others can disturb it. The default level still lets two people act on the same old value.",
        "Close that gap with a lock, a version check or a single conditional update. Lock in a fixed order, keep transactions short, and put the rule that must never break into the database itself.",
      ],
      aside: { kind: "key", text: "When you read something in order to change it, ask what happens if someone else changes it in between." },
      metrics: { double: 0, time: 47, retry: 0 },
      scene: finished,
    },
  ],
};
