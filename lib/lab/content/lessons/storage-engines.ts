import { scene, vary } from "../../scene";
import type { Lesson, SceneNode } from "../../types";

/** An 8 kB page: a copy in memory, or the real one on disk. */
const inMemory = (label: string, at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "service", tone: "green", icon: "page", label, at, ...more });
const onDisk = (label: string, at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "service", tone: "plum", icon: "page", label, at, ...more });
const file = (label: string, at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "service", tone: "ochre", icon: "log", label, at, ...more });

const memoryZone: SceneNode = { kind: "zone", at: [1.1, 0], size: [1, 3], label: "Memory" };
const diskZone: SceneNode = { kind: "zone", at: [2.4, 0], size: [1.1, 3], label: "Disk" };

const powerCut = scene({
  nodes: {
    game: { kind: "server", at: [0, 0], label: "Game server", tag: "“saved!”" },
    memory: memoryZone,
    disk: diskZone,
    buf: inMemory("Page 5,120", [1.1, 0], { sub: "Ana: 340 gold", state: "down", tag: { text: "power cut", tone: "bad" } }),
    page: onDisk("Page 5,120", [2.4, 0], { sub: "Ana: 90 gold", tag: { text: "not written yet", tone: "bad" } }),
  },
  links: ["game > buf", "buf x> page"],
  flows: ["write 1: game > buf"],
});

const wal = scene({
  nodes: {
    game: { kind: "server", at: [0, 0], label: "Game server" },
    memory: memoryZone,
    disk: diskZone,
    buf: inMemory("Page 5,120", [1.1, 0], { sub: "Ana: 340 gold", tag: { text: "written later", tone: "plain" } }),
    page: onDisk("Page 5,120", [2.4, 0], { sub: "Ana: 90 gold" }),
    log: { kind: "log", at: [2.4, 1], tone: "ochre", fill: [6, 9], label: "Write-ahead log", sub: "grows at the end only" },
  },
  links: ["game > buf", "game > log @y", "buf ~> page"],
  flows: ["write 1: game > buf", "write+res 1.2: game > log", "slow 0.2: buf > page"],
  note: { title: "One save", rows: ["1  change the page in memory", "2  append it to the log", "3  wait until that’s on disk", "4  answer “saved”", "5  write the page, some day"] },
});

const replay = vary(wal, {
  nodes: {
    game: { state: "off", sub: "waiting" },
    buf: { sub: "Ana: 340 gold", tag: { text: "rebuilt", tone: "good" } },
    page: { sub: "Ana: 90 gold", tag: undefined },
    log: { sub: "read from the checkpoint", tag: { text: "Ana +250 gold", tone: "good" } },
  },
  links: ["page > buf | old page", "log > buf | replay @x"],
  unlink: ["game > log", "buf > page"],
  flows: ["req 0.5: page > buf", "event 1.4: log > buf"],
});

const inPlace = scene({
  nodes: {
    game: { kind: "server", at: [0, 0], label: "Game server", sub: "5,000 saves/s" },
    memory: memoryZone,
    disk: diskZone,
    buf2: inMemory("Page 88", [1.1, -1], { tag: { text: "changed", tone: "warn" } }),
    buf: inMemory("Page 5,120", [1.1, 0], { tag: { text: "changed", tone: "warn" } }),
    page2: onDisk("Page 88", [2.4, -1]),
    page: onDisk("Page 5,120", [2.4, 0]),
    log: { kind: "log", at: [2.4, 1], tone: "ochre", fill: [6, 9], label: "Write-ahead log" },
  },
  links: ["game > buf", "game > buf2", "game > log @y", "buf <> page | 8 kB", "buf2 <> page2 | 8 kB"],
  flows: ["write 1: game > buf|buf2", "write 1: game > log", "slow 0.6: buf > page", "slow 0.6: buf2 > page2"],
  note: { title: "Written for one save", rows: [{ label: "changed", value: 2, text: "0.2 kB", tone: "good" }, { label: "log", value: 2, text: "0.2 kB", tone: "good" }, { label: "page", value: 100, text: "8 kB", tone: "bad" }] },
});

