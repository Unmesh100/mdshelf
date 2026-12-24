import { scene, vary } from "../../scene";
import type { Lesson, SceneNode } from "../../types";

const inside = scene({
  nodes: {
    birders: { kind: "users", at: [-0.3, 0], count: 9, label: "Birdwatchers" },
    app: { kind: "server", at: [1, 0], load: 55 },
    db: { kind: "db", at: [2, 0], sub: "2,100 GB", load: 78, tag: { text: "4 MB in every row", tone: "bad" } },
    backup: { kind: "scheduler", at: [2, 1.2], label: "Nightly backup", sub: "takes 9 hours" },
  },
  links: ["birders <> app", "app <> db", "db > backup"],
  flows: ["write 0.8: birders > app > db", "slow 0.5: db > backup"],
  note: { title: "What fills the disk", rows: [{ label: "photos", value: 99, text: "2,091 GB", tone: "bad" }, { label: "rows", value: 1, text: "9 GB", tone: "good" }] },
});

const object = (at: [number, number], label: string, sub: string): SceneNode => ({ kind: "client", icon: "page", at, label, sub });
const objects = scene({
  nodes: {
    app: { kind: "server", at: [0, 0] },
    store: { kind: "store", at: [1.3, 0], sub: "one flat list of keys" },
    o1: object([2.6, -1.1], "owl/8812.jpg", "4.1 MB"),
    o2: object([2.6, 0], "wren/8813.jpg", "3.6 MB"),
    o3: object([2.6, 1.1], "dawn/77.wav", "1.2 GB"),
  },
  links: ["app <> store", "store -- o1,o2,o3"],
  flows: ["write+res 0.6: app > store", "req+res 0.8: app > store"],
  note: { title: "All you can ask", rows: [["PUT", "key, bytes"], ["GET", "key"], ["DELETE", "key"], ["LIST", "keys starting with…"]] },
});

const split = scene({
  nodes: {
    birders: { kind: "users", at: [-0.3, 0], count: 9, label: "Birdwatchers" },
    app: { kind: "server", at: [1, 0], load: 50 },
    db: { kind: "db", at: [2.2, -1], sub: "9 GB", load: 12, tag: { text: "key: owl/8812.jpg", tone: "good" } },
    store: { kind: "store", at: [2.2, 1], sub: "2,091 GB", tag: "owl/8812.jpg" },
  },
  links: ["birders <> app", "app <> db", "app <> store"],
  flows: ["write+res 0.8: birders > app", "write 0.5: app > store", "write 0.5: app > db", "req+res 0.6: app > db"],
});

const through = vary(split, {
  nodes: {
    birders: { count: 12, sub: "40 s an upload" },
    app: { load: 97, state: "hot", tag: { text: "all 200 workers busy", tone: "bad" } },
    db: { tag: undefined },
    store: { tag: undefined },
  },
  flows: ["slow 2.6: birders > app", "slow 0.6: app > store"],
});

const direct = vary(split, {
  nodes: {
    birders: { count: 12 },
    app: { load: 18, tag: { text: "signs, never carries", tone: "good" } },
    db: { tag: undefined },
    store: { tag: undefined },
  },
  links: ["birders > store | the photo itself @y"],
  unlink: ["app > store"],
  flows: ["req+res 0.9: birders > app", "slow 1.6: birders > store", "write 0.4: app > db"],
  note: { title: "One upload", rows: ["1  “May I send a photo?”", "2  a signed URL comes back", "3  PUT the photo there", "4  the row is marked ready"] },
});

const orphans = vary(direct, {
  nodes: {
    app: { tag: undefined },
    db: { tag: { text: "8814: pending", tone: "warn" } },
    store: { tag: { text: "8809: no row", tone: "warn" } },
    sweep: { kind: "scheduler", at: [3.4, 0], label: "Nightly sweep", sub: "older than a day" },
  },
  links: ["birders > store @y", "store ~> app", "sweep > db", "sweep > store"],
  flows: ["slow 1: birders > store", "event 0.8: store > app > db", "write 0.3: sweep > db|store"],
  note: { title: "The life of a row", rows: [["pending", "link handed out"], ["ready", "file has arrived"], ["a day old", "swept away"]] },
});

