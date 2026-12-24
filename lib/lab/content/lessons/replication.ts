import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const alone = scene({
  nodes: {
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers", sub: "Saturday, 7 a.m." },
    app: { kind: "server", at: [1, 0], label: "Trail site", load: 44 },
    primary: { kind: "db", at: [2, 0], load: 93, state: "hot", tag: { text: "the only copy", tone: "bad" } },
  },
  links: ["walkers <> app", "app <> primary | 38 ms"],
  flows: ["req+res 1.6: walkers > app", "slow+res 2: app > primary", "write 0.2: app > primary"],
});

const trio = scene({
  nodes: {
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers" },
    app: { kind: "server", at: [1, 0], label: "Trail site" },
    r1: { kind: "db", at: [2.2, -1.1], label: "Replica 1", load: 51 },
    primary: { kind: "db", at: [2.2, 0], label: "Primary", load: 14, tag: { text: "writes only", tone: "good" } },
    r2: { kind: "db", at: [2.2, 1.1], label: "Replica 2", load: 51 },
  },
  links: ["walkers <> app", "app > primary", "app <> r1", "app <> r2", "primary ~> r1", "primary ~> r2"],
  flows: ["req+res 1.4: walkers > app", "write 0.3: app > primary", "req+res 2: app > r1|r2", "event 0.4: primary > r1", "event 0.4: primary > r2"],
});

const stream = scene({
  nodes: {
    primary: { kind: "db", at: [2.2, 0], label: "Primary", sub: "has written 80,424" },
    log: { kind: "log", at: [3.4, 0], fill: [8, 9], label: "Replication log", sub: "every change, in order" },
    r1: { kind: "db", at: [2.2, -1.1], label: "Replica 1", sub: "has applied 80,412", tag: { text: "0.04 s behind", tone: "good" } },
    r2: { kind: "db", at: [2.2, 1.1], label: "Replica 2", sub: "has applied 80,409", tag: { text: "0.05 s behind", tone: "good" } },
  },
  links: ["primary > log", "log ~> r1 @y", "log ~> r2 @y"],
  flows: ["write 1.2: primary > log", "event 1.2: log > r1", "event 1.2: log > r2"],
  note: { title: "The last few entries", rows: [["80,421", "report on Black Rock"], ["80,422", "photo for report 7"], ["80,423", "ford at Mill: closed"], ["80,424", "report on High Tor"]] },
});

const lag = scene({
  nodes: {
    mira: { kind: "phone", at: [0, 0], label: "Mira", tag: { text: "“where’s my report?”", tone: "bad" } },
    app: { kind: "server", at: [1, 0], label: "Trail site" },
    r1: { kind: "db", at: [2.2, -1.1], label: "Replica 1", load: 51 },
    primary: { kind: "db", at: [2.2, 0], label: "Primary", load: 14, tag: { text: "has the report", tone: "good" } },
    r2: { kind: "db", at: [2.2, 1.1], label: "Replica 2", load: 88, tag: { text: "1.8 s behind", tone: "bad" } },
  },
  links: ["mira <> app", "app > primary | 1 save", "app <> r1", "app <> r2 | 2 reload", "primary ~> r1", "primary ~> r2"],
  flows: ["write 0.4: mira > app > primary", "req+bad 0.6: app > r2", "event 0.6: primary > r1", "slow 0.3: primary > r2"],
  note: { title: "Two seconds, slowly", rows: [["0.0 s", "saved on the primary"], ["0.2 s", "her page reloads"], ["0.2 s", "replica 2: no report"], ["1.8 s", "replica 2: report"]] },
});

const ownWrites = vary(lag, {
  nodes: {
    mira: { tag: { text: "sees her report", tone: "good" } },
    walkers: { kind: "users", at: [0, 1.1], count: 6, label: "Everyone else" },
    primary: { load: 18, tag: { text: "+ readers who just wrote", tone: "plain" } },
    r2: { load: 51, tag: undefined },
  },
  links: ["walkers <> app @x", "app <> primary", "app <> r2"],
  flows: ["req+res 0.6: mira > app > primary", "req+res 1: walkers > app", "req+res 1.6: app > r1|r2", "event 0.4: primary > r1", "event 0.4: primary > r2"],
  note: { title: "Who reads where", rows: [["saved in last 10 s", "primary"], ["everyone else", "a replica"]] },
});