const scattered = vary(inPlace, {
  nodes: {
    game: { sub: "20,000 saves/s", load: 71 },
    memory: { at: [1.1, -0.5], size: [1, 4] },
    disk: { at: [2.4, -0.5], size: [1.1, 4] },
    buf2: null,
    buf: { label: "Cached pages", sub: "32 GB of 300", tag: { text: "fetch, change, write", tone: "warn" } },
    page2: { state: "hot" },
    page: { state: "hot" },
    page3: onDisk("Page 730,554", [2.4, -2], { state: "hot" }),
    log: { fill: [9, 9] },
  },
  links: ["buf <> page", "buf <> page2", "buf <> page3"],
  flows: ["write 1.6: game > buf", "slow+slow 2.4: buf > page|page2|page3", "write 1: game > log"],
});

const lsm = scene({
  nodes: {
    game: { kind: "server", at: [0, 0], label: "Game server", sub: "20,000 saves/s", load: 71 },
    memory: memoryZone,
    disk: diskZone,
    mem: { kind: "cache", at: [1.1, 0], icon: "log", label: "Memtable", sub: "sorted, up to 64 MB", tag: { text: "Ana 340", tone: "good" } },
    f2: file("File 2", [2.4, -1], { sub: "16 s ago" }),
    f1: file("File 1", [2.4, 0], { sub: "32 s ago", tag: { text: "Ana 90", tone: "plain" } }),
    log: { kind: "log", at: [2.4, 1], tone: "ochre", fill: [4, 9], label: "Write-ahead log", sub: "cleared after a flush" },
  },
  links: ["game > mem", "game > log @y", "mem > f2 | flush"],
  flows: ["write 2: game > mem", "write 1.4: game > log", "slow 0.4: mem > f2"],
  note: { title: "In the memtable, by player", rows: [["ana", "340 gold"], ["bo", "level 12"], ["chidi", "2 swords"], ["dana", "8 gems"]] },
});

const manyFiles = scene({
  nodes: {
    game: { kind: "server", at: [0, 0], label: "Game server", sub: "load player “ines”" },
    memory: memoryZone,
    disk: { ...diskZone, at: [2.9, 0], size: [2.1, 3] },
    mem: { kind: "cache", at: [1.1, 0], icon: "log", label: "Memtable", tag: { text: "no ines", tone: "bad" } },
    f225: file("File 225", [2.4, -1], { tag: { text: "no ines", tone: "bad" } }),
    f223: file("File 223", [3.4, -1], { tag: { text: "no ines", tone: "bad" } }),
    f224: file("File 224", [2.4, 0], { tag: { text: "no ines", tone: "bad" } }),
    more: file("221 more", [3.4, 0], { sub: "no, no, no…" }),
    f1: file("File 1", [2.4, 1], { tag: { text: "ines, at last", tone: "good" } }),
  },
  links: ["game <> mem", "mem > f225,f224,f1", "f225 > f223", "f224 > more"],
  flows: ["req+bad 0.7: game > mem", "slow+bad 1.4: mem > f225|f224", "slow+bad 0.8: f225 > f223", "slow+bad 1.4: f224 > more", "slow+res 0.2: mem > f1"],
});

const bloom = vary(manyFiles, {
  nodes: {
    bloom: { kind: "cache", at: [1.1, 1], icon: "shield", label: "Bloom filters", sub: "400 kB per file" },
    mem: { tag: undefined },
    f225: { state: "off", tag: "certainly not" },
    f223: { state: "off", tag: "certainly not" },
    more: { state: "off", sub: "skipped, bar one" },
    f224: { tag: { text: "maybe… but no", tone: "warn" } },
    f1: { tag: { text: "maybe… and yes", tone: "good" } },
  },
  links: ["game <> bloom", "bloom > f224", "bloom > f1", "f224 .. more"],
  unlink: ["mem > f225", "mem > f224", "mem > f1", "f225 > f223"],
  flows: ["req+res 1: game > mem", "req+res 1.4: game > bloom", "slow+bad 0.4: bloom > f224", "slow+res 0.6: bloom > f1"],
});