const part = (at: [number, number], n: number, more: Partial<SceneNode>): SceneNode => ({ kind: "client", icon: "page", at, label: `Part ${n}`, ...more });
const multipart = scene({
  nodes: {
    laptop: { kind: "client", at: [0, 0], label: "Laptop", sub: "dawn chorus, 1.2 GB" },
    p1: part([1.4, -1.2], 119, { tag: { text: "arrived", tone: "good" } }),
    p2: part([1.4, 0], 120, { tag: { text: "wifi dropped, again", tone: "bad" } }),
    p3: part([1.4, 1.2], 121, { tag: "its turn next" }),
    store: { kind: "store", at: [2.8, 0], sub: "joins them at the end" },
  },
  links: ["laptop > p1,p2,p3", "p1 > store", "p2 ~> store", "p3 ~> store"],
  flows: ["write 1.2: laptop > p1 > store", "bad 0.8: laptop > p2", "write 0.5: laptop > p3"],
  note: { title: "150 parts of 8 MB", rows: [{ label: "done", value: 79, text: "119", tone: "good" }, { label: "resend", value: 2, text: "1", tone: "bad" }, { label: "to go", value: 20, text: "30" }] },
});

const piece = (at: [number, number], label: string, hall: string, more: Partial<SceneNode> = {}): SceneNode => ({ kind: "store", at, label, sub: hall, ...more });
const pieces = scene({
  nodes: {
    photo: { kind: "client", icon: "page", at: [0, 0], label: "owl/8812.jpg" },
    q1: piece([-1.3, 0], "Quarter 1", "hall A"),
    q2: piece([0, -1.3], "Quarter 2", "hall A"),
    q3: piece([1.3, -1.3], "Quarter 3", "hall B"),
    q4: piece([1.3, 0], "Quarter 4", "hall B"),
    c1: piece([0, 1.3], "Check 1", "hall C, on fire", { tone: "blue", state: "down" }),
    c2: piece([-1.3, 1.3], "Check 2", "hall C, on fire", { tone: "blue", state: "down" }),
  },
  links: ["photo -- q1,q2,q4", "photo -- q3 @z", "photo .. c1", "photo .. c2 @z"],
  flows: ["res 1.6: q1|q2|q3|q4 > photo"],
});

const tiers = scene({
  nodes: {
    store: { kind: "store", at: [0, 0], label: "Standard", sub: "1,080 GB, $25", tag: "the last 90 days" },
    cool: { kind: "store", at: [1.4, 0], label: "Infrequent", sub: "3,300 GB, $41", tone: "blue", tag: "up to a year" },
    cold: { kind: "store", at: [2.8, 0], label: "Archive", sub: "8,760 GB, $35", tone: "ink", tag: "older" },
  },
  links: ["store ~> cool | 90 days", "cool ~> cold | 1 year"],
  flows: ["event 0.4: store > cool", "event 0.3: cool > cold"],
  note: { title: "Per GB a month", rows: [{ label: "Standard", value: 100, text: "2.3¢", tone: "warn" }, { label: "Infrequent", value: 54, text: "1.25¢" }, { label: "Archive", value: 17, text: "0.4¢", tone: "good" }] },
});

const secret = scene({
  nodes: {
    birders: { kind: "phone", at: [-0.3, 0], label: "Member" },
    app: { kind: "server", at: [1, 0], load: 18, tag: "a link for 5 minutes" },
    db: { kind: "db", at: [2.2, -1], tag: { text: "8812: members only", tone: "good" } },
    store: { kind: "store", at: [2.2, 1], label: "Private bucket", icon: "lock" },
    stranger: { kind: "client", at: [1, 2], label: "Stranger", sub: "guesses 8812, 8813…" },
  },
  links: ["birders <> app", "app <> db", "birders <> store @y", "stranger x> store"],
  flows: ["req+res 0.7: birders > app > db", "req+res 0.9: birders > store", "bad 0.7: stranger > store !"],
});

const finished = scene({
  nodes: {
    birders: { kind: "users", at: [-0.3, 0], count: 12, label: "Birdwatchers" },
    app: { kind: "server", at: [1, 0], load: 18, sub: "checks and signs" },
    db: { kind: "db", at: [2.2, -1] },
    store: { kind: "store", at: [2.2, 1], sub: "private, in pieces" },
    cold: { kind: "store", at: [3.5, 1], label: "Archive", sub: "after a year", tone: "ink" },
    sweep: { kind: "scheduler", at: [3.4, -0.2], label: "Nightly sweep" },
  },
  links: ["birders <> app", "app <> db", "birders <> store @y", "store ~> cold", "sweep > store @z", "sweep > db"],
  flows: ["req+res 0.9: birders > app > db", "slow+res 1.2: birders > store", "event 0.3: store > cold", "write 0.25: sweep > db|store"],
});

