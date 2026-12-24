import { scene, vary } from "../../scene";
import type { Lesson, SceneNode } from "../../types";

/** Three depots down the left, the shared tracking database on the right. */
const twins = scene({
  nodes: {
    east: { kind: "server", at: [0, -1.5], label: "Depot East", sub: "prints labels" },
    west: { kind: "server", at: [0, 0], label: "Depot West", sub: "prints labels" },
    dbE: { kind: "db", at: [1.2, -1.5], label: "Database East", tag: "next: 402,118" },
    dbW: { kind: "db", at: [1.2, 0], label: "Database West", tag: "next: 402,118" },
    track: { kind: "search", at: [2.6, 0], label: "Tracking", tag: { text: "402,117: two parcels", tone: "bad" } },
  },
  links: ["east <> dbE", "west <> dbW", "dbE > track", "dbW > track"],
  flows: ["req+res 0.8: east > dbE", "req+res 0.8: west > dbW", "event 1: dbE|dbW > track"],
});

const stride = vary(twins, {
  nodes: {
    dbE: { tag: { text: "…119, …121, …123", tone: "good" } },
    dbW: { tag: { text: "…120, …122, …124", tone: "good" } },
    track: { tag: undefined },
    north: { kind: "server", at: [0, 1.5], label: "Depot North", sub: "opens in spring", state: "ghost" },
    dbN: { kind: "db", at: [1.2, 1.5], label: "Database North", state: "ghost", tag: { text: "which numbers are left?", tone: "warn" } },
  },
  links: ["north .. dbN"],
});

const ticket = scene({
  nodes: {
    east: { kind: "server", at: [0, -1.1], label: "Depot East" },
    west: { kind: "server", at: [0, 0], label: "Depot West" },
    north: { kind: "server", at: [0, 1.1], label: "Depot North" },
    ticket: { kind: "db", at: [1.6, 0], label: "Ticket server", sub: "one counter", icon: "coin", tag: "next: 804,236" },
  },
  links: ["east <> ticket | 35 ms", "west <> ticket", "north <> ticket"],
  flows: ["req+res 1.8: east|west|north > ticket"],
});

const rolls = vary(ticket, {
  nodes: {
    east: { at: [0, -1.4] },
    west: { at: [0, 0] },
    north: { at: [0, 1.4] },
    rollE: { kind: "queue", at: [1.15, -1.4], label: "Roll of numbers", fill: [5, 6], tone: "blue" },
    rollW: { kind: "queue", at: [1.15, 0], label: "Roll of numbers", fill: [3, 6], tone: "blue" },
    rollN: { kind: "queue", at: [1.15, 1.4], label: "Roll of numbers", fill: [4, 6], tone: "blue" },
    ticket: { at: [2.6, 0], state: "down", tag: { text: "down for 5 minutes", tone: "bad" } },
  },
  unlink: ["east > ticket", "west > ticket", "north > ticket"],
  links: ["rollE > east", "rollW > west", "rollN > north", "ticket .. rollE,rollW,rollN"],
  flows: ["res 0.8: rollE > east", "res 0.8: rollW > west", "res 0.8: rollN > north"],
  note: { title: "At 20 parcels a second", rows: [["a roll", "10,000 numbers"], ["lasts", "8 minutes"], ["in hand", "always a spare"]] },
});

const random = scene({
  nodes: {
    east: { kind: "server", at: [0, -1.1], label: "Depot East", tag: "8c1f…" },
    west: { kind: "server", at: [0, 0], label: "Depot West", tag: "e02b…" },
    north: { kind: "server", at: [0, 1.1], label: "Depot North", tag: "3a97…" },
    van: { kind: "phone", at: [0, 2.2], label: "Van, no signal", tag: "b540…" },
    track: { kind: "db", at: [1.8, 0.5], label: "Tracking" },
  },
  links: ["east > track", "west > track", "north > track", "van ~> track"],
  flows: ["write 2: east|west|north > track", "write 0.3: van > track"],
  note: { title: "One UUID", rows: ["8c1f04d2-7be9-4c06-", "9f3a-d15e60b8a427", ["random", "122 bits"], ["on the label", "36 characters"]] },
});

const page = (at: [number, number], label: string, more: Partial<SceneNode> = {}): SceneNode => ({ kind: "client", icon: "page", at, label, ...more });
const scattered = scene({
  nodes: {
    track: { kind: "db", at: [0, 0], label: "Tracking", load: 88, state: "hot", tag: { text: "waiting for the disk", tone: "bad" } },
    p1: page([1.6, -1.65], "ids 0… to 3…", { sub: "on disk" }),
    p2: page([1.6, -0.55], "ids 4… to 7…", { sub: "in memory" }),
    p3: page([1.6, 0.55], "ids 8… to b…", { sub: "on disk" }),
    p4: page([1.6, 1.65], "ids c… to f…", { sub: "on disk" }),
  },
  links: ["track > p1,p2,p3,p4"],
  flows: ["slow 2.4: track > p1|p2|p3|p4"],
});