const compaction = scene({
  nodes: {
    f225: file("File 225", [2.4, -1], { sub: "ana 910, dana deleted" }),
    f224: file("File 224", [2.4, 0], { sub: "bo 12" }),
    f223: file("File 223", [2.4, 1], { sub: "ana 875, dana 8" }),
    merge: { kind: "worker", at: [3.6, 0], label: "Compaction", sub: "in the background" },
    big: { kind: "store", at: [4.7, 0], icon: "log", label: "One sorted file", sub: "ana 910, bo 12", tag: { text: "each player once", tone: "good" } },
  },
  links: ["f225 > merge", "f224 > merge", "f223 > merge", "merge > big"],
  flows: ["event 2.4: f225|f224|f223 > merge", "write 1: merge > big"],
  note: { title: "Merging, name by name", rows: [["ana 875", "older, dropped"], ["ana 910", "kept"], ["bo 12", "kept"], ["dana 8", "deleted, dropped"]] },
});

const versus = scene({
  nodes: {
    left: { kind: "zone", at: [1, 1], size: [3, 1.3], label: "B-tree" },
    right: { kind: "zone", at: [1.4, -0.8], size: [3, 1.3], label: "LSM tree" },
    buf: inMemory("Cached pages", [0, 1]),
    page: onDisk("Pages in place", [1, 1]),
    log: { kind: "log", at: [2, 1], tone: "ochre", fill: [5, 9], label: "Log" },
    mem: { kind: "cache", at: [0.4, -0.8], icon: "log", label: "Memtable" },
    f1: file("Sorted files", [1.4, -0.8]),
    merge: { kind: "worker", at: [2.4, -0.8], label: "Compaction" },
  },
  links: ["buf <> page", "mem > f1", "f1 <> merge"],
  flows: ["slow+slow 0.9: buf > page", "write 0.9: mem > f1", "event+write 1: merge > f1"],
  note: { title: "B-tree against LSM", rows: [["written per byte", "42 / 12"], ["disk reads per load", "1 / 1–3"], ["disk busy", "94% / 14%"], ["wasted space", "30% / 10%"]] },
});

const recap = scene({
  nodes: {
    game: { kind: "server", at: [0, 0], label: "Game server", sub: "20,000 saves/s" },
    memory: memoryZone,
    disk: { ...diskZone, at: [2.9, 0], size: [2.1, 3] },
    mem: { kind: "cache", at: [1.1, 0], icon: "log", label: "Memtable", sub: "newest saves" },
    bloom: { kind: "cache", at: [1.1, -1], icon: "shield", label: "Bloom filters" },
    log: { kind: "log", at: [2.4, 1], tone: "ochre", fill: [4, 9], label: "Write-ahead log" },
    f1: file("Sorted files", [2.4, 0]),
    merge: { kind: "worker", at: [3.4, 0], label: "Compaction" },
  },
  links: ["game > mem", "game > log @y", "mem > f1 | flush", "f1 <> merge", "bloom .. f1"],
  flows: ["write 1.6: game > mem", "write 1.2: game > log", "slow 0.4: mem > f1", "event+write 0.8: merge > f1"],
});