const dead = vary(trio, {
  nodes: {
    primary: { state: "down", load: undefined, tag: { text: "disk failure, 09:14", tone: "bad" } },
    r1: { tag: undefined },
  },
  links: ["app x> primary", "primary .. r1", "primary .. r2"],
  flows: ["req+res 1.4: walkers > app", "req+res 2: app > r1|r2", "bad 0.6: app > primary !"],
});

const promoted = scene({
  nodes: {
    walkers: { kind: "users", at: [0, 0], count: 9, label: "Walkers" },
    app: { kind: "server", at: [1, 0], label: "Trail site" },
    r1: { kind: "db", at: [2.2, -1.1], label: "New primary", sub: "was replica 1", load: 54, tag: { text: "furthest ahead", tone: "good" } },
    r2: { kind: "db", at: [2.2, 1.1], label: "Replica 2", sub: "now follows replica 1", load: 52 },
    primary: { kind: "db", at: [3.4, 0], label: "Old primary", state: "down" },
  },
  links: ["walkers <> app", "app <> r1", "app <> r2", "r1 ~> r2"],
  flows: ["req+res 1.4: walkers > app", "write 0.4: app > r1", "req+res 2: app > r1|r2", "event 0.5: r1 > r2"],
  note: { title: "Forty seconds without writes", rows: [["10 s", "three checks missed"], ["5 s", "compare positions"], ["10 s", "promote replica 1"], ["15 s", "point the app at it"]] },
});

const lost = vary(promoted, {
  nodes: {
    primary: { state: "off", sub: "back on, out of touch", tag: { text: "12 reports only here", tone: "bad" } },
    r1: { tag: { text: "never got them", tone: "warn" }, sub: undefined },
    r2: { sub: undefined },
  },
  links: ["primary x> r1 @y"],
  flows: ["req+res 1.4: walkers > app", "write 0.4: app > r1", "req+res 2: app > r1|r2", "bad 0.5: primary > r1 !"],
  note: { title: "Where each copy stopped", rows: [["old primary", "80,424"], ["replica 1", "80,412"], ["told “saved”, now gone", "12"]] },
});

const sync = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "Trail site" },
    north: { kind: "zone", at: [2.6, -1.3], size: [1.2, 1.1], label: "Building B" },
    here: { kind: "zone", at: [1.2, 0], size: [1.1, 1.2], label: "Building A" },
    south: { kind: "zone", at: [2.6, 1.3], size: [1.2, 1.1], label: "Building C" },
    primary: { kind: "db", at: [1.2, 0], label: "Primary", tag: { text: "waits for one copy", tone: "warn" } },
    r1: { kind: "db", at: [2.6, -1.3], label: "Replica 1", tag: { text: "“got it” in 2 ms", tone: "good" } },
    r2: { kind: "db", at: [2.6, 1.3], label: "Replica 2", tag: { text: "“got it” a bit later" } },
  },
  links: ["app <> primary", "primary <> r1", "primary <~> r2"],
  flows: ["write+res 1: app > primary", "write+res 1.2: primary > r1", "event 0.7: primary > r2"],
});

const mistake = scene({
  nodes: {
    admin: { kind: "client", at: [0, 0], label: "Tired admin", tag: { text: "DELETE FROM reports", tone: "bad" } },
    primary: { kind: "db", at: [1.1, 0], label: "Primary", sub: "0 reports", state: "hot" },
    r1: { kind: "db", at: [2.2, -1.1], label: "Replica 1", sub: "0 reports", state: "hot" },
    r2: { kind: "db", at: [2.2, 1.1], label: "Replica 2", sub: "0 reports", state: "hot" },
    backup: { kind: "store", at: [3.3, 0], label: "Backups", sub: "nightly, plus the log", tag: { text: "2.1 million reports", tone: "good" } },
  },
  links: ["admin > primary", "primary ~> r1", "primary ~> r2", "backup ~> primary | restore"],
  flows: ["bad 0.6: admin > primary", "bad 1.6: primary > r1|r2", "event 0.4: backup > primary"],
});