const sorted = vary(scattered, {
  nodes: {
    track: { load: 30, state: undefined, tag: undefined },
    p1: page([1.6, -1.65], "January", { sub: "on disk", state: "off" }),
    p2: page([1.6, -0.55], "February", { sub: "on disk", state: "off" }),
    p3: page([1.6, 0.55], "Early March", { sub: "on disk", state: "off" }),
    p4: page([1.6, 1.65], "This morning", { sub: "in memory", tag: { text: "every new row", tone: "good" } }),
  },
  links: ["track .. p1,p2,p3", "track > p4"],
  flows: ["write 2.4: track > p4"],
  note: { title: "64 bits, left to right", rows: [["1", "always 0"], ["41", "milliseconds"], ["10", "machine number"], ["12", "counter"]] },
});

const apart = scene({
  nodes: {
    id: { kind: "client", icon: "page", at: [0, 0], label: "158491864444465194", sub: "one parcel" },
    when: { kind: "scheduler", at: [1.6, -1.2], label: "When", sub: "14 March 2026, 08:30:05", tag: "37,787,405,120 ms" },
    where: { kind: "server", at: [1.6, 0], label: "Where", sub: "Depot North, printer 2", tag: "machine 7" },
    which: { kind: "queue", at: [1.6, 1.2], label: "Which", sub: "43rd in that ms", fill: [5, 6], tag: "counter 42" },
  },
  links: ["id > when", "id > where", "id > which"],
  flows: ["res 1.5: id > when|where|which"],
});

const numbers = scene({
  nodes: {
    lease: { kind: "lock", at: [0, 0], label: "Machine numbers", sub: "0 to 1,023, on loan" },
    m5: { kind: "server", at: [1.5, -1.2], label: "Printer server", sub: "number 5", tag: { text: "renews every 10 s", tone: "good" } },
    m6: { kind: "server", at: [1.5, 0], label: "Printer server", sub: "number 6", tag: { text: "renews every 10 s", tone: "good" } },
    copy: { kind: "server", at: [1.5, 1.2], label: "Copied machine", sub: "still says 6", tag: { text: "refused, takes 7", tone: "warn" } },
  },
  links: ["lease <> m5", "lease <> m6", "lease x> copy"],
  flows: ["ping+ping 0.5: m5 > lease", "ping+ping 0.5: m6 > lease", "bad 0.6: copy > lease"],
});

const backwards = scene({
  nodes: {
    time: { kind: "monitor", icon: "clock", at: [0, 0], label: "Time server", sub: "“you are 12 ms fast”" },
    m5: { kind: "server", at: [1.4, -1.2], label: "Machine 5", sub: "clock fine", tag: { text: "carries on", tone: "good" } },
    m6: { kind: "server", at: [1.4, 0], label: "Machine 6", sub: "12 ms back", tag: { text: "waits 12 ms", tone: "warn" } },
    m7: { kind: "server", at: [1.4, 1.2], label: "Machine 7", sub: "3 s back", state: "down", tag: { text: "stops, raises an alarm", tone: "bad" } },
    track: { kind: "db", at: [2.8, 0], label: "Tracking" },
  },
  links: ["time ~> m5,m6,m7", "m5 > track", "m6 > track", "m7 .. track"],
  flows: ["ping 0.9: time > m5|m6|m7", "write 1.4: m5 > track", "write 0.5: m6 > track"],
  note: { title: "Before each number", rows: [["later than last", "go"], ["same ms", "counter + 1"], ["a bit earlier", "wait"], ["much earlier", "refuse"]] },
});

const choices = scene({
  nodes: {
    you: { kind: "service", at: [0, 0], label: "Your table", sub: "what does it need?" },
    auto: { kind: "service", icon: "db", tone: "plum", at: [1.6, -1.65], label: "Auto-increment", sub: "64 bits, one database", tag: "start here" },
    roll: { kind: "service", icon: "tray", tone: "orange", at: [1.6, -0.55], label: "Rolls from a counter", sub: "64 bits, short numbers" },
    snow: { kind: "service", icon: "clock", tone: "green", at: [1.6, 0.55], label: "Time + machine", sub: "64 bits, needs numbers" },
    uuid: { kind: "service", icon: "spark", tone: "violet", at: [1.6, 1.65], label: "UUID version 7", sub: "128 bits, needs nothing" },
  },
  links: ["you > auto,roll,snow,uuid"],
  flows: ["req 1.6: you > auto|roll|snow|uuid"],
});