export const storageEngines: Lesson = {
  id: "storage-engines",
  title: "How databases write",
  summary: "Follow one saved game from memory to disk, through the two designs almost every database uses.",
  minutes: 11,
  level: "intermediate",
  reads: ["systems-at-scale/03-choosing-where-data-lives"],
  metrics: [
    { key: "lost", label: "Lost in a crash", unit: "s", warn: 1, bad: 5 },
    { key: "amp", label: "Written per byte", unit: "×", warn: 30, bad: 60 },
    { key: "reads", label: "Reads per load", warn: 5, bad: 50 },
    { key: "disk", label: "Disk busy", unit: "%", warn: 65, bad: 85 },
  ],
  goals: [
    { text: "Explain how a log keeps a saved row safe in a crash", step: 3 },
    { text: "Follow a write through a B-tree and an LSM tree", step: 6 },
    { text: "Say what bloom filters and compaction are for", step: 9 },
    { text: "Match an engine to a workload", step: 10 },
  ],
  steps: [
    {
      title: "Saved, and then the power went",
      short: "Power cut",
      kind: "problem",
      body: [
        "Ana finds 250 gold in a mobile game. The server tells the database, the database changes the page that holds her row, and she sees “saved”. That page is a copy in memory. The one on disk still says 90.",
        "Writing pages out at once would be slow, so they wait and go in batches. Then the power fails. **Half a minute of saves** from every player is gone, and each of them had been told it was safe.",
      ],
      metrics: { lost: 30, amp: 41, reads: 1, disk: 22 },
      scene: powerCut,
    },
    {
      title: "Write it in the log first",
      short: "The log",
      kind: "build",
      body: [
        "Keep a second file that only grows at the end: the [[write-ahead log]]. Each change is appended there, and the player is told “saved” only once that line is on disk. The page itself can wait.",
        "Appending is the cheapest thing a disk does. There is one place to write, and a **single flush** can carry the changes of hundreds of players.",
      ],
      changed: ["+ A log that every change goes to first", "~ Lost in a crash: 30 s → 0 s"],
      aside: { kind: "careful", text: "Most databases let you turn off the wait in step 3 for speed. Saves then return early, and the last fraction of a second is at risk again." },
      metrics: { lost: 0, amp: 42, reads: 1, disk: 24 },
      scene: wal,
    },
    {
      title: "Starting again after a crash",
      short: "Replay",
      kind: "detail",
      body: [
        "Memory comes back empty and the pages on disk are out of date. The database reads the log from start to end and makes each change again. Ana’s page goes from 90 to 340, as if nothing had happened.",
        "So that this takes seconds and not hours, the database regularly writes all changed pages out and notes the spot in the log. After such a [[checkpoint]], everything older can be thrown away.",
      ],
      aside: { kind: "tip", text: "The same log, sent over the network, is how many databases feed their replicas." },
      metrics: { lost: 0, amp: 42, reads: "–", disk: "–" },
      scene: replay,
    },
    {
      title: "Every page has its place",
      short: "In place",
      kind: "detail",
      body: [
        "This design is a [[B-tree]] engine: rows live in 8 kB pages, each page has a fixed spot, and a change overwrites it there. Finding a player is one short walk down the tree, and there is only ever one version to find.",
        "But the page is the smallest thing it can write. Ana’s 200 bytes cost a full 8 kB page plus the log entry: 42 bytes written for each byte changed. That is [[write amplification]].",
      ],
      metrics: { lost: 0, amp: 42, reads: 1, disk: 24 },
      scene: inPlace,
    },
    {
      title: "A good weekend for the game",
      short: "Scattered",
      kind: "problem",
      body: [
        "A streamer plays it, and saves jump from 5,000 to 20,000 a second. The players’ data is 300 GB and memory holds 32, so nearly every save has to **fetch a page, change it, and write it back**, each at a different spot.",
        "That is 40,000 small disk operations a second on a volume that manages 45,000. Nothing is wrong with the queries. The engine’s way of writing has run into the disk.",
      ],
      metrics: { lost: 0, amp: 42, reads: 1, disk: 94 },
      scene: scattered,
    },
    {
      title: "Stop overwriting, start stacking",
      short: "LSM tree",
      kind: "build",
      body: [
        "The team moves saves to another kind of engine, an [[LSM tree]]. A save goes to the log and into the [[memtable]], a small sorted table in memory. No page is fetched.",
        "Every 16 seconds the memtable is full, at 64 MB. It is written out in one go as a sorted file, often called an [[SSTable]], and that file is **never changed again**. A newer save for Ana will go into a newer file.",
      ],
      changed: ["- Pages updated in place", "+ A memtable, flushed to sorted files", "~ Disk busy: 94% → 4%"],
      metrics: { lost: 0, amp: 2, reads: 2, disk: 4 },
      scene: lsm,
    },
    {
      title: "An hour later, 225 files",
      short: "Slow reads",
      kind: "problem",
      body: [
        "Ines opens the game after an hour’s break. Her last save isn’t in the memtable. It could be in any file, so the engine tries the newest, then the one before, and so on. Hers is in the very first: **225 disk reads** for one row.",
        "This is [[read amplification]], the bill for writing without looking. And it grows with each flush.",
      ],
      metrics: { lost: 0, amp: 2, reads: 225, disk: 58 },
      scene: manyFiles,
    },
    {
      title: "Ask whether it’s worth opening",
      short: "Bloom filters",
      kind: "build",
      body: [
        "For each file, keep a [[Bloom filter]] in memory: a compact pattern of bits made from every name in that file. Asked for “ines”, it answers either **“certainly not here”** or “maybe”.",
        "At ten bits a name it says “maybe” wrongly about once in a hundred. So of 224 files without her, two get opened for nothing. With the right one that makes three reads.",
      ],
      changed: ["+ One Bloom filter per file, in memory", "~ Disk reads per load: 225 → 3"],
      aside: { kind: "tip", text: "Filters answer “is this exact key here?” They can’t help with “all players from L to M”, which still has to look into every file." },
      metrics: { lost: 0, amp: 2, reads: 3, disk: 6 },
      scene: bloom,
    },
    {
      title: "Tidy up behind the writes",
      short: "Compaction",
      kind: "build",
      body: [
        "The disk is filling with old news. Ana is in six files, and only the newest one counts. In the background, [[compaction]] takes a few sorted files, merges them like sorted decks of cards, and keeps the last version of each player.",
        "Dana deleted her account. That was saved as a marker, a [[tombstone]], and only when it meets her old rows here do they really go. All this merging rewrites each byte **about ten times** over its life.",
      ],
      changed: ["+ A background job that merges files", "~ Written per byte: 2 → 12"],
      metrics: { lost: 0, amp: 12, reads: 1, disk: 14 },
      scene: compaction,
    },
    {
      title: "Two honest designs",
      short: "Which one?",
      kind: "tradeoff",
      body: [
        "A B-tree does its work when you write. Reads are short and steady, and ranges are quick. It suits data that is read more than it changes, and it is what most relational databases use.",
        "An LSM tree **postpones** the work. It takes in writes far faster, and pays with extra files to check and a background job that must keep up. If compaction falls behind, reads slow down first, and then the engine holds back writes.",
      ],
      aside: { kind: "key", text: "PostgreSQL and MySQL’s InnoDB update pages. Cassandra, RocksDB and many stores built on it are LSM trees. The exact figures depend on row size, memory and settings." },
      metrics: { lost: 0, amp: 12, reads: 1, disk: 14 },
      scene: versus,
    },
    {
      title: "How databases write, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "First the log, so that “saved” is true. Then memory, so that it is quick. The two families differ in what happens next: overwrite the page in its place, or flush a new sorted file and merge later.",
        "Ask how your data behaves. Many small writes to scattered rows favour an LSM tree. Steady reads and ranges favour pages.",
      ],
      aside: { kind: "key", text: "Every engine trades between three costs: extra writing, extra reading and extra space. Lower one, and another goes up." },
      metrics: { lost: 0, amp: 12, reads: 1, disk: 14 },
      scene: recap,
    },
  ],
};