const recap = vary(trio, {
  nodes: {
    primary: { tag: { text: "all writes", tone: "plain" }, load: 18 },
    r1: { sub: "confirms each write", tag: { text: "reads, first in line", tone: "good" } },
    r2: { sub: "a moment behind", tag: undefined },
    backup: { kind: "store", at: [3.4, 0], label: "Backups", sub: "for mistakes" },
  },
  links: ["primary <> r1", "primary ~> backup"],
  flows: ["req+res 1.4: walkers > app", "write 0.3: app > primary", "req+res 1.8: app > r1|r2", "write+res 0.4: primary > r1", "event 0.4: primary > r2"],
});

export const replication: Lesson = {
  id: "replication",
  title: "Replication",
  summary: "Keep live copies of a database to share the reading and survive a dead disk, and learn what they cost.",
  minutes: 11,
  level: "intermediate",
  reads: ["systems-at-scale/06-splitting-and-copying"],
  metrics: [
    { key: "load", label: "Primary load", unit: "%", warn: 65, bad: 85 },
    { key: "write", label: "Time to save", unit: "ms", warn: 15, bad: 30 },
    { key: "lag", label: "Slowest replica", unit: "s", warn: 0.5, bad: 1 },
    { key: "risk", label: "Saves at risk", warn: 1, bad: 10 },
  ],
  goals: [
    { text: "Share reads between a primary and its replicas", step: 2 },
    { text: "Let people see what they have just written", step: 5 },
    { text: "Promote a replica, and count what was lost", step: 8 },
    { text: "Choose between waiting for a copy and not waiting", step: 9 },
  ],
  steps: [
    {
      title: "Saturday morning on one database",
      short: "One copy",
      kind: "problem",
      body: [
        "Walkers check a trail site before they set out: is the ford passable, has the snow gone? On Saturday at seven that is 9,000 reads a second, against 300 writes, all on one database at **93% load**.",
        "There is a second worry. If that disk dies, the newest copy of anything is last night’s backup, and every report since then is gone.",
      ],
      metrics: { load: 93, write: 38, lag: "–", risk: "a day’s" },
      scene: alone,
    },
    {
      title: "One takes writes, the others follow",
      short: "Replicas",
      kind: "build",
      body: [
        "Add two more machines with a full copy each. The [[primary]] accepts every write and passes the changes on. Each [[read replica]] applies them and answers reads.",
        "All writes going through one place keeps the order of things clear. The reads are split in two, and the primary has little to do but save reports. For more reading, add another replica.",
      ],
      changed: ["+ Two read replicas", "~ Primary load: 93% → 14%", "~ Time to save: 38 ms → 4 ms"],
      metrics: { load: 14, write: 4, lag: 0.05, risk: 12 },
      scene: trio,
    },
    {
      title: "What travels between them",
      short: "The log",
      kind: "detail",
      body: [
        "The primary writes every change to a numbered [[replication log]]. A replica asks for everything after the last number it has, and applies it **in the same order**. If it was switched off for an hour, it carries on from there.",
        "The primary doesn’t wait for any of this. That is [[asynchronous replication]], the usual default. Normally a replica is a few hundredths of a second behind.",
      ],
      aside: { kind: "tip", text: "To add a replica, start from a backup and play the log from that backup’s number. The primary keeps working throughout." },
      metrics: { load: 14, write: 4, lag: 0.05, risk: 12 },
      scene: stream,
    },
    {
      title: "Mira’s report disappears",
      short: "Lag",
      kind: "problem",
      body: [
        "Mira writes that the ford is flooded and taps save. The page reloads, and her report isn’t there. She writes it again.",
        "Nothing was lost. The save went to the primary, the reload went to replica 2, and replica 2 was busy with a long statistics query and **1.8 seconds behind**. This [[replication lag]] is harmless for most readers, and baffling for the one who has just written.",
      ],
      metrics: { load: 14, write: 4, lag: 1.8, risk: 12 },
      scene: lag,
    },
    {
      title: "Show people their own writes",
      short: "Own writes",
      kind: "build",
      body: [
        "For ten seconds after somebody saves, send **their** reads to the primary. Everyone else keeps reading from the replicas. This promise is called [[read-your-writes]], and it costs the primary four points of load.",
        "Give each reader a fixed replica as well. If one page comes from a fresh copy and the next from an older one, reports appear and vanish again.",
      ],
      changed: ["~ Recent writers read from the primary", "~ Others stay with one replica"],
      aside: { kind: "tip", text: "A more exact version: remember the log number of the save, and use any replica that has got at least that far." },
      metrics: { load: 18, write: 4, lag: 0.05, risk: 12 },
      scene: ownWrites,
    },
    {
      title: "09:14, the primary’s disk fails",
      short: "Primary down",
      kind: "problem",
      body: [
        "Reading goes on as if nothing had happened, because both replicas have everything they need. Saving doesn’t. No replica accepts writes, and each new report ends in an error.",
        "The copies are there, but none of them **knows it should take over**. Somebody, or some program, has to decide.",
      ],
      metrics: { load: "–", write: "fails", lag: "–", risk: 12 },
      scene: dead,
    },
    {
      title: "Promote a replica",
      short: "Promotion",
      kind: "build",
      body: [
        "Pick the replica whose log number is highest, stop it following, and let it accept writes. That is a [[promotion]]. The other replica is told to follow the new primary, and the app is told where to send its saves.",
        "With two machines left, the new primary has to serve half the reads too, at 54% load. Had both been running at 80%, **one failure would have become two**.",
      ],
      changed: ["~ Replica 1 becomes the primary", "- The old primary, taken out of service"],
      metrics: { load: 54, write: 5, lag: 0.04, risk: 12 },
      scene: promoted,
    },
    {
      title: "Twelve reports that never left",
      short: "Lost writes",
      kind: "problem",
      body: [
        "Replica 1 was 0.04 seconds behind when the disk failed. At 300 saves a second, that makes **twelve reports** the old primary had confirmed and not yet sent. Their authors saw “saved”.",
        "When the old machine comes back, it still has them, on a version of history nobody else shares. It can’t rejoin as it is. Copy out the twelve if they matter, then rebuild it as a replica.",
      ],
      aside: { kind: "careful", text: "Worse is an old primary that never noticed it was replaced and goes on accepting saves. Shut it out before promoting anything." },
      metrics: { load: 54, write: 5, lag: 0.04, risk: 12 },
      scene: lost,
    },
    {
      title: "Wait for one more copy",
      short: "Synchronous",
      kind: "tradeoff",
      body: [
        "With three machines again, the team changes one setting: a save counts only when the primary **and one replica** have it. This is [[synchronous replication]]. Losing any one machine then loses nothing that was confirmed, and saving takes 6 ms instead of 4.",
        "The price rises with distance, to 80 ms or so across an ocean. And if no replica answers, saving stops. So let either of two confirm, never one particular machine.",
      ],
      changed: ["~ Each save waits for one replica", "~ Saves at risk: 12 → 0"],
      metrics: { load: 18, write: 6, lag: 0.05, risk: 0 },
      scene: sync,
    },
    {
      title: "Two things copies don’t give you",
      short: "The limits",
      kind: "tradeoff",
      body: [
        "Replicas copy mistakes. One `DELETE` without a condition reaches all three machines in a fraction of a second. Only a **[[backup]]** still has yesterday’s reports, and the saved log can replay the day up to a minute before the accident.",
        "They don’t add room for writing either. Each replica repeats every write, so a hundred of them can save no more reports than one machine.",
      ],
      aside: { kind: "careful", text: "A backup nobody has restored is a hope. Practise it, and time it, before you need it." },
      metrics: { load: 18, write: 6, lag: 0.05, risk: 0 },
      scene: mistake,
    },
    {
      title: "Replication, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "One primary takes the writes, and replicas follow its log and share the reads. They run slightly late, so look after people who have just written something.",
        "When the primary dies, promote the replica that is furthest ahead. Decide in advance whether a save waits for a second copy: that is the choice between a few milliseconds and a few lost writes.",
      ],
      aside: { kind: "key", text: "Replicas are for reads and for failures. Backups are for mistakes. More writes than one machine can take is a job for sharding." },
      metrics: { load: 18, write: 6, lag: 0.05, risk: 0 },
      scene: recap,
    },
  ],
};