export const objectStorage: Lesson = {
  id: "object-storage",
  title: "Files and object storage",
  summary: "Keep big files out of the database, move them without your servers, and pay less as they age.",
  minutes: 11,
  level: "beginner",
  reads: ["systems-at-scale/12-backing-up-photos"],
  metrics: [
    { key: "db", label: "Database size", unit: "GB", warn: 500, bad: 1500 },
    { key: "backup", label: "Nightly backup", unit: "min", warn: 60, bad: 240 },
    { key: "app", label: "App server load", unit: "%", warn: 65, bad: 85 },
    { key: "bill", label: "Storage a month", unit: "$", warn: 200, bad: 400 },
  ],
  goals: [
    { text: "Split a file from the facts about it", step: 3 },
    { text: "Let phones upload without passing through your servers", step: 5 },
    { text: "Send big files in parts, and clean up what is left", step: 7 },
    { text: "Understand how a photo survives a burning hall", step: 8 },
    { text: "Move old files somewhere cheaper, and keep private ones private", step: 10 },
  ],
  steps: [
    {
      title: "Half a million owls in the database",
      short: "Photos in rows",
      kind: "problem",
      body: [
        "Members of a birdwatching site post 3,000 photos a day, about 4 MB each. The photos are stored in the database, next to the species and the place. That was easy to build, and after six months it is a 2,100 GB database with **9 GB of actual data**.",
        "The nightly backup takes nine hours and is still running at breakfast. Each photo that is read pushes useful rows out of memory. And fast database disks cost around ten times what plain file storage does.",
      ],
      metrics: { db: 2100, backup: 540, app: 55, bill: 480 },
      scene: inside,
    },
    {
      title: "A place that only knows names and bytes",
      short: "Object store",
      kind: "idea",
      body: [
        "[[Object storage]] does very little, on purpose. You give it a key and some bytes, and later it gives you the bytes back for the same key. There is no search inside, and no editing of the middle: to change a file you replace it.",
        "Because it promises so little, it can spread files over thousands of cheap disks. The slash in `owl/8812.jpg` is **part of the name**. There are no real folders, only keys that start alike.",
      ],
      metrics: { db: 2100, backup: 540, app: 55, bill: 480 },
      scene: objects,
    },
    {
      title: "The file there, the facts here",
      short: "Split",
      kind: "build",
      body: [
        "Move the photos to the object store. The database keeps a small row for each: who took it, which bird, where, how big, and the **key** of the file. Such a row is called [[metadata]].",
        "Questions like “owls near Leeds last week” are answered by the database, as before. Only the last step, showing the picture, goes to the store. The database is 9 GB again and its backup takes three minutes.",
      ],
      changed: ["+ An object store for the photos", "~ Database: 2,100 GB → 9 GB", "~ Storage bill: $480 → $50 a month"],
      aside: { kind: "tip", text: "Make up the key yourself, with an id in it. Two members will both upload IMG_0001.jpg on the first day." },
      metrics: { db: 9, backup: 3, app: 50, bill: 50 },
      scene: split,
    },
    {
      title: "Every photo passes through the app",
      short: "Slow uploads",
      kind: "problem",
      body: [
        "On the day of the spring count, 20,000 photos arrive in an hour, from fields with one bar of signal. An upload takes 40 seconds, so about 222 are in progress at any moment. The app server has 200 workers.",
        "They aren’t computing anything. Each one **is stuck waiting** while bytes trickle in, and then sends the same bytes on to the store. Meanwhile nobody can load a page.",
      ],
      metrics: { db: 9, backup: 3, app: 97, bill: 50 },
      scene: through,
    },
    {
      title: "Lend the phone a ticket",
      short: "Signed URLs",
      kind: "build",
      body: [
        "The app has the right to write to the store. It can lend a sliver of that right to a phone, as a [[pre-signed URL]]: a link that allows one upload, to one key, for ten minutes. The signature is checked by the store, so nobody can alter the link.",
        "The phone asks the app for a link, which takes a few milliseconds, and sends the photo **straight to the store**. The slow part no longer touches the app server.",
      ],
      changed: ["+ Uploads go from the phone to the store", "~ App server load: 97% → 18%"],
      aside: { kind: "careful", text: "Put limits into the signature: file type, a maximum size, a short life. Otherwise your ticket pays for someone’s film collection." },
      metrics: { db: 9, backup: 3, app: 18, bill: 50 },
      scene: direct,
    },
    {
      title: "A row without a file, a file without a row",
      short: "Leftovers",
      kind: "detail",
      body: [
        "Two systems now have to agree, and no transaction covers both. A phone gets a link and then loses its battery: a row, no file. A member deletes a sighting and the second delete fails: a file, no row.",
        "So write the row first and mark it **pending**. When the file has arrived, the store sends an event and the row becomes **ready**; only ready photos are shown. Once a night, a sweep removes whatever has been left half done for more than a day.",
      ],
      changed: ["+ Rows start as pending", "+ A nightly sweep for leftovers"],
      metrics: { db: 9, backup: 3, app: 18, bill: 50 },
      scene: orphans,
    },
    {
      title: "Big files travel in parts",
      short: "Multipart",
      kind: "detail",
      body: [
        "Someone uploads a recording of the dawn chorus, 1.2 GB, over hotel wifi. At 80% the connection drops. With a single request, all of it starts again.",
        "With a [[multipart upload]] the file is cut into 150 parts of 8 MB. Each is sent, checked and confirmed on its own, a few at a time. When part 120 fails, **only part 120 is sent again**. At the end the laptop says “that’s all”, and the store joins the parts into one object.",
      ],
      aside: { kind: "careful", text: "Parts of uploads that were never finished stay in the store, invisible and billed. Set a rule that deletes them after a week." },
      metrics: { db: 9, backup: 3, app: 18, bill: 50 },
      scene: multipart,
    },
    {
      title: "How a photo survives a fire",
      short: "Durability",
      kind: "detail",
      body: [
        "Disks fail every day in a store this size, so no file lives on one. The simple way is three whole copies in three halls: 3 GB of disk per GB stored.",
        "The thrifty way is [[erasure coding]]. Cut the file into four pieces and compute two check pieces from them. **Any four of the six** can rebuild the file. It survives losing two pieces, as three copies do, on half the disk space. The price is arithmetic, and more disks busy with each read.",
      ],
      aside: { kind: "key", text: "Durability protects against broken disks. It doesn’t protect against you: a deleted file is safely deleted everywhere. Turn on versioning for that." },
      metrics: { db: 9, backup: 3, app: 18, bill: 50 },
      scene: pieces,
    },
    {
      title: "Last year’s wrens, somewhere cheaper",
      short: "Lifecycle",
      kind: "tradeoff",
      body: [
        "Three years on there are 13 TB, or $302 a month at the standard price. Yet almost everyone looks at this spring’s birds. A [[lifecycle rule]] moves photos by age: 90 days in standard, then a cheaper class, and the archive after a year. The same 13 TB now cost **$101**.",
        "Cheaper classes charge for reading instead. Some have a minimum stay, and the cheapest need minutes or hours before you see the first byte. Prices vary by provider and region, so check yours. Move what is seldom read, not merely what is old.",
      ],
      changed: ["+ Rules that move photos by age", "~ Storage bill: $302 → $101 a month"],
      metrics: { db: 35, backup: 8, app: 18, bill: 101 },
      scene: tiers,
    },
    {
      title: "Nobody may find the nest",
      short: "Private files",
      kind: "detail",
      body: [
        "A photo of a rare owl’s nest is for members only, because egg thieves use the internet too. If the store is open to the public, anyone who can guess a key can fetch the file, and `8812` follows `8811`.",
        "Keep the bucket **private**. When a member opens the page, the app checks its own rules, then signs a link for reading that lasts five minutes. Pictures that everyone may see can sit in a separate public bucket, with a CDN in front.",
      ],
      aside: { kind: "careful", text: "Phones write the GPS position into the photo itself. Strip it before you publish, or the picture gives away the nest without any help from you." },
      metrics: { db: 35, backup: 8, app: 18, bill: 101 },
      scene: secret,
    },
    {
      title: "Files, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Bytes go to the object store, facts go to the database, and the key connects them. Phones talk to the store directly with signed links that are narrow and short-lived.",
        "Large files go in parts. Old files move to cheaper classes by rule. The two sides will drift apart now and then, so mark rows pending and sweep up the leftovers.",
      ],
      aside: { kind: "key", text: "Your servers decide who may move a file. They needn’t carry it." },
      metrics: { db: 35, backup: 8, app: 18, bill: 101 },
      scene: finished,
    },
  ],
};