const finished = scene({
  nodes: {
    lease: { kind: "lock", at: [1.3, -1.6], label: "Machine numbers", sub: "one each, on loan" },
    east: { kind: "server", at: [0, -1.1], label: "Depot East", sub: "machine 5" },
    west: { kind: "server", at: [0, 0], label: "Depot West", sub: "machine 6" },
    north: { kind: "server", at: [0, 1.1], label: "Depot North", sub: "machine 7" },
    track: { kind: "db", at: [1.9, 0], label: "Tracking", sub: "rows arrive in order", tag: { text: "no two alike", tone: "good" } },
  },
  links: ["east > track", "west > track", "north > track", "lease ~> east"],
  flows: ["write 2.1: east|west|north > track", "ping 0.3: lease > east"],
});

export const uniqueIds: Lesson = {
  id: "unique-ids",
  title: "Unique IDs",
  summary: "Give things numbers in many places at once, without two of them ever being the same.",
  minutes: 12,
  level: "intermediate",
  metrics: [
    { key: "dup", label: "Duplicate numbers", unit: "/day", warn: 1, bad: 100 },
    { key: "wait", label: "Wait per number", unit: "ms", warn: 10, bad: 50 },
    { key: "bits", label: "Size", unit: "bits", warn: 100, bad: 200 },
    { key: "order", label: "In order of time" },
  ],
  goals: [
    { text: "See why one counter per database is not enough", step: 2 },
    { text: "Share a central counter without waiting for it", step: 4 },
    { text: "Know what random numbers cost an index", step: 6 },
    { text: "Read and build a time-sorted 64-bit id", step: 8 },
    { text: "Survive a clock that jumps backwards", step: 10 },
  ],
  steps: [
    {
      title: "Two parcels, one number",
      short: "Duplicates",
      kind: "problem",
      body: [
        "A courier gives every parcel a number. It always came from the database: insert a row, get the next number. This is [[auto-increment]], and with one database it can’t go wrong.",
        "Last month the firm opened a second depot with its own database, started from a copy of the first. Both counters carried on from the same place. On the first day **8,000 parcels** got a number that another parcel already had, and people were shown the way to somebody else’s shoes.",
      ],
      metrics: { dup: 8000, wait: 1, bits: 64, order: "per depot" },
      scene: twins,
    },
    {
      title: "Odd numbers here, even numbers there",
      short: "Odd and even",
      kind: "build",
      body: [
        "The quick repair is to let both databases count in steps of two: East takes the odd numbers, West the even ones. They can’t collide, and neither has to ask the other.",
        "It lasts until the third depot. Then the step must become three, and all the databases have to change at the same moment, above any number already used. Order across depots is gone too: East is busier, so its 490,001 may be **older than** West’s 440,002.",
      ],
      changed: ["~ Each database counts in steps of two"],
      metrics: { dup: 0, wait: 1, bits: 64, order: "per depot" },
      scene: stride,
    },
    {
      title: "One counter for everybody",
      short: "Ticket server",
      kind: "build",
      body: [
        "Put a single counter in the middle and have every depot ask it. Such a [[ticket server]] is a very small database that does one thing. The numbers are short, unique and in order again, and a new depot needs no planning.",
        "There are two prices. Every label now waits for a trip across the country, about 35 ms. And when the ticket server stops, **no depot can print anything**.",
      ],
      changed: ["+ A central counter", "~ Wait per number: 1 ms → 35 ms"],
      metrics: { dup: 0, wait: 35, bits: 64, order: "yes" },
      scene: ticket,
    },
    {
      title: "Take a whole roll at a time",
      short: "Rolls",
      kind: "build",
      body: [
        "Nobody fetches paper one sheet at a time. Each depot asks for a block of 10,000 numbers and hands them out itself. At 20 parcels a second a roll lasts eight minutes. With a spare in hand, the ticket server may be away that long unnoticed.",
        "If a depot restarts, the rest of its roll is lost. **Gaps are harmless**, since a number only has to be different, not next. The order is now rough: a slow depot is still using low numbers at noon.",
      ],
      changed: ["+ Blocks of 10,000 numbers per depot", "~ Wait per number: 35 ms → almost none"],
      metrics: { dup: 0, wait: 0.1, bits: 64, order: "roughly" },
      scene: rolls,
    },
    {
      title: "Or ask nobody at all",
      short: "Random",
      kind: "idea",
      body: [
        "Drivers also want to register parcels in the hills, where there is no signal. For that, a number must be made without asking anyone. A [[UUID]] of the random kind is 122 coin flips written down in 36 characters.",
        "Two could be equal in principle. In practice, make a thousand every second for a hundred years and the chance of a single repeat is about **one in a trillion**. There is no counter, no server, and nothing to set up.",
      ],
      changed: ["- The ticket server", "+ Numbers can be made offline"],
      metrics: { dup: 0, wait: 0.1, bits: 128, order: "no" },
      scene: random,
    },
    {
      title: "The index hates surprises",
      short: "Scattered",
      kind: "problem",
      body: [
        "The tracking database keeps an index sorted by number. A random number belongs in a random place, so new rows land **all over the index**. Once it no longer fits in memory, most inserts first have to fetch a page from disk.",
        "They are also twice the size, and every table that mentions a parcel carries a copy. And “the latest hundred parcels” can’t be read off the end any more, because the end means nothing.",
      ],
      aside: { kind: "tip", text: "How much this hurts depends on the database. It is worst where the rows themselves are stored in id order, as in MySQL’s InnoDB." },
      metrics: { dup: 0, wait: 0.1, bits: 128, order: "no" },
      scene: scattered,
    },
    {
      title: "Put the time at the front",
      short: "Time first",
      kind: "build",
      body: [
        "Keep the independence and drop the randomness. Build a 64-bit number from three parts: the **time** in milliseconds, the number of the **machine** that made it, and a **counter** for that millisecond. This layout is known as a [[Snowflake ID]].",
        "Two machines differ in the middle, two parcels on one machine in the time or the counter. Because the time comes first, sorting by number sorts by age, give or take the few milliseconds between clocks. New rows all land on the last page of the index.",
      ],
      changed: ["~ 128 random bits → 64 structured bits", "~ New rows go to the end of the index"],
      metrics: { dup: 0, wait: 0.1, bits: 64, order: "yes, almost" },
      scene: sorted,
    },
    {
      title: "Take one apart",
      short: "Decoded",
      kind: "detail",
      body: [
        "The first 41 bits count milliseconds from a day you pick, here 1 January 2025. That lasts 69 years. Ten bits allow 1,024 machines. Twelve bits allow 4,096 numbers per machine **in each millisecond**, about four million a second. If the counter runs out, the machine waits for the next millisecond.",
        "The split is yours to choose. With few machines and long plans, give some machine bits to the clock. Decide before the first number is printed.",
      ],
      aside: { kind: "careful", text: "Send these ids to browsers as text. JavaScript numbers are exact only up to 53 bits, so this one would arrive as 158491864444465180, a different parcel." },
      metrics: { dup: 0, wait: 0.1, bits: 64, order: "yes, almost" },
      scene: apart,
    },
    {
      title: "Who hands out the machine numbers?",
      short: "Machine number",
      kind: "detail",
      body: [
        "All of this rests on one promise: no two machines have the same number. A number typed into a settings file is fine until somebody copies the machine, settings and all. Then both make **the same ids** in the same milliseconds.",
        "So lend them out. At startup a machine borrows a free number from a small coordinator and keeps renewing the loan, a [[lease]]. If it can’t renew, it must stop, and after a while the number is free again. Nobody asks the coordinator per parcel.",
      ],
      changed: ["+ Machine numbers on loan"],
      metrics: { dup: 0, wait: 0.1, bits: 64, order: "yes, almost" },
      scene: numbers,
    },
    {
      title: "When the clock steps back",
      short: "Clock steps back",
      kind: "problem",
      body: [
        "Computer clocks drift apart, which is called [[clock skew]], and a time service corrects them. Sometimes the correction goes backwards. A machine that lives through 08:30:05 twice can make the same number twice.",
        "The cure is memory: each machine **remembers the last time it used** and never goes below it. If the clock is a few milliseconds behind, it waits. If it is seconds behind, it refuses to make numbers and raises an alarm, and the others take over.",
      ],
      aside: { kind: "tip", text: "Ask the time service to slow the clock down gently instead of stepping it back. Most have a setting for this." },
      metrics: { dup: 0, wait: 0.3, bits: 64, order: "yes, almost" },
      scene: backwards,
    },
    {
      title: "Which one should you use?",
      short: "Choosing",
      kind: "tradeoff",
      body: [
        "With one database, auto-increment is hard to beat. For ids made in many places, [[UUIDv7]] puts the time in front of random bits and needs no machine numbers, at twice the size. Choose 64 bits when you store billions, or when people have to read the number out.",
        "Ordered ids also **talk**. They show when something was made, and a counter shows how many you have. None of these is a secret, so never let knowing a number be enough to open the parcel’s page.",
      ],
      metrics: { dup: 0, wait: 0.1, bits: 64, order: "yes, almost" },
      scene: choices,
    },
    {
      title: "Unique IDs, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "One counter is simple until there are two of them. Share a counter in blocks, or make numbers on the spot from randomness, or from time, machine and counter.",
        "Time in front keeps the index tidy and the list in order. In return you look after two things: machine numbers that are never shared, and clocks that never go back.",
      ],
      aside: { kind: "key", text: "Unique is easy if you may ask someone, or if you may use many bits. The work begins when you want short numbers and no waiting." },
      metrics: { dup: 0, wait: 0.1, bits: 64, order: "yes, almost" },
      scene: finished,
    },
  ],
};
