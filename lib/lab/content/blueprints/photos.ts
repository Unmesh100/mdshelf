import { scene, vary } from "../../scene";
import type { Blueprint } from "../../types";

const hundred = scene({
  nodes: {
    people: { kind: "users", at: [1, 0], count: 2, label: "People", sub: "3 photos a day" },
    app: { kind: "server", at: [2, -1], label: "App server" },
    db: { kind: "db", at: [3, -1], sub: "managed", load: 2 },
    store: { kind: "store", at: [2, 0], label: "Photo store" },
  },
  links: ["people <> app @y", "app <> db", "app <> store"],
  flows: ["req+res 0.8: people > app > db", "write+res 0.5: people > app > store"],
});

const thousand = vary(hundred, {
  nodes: {
    people: { count: 4, sub: "30 photos a day" },
    cdn: { kind: "cdn", at: [1, 1], label: "Photo CDN" },
    worker: { kind: "worker", at: [2, 1], label: "Resizer", sub: "three smaller sizes" },
    db: { load: 3 },
  },
  links: ["people <> cdn", "cdn <> store @z", "app > store", "store <> worker"],
  flows: [
    "req+res 0.8: people > app > db",
    "write 0.3: people > app > store",
    "write+write 0.5: store > worker",
    "req+res 1.4: people > cdn",
    "slow+res 0.2: cdn > store",
  ],
});

const tenThousand = vary(thousand, {
  nodes: {
    people: { count: 6, sub: "300 photos a day" },
    lb: { kind: "balancer", at: [1, -1] },
    app: { label: "App servers", tag: "×2" },
    db: { sub: "with a standby", load: 12 },
  },
  links: ["people <> lb", "lb <> app", "people > store"],
  unlink: ["people > app", "app > store"],
  flows: [
    "req+res 1.1: people > lb > app > db",
    "write 0.5: people > store",
    "write+write 0.5: store > worker",
    "req+res 1.4: people > cdn",
    "slow+res 0.2: cdn > store",
  ],
});

const hundredThousand = vary(tenThousand, {
  nodes: {
    people: { count: 8, sub: "3,000 photos a day" },
    jobs: { kind: "queue", at: [3, 0], label: "Photo jobs", fill: [5, 7] },
    app: { tag: "×3" },
    worker: { label: "Photo workers", sub: "one to four" },
    cache: { kind: "cache", at: [2, -2], label: "Recent posts" },
    db: { load: 41 },
  },
  links: ["store > jobs", "jobs > worker @y", "app <> cache"],
  flows: [
    "req+res 1.4: people > lb > app > cache",
    "req+res 0.4: app > db",
    "write 0.5: people > store",
    "event 0.6: store > jobs > worker",
    "write 0.6: worker > store",
    "req+res 1.3: people > cdn",
    "slow+res 0.2: cdn > store",
  ],
});

const million = vary(hundredThousand, {
  nodes: {
    people: { count: 10, sub: "30,000 photos a day" },
    app: { tag: "×8" },
    jobs: { kind: "log", label: "Photo events", fill: [4, 7] },
    worker: { sub: "about six" },
    fan: { kind: "worker", at: [4, -1], label: "Feed workers" },
    feeds: { kind: "cache", at: [3, -2], label: "Ready-made feeds" },
    db: { load: 38 },
  },
  links: ["jobs > fan @z", "fan > feeds @y", "app <> feeds @z"],
  flows: [
    "req+res 1.2: people > lb > app > feeds",
    "req+res 0.7: app > cache",
    "req+res 0.2: app > db",
    "write 0.4: people > store",
    "event 0.5: store > jobs > worker|fan",
    "write 0.4: worker > store",
    "write 1: fan > feeds",
    "req+res 1: people > cdn",
    "slow+res 0.2: cdn > store",
  ],
});

const tenMillion = vary(million, {
  nodes: {
    people: { count: 12, sub: "300,000 photos a day" },
    app: { tag: "×50" },
    store: { sub: "older ones cheaper" },
    cache: { label: "Recent and famous" },
    worker: { sub: "about sixty" },
    check: { kind: "model", at: [2, 2], label: "Photo check" },
    db: { sub: "16 shards", load: 35 },
  },
  links: ["worker <> check"],
  flows: [
    "req+res 1.2: people > lb > app > feeds",
    "req+res 0.8: app > cache",
    "req+res 0.2: app > db",
    "write 0.4: people > store",
    "event 0.5: store > jobs > worker|fan",
    "req+res 0.4: worker > check",
    "write 0.3: worker > store",
    "write 1: fan > feeds",
    "req+res 1: people > cdn",
    "slow+res 0.2: cdn > store",
  ],
});

export const photos: Blueprint = {
  id: "photos",
  title: "A photo-sharing app",
  blurb: "Heavy files, tiny facts about them, and a feed that everybody opens far more often than anyone posts.",
  example: "for people who photograph old doors",
  icon: "grid",
  tone: "ochre",
  traits: ["Many looks, few posts", "Heavy files, light facts", "Sunday evening bursts", "Followers set the workload"],
  unit: "users",
  gauges: [
    { key: "rps", label: "Peak requests", unit: "/s" },
    { key: "p95", label: "Feed p95", unit: "ms", warn: 300, bad: 800 },
    { key: "kept", label: "Kept after a year" },
    { key: "cost", label: "Monthly cost", unit: "$" },
  ],
  parts: {
    people: {
      name: "People",
      what: "They open the app several times a day and post a photo every week or two. On a quiet Tuesday they are easy to serve. On Sunday evening they all come home with pictures.",
      see: "estimation/4",
    },
    cdn: {
      name: "Photo CDN",
      what: "Keeps copies of the small photos in cities near the people looking at them. When it hasn’t got one, it fetches it from the store once and remembers it.",
      see: "cdn/4",
    },
    lb: {
      name: "Load balancer",
      what: "One address for all app servers. It checks which of them are healthy and shares the requests among those.",
      see: "load-balancing/4",
    },
    app: {
      name: "App servers",
      what: "They handle everything that is text: profiles, follows, likes, and which photos belong in a feed. From 10,000 users on, no photo passes through them.",
      see: "object-storage/4",
    },
    store: {
      name: "Photo store",
      what: "An object store holding every original and its smaller versions. It knows names and bytes, nothing else. It keeps several copies on different disks, so you don’t have to.",
      see: "object-storage/2",
    },
    db: {
      name: "Database",
      what: "Who posted what, when, and where the file lies; who follows whom; who liked it. Half a kilobyte or so for a photo of five megabytes. From 10,000 users on, a standby in another building follows every change.",
      see: "object-storage/3",
    },
    worker: {
      name: "Photo workers",
      what: "They make the smaller versions of each new photo and put them back in the store. The work is slow and heavy on the processor, so it never runs on the servers that answer people.",
      see: "queues/2",
    },
    jobs: {
      name: "Photo jobs, later events",
      what: "The store announces each new photo here. At first it is a queue: one worker takes a note and it is gone. Once several kinds of workers need the same news it becomes an event log, which each of them reads for itself.",
      see: "event-logs/10",
    },
    cache: {
      name: "Recent posts",
      what: "Texts, names, photo links and like counts of recent posts, held in memory. Most of what is shown today was posted this week, so a small cache answers most questions.",
      see: "caching/2",
    },
    fan: {
      name: "Feed workers",
      what: "For each new photo they look up who follows the photographer and add its number to those people’s feeds.",
      see: "news-feed/4",
    },
    feeds: {
      name: "Ready-made feeds",
      what: "One list of photo numbers for each person, newest first, at most 500 long. It can be lost without harm, because it can always be built again from follows and posts.",
      see: "news-feed/5",
    },
    check: {
      name: "Photo check",
      what: "A model that looks at each new photo before others can. Clear cases are decided at once, doubtful ones go to a person, and that person’s answer helps to train the next version.",
      see: "object-storage/6",
    },
  },
  stages: [
    {
      mark: "100",
      title: "One server, photos on the side",
      story: [
        "A hundred people share pictures of old doors, about three new ones a day. One server and a managed database are plenty. The feed is a single query: the latest photos by the people you follow.",
        "Do one thing properly from the first day: **photos go into an object store**. Moving them out of a database later costs you a weekend.",
      ],
      adds: [
        { part: "app", name: "One server", why: "Sign-in, posting, following and the feed in one small program. Uploads may pass through it for now.", see: "scaling/9" },
        { part: "db", name: "A managed database", why: "Holds the facts about each photo and the name of its file. Backups are included, and they stay small because the photos aren’t in them.", see: "object-storage/3" },
        { part: "store", why: "Costs cents at this size, never fills up, and keeps several copies of each photo without your help.", see: "object-storage/2" },
      ],
      notYet: [
        { name: "A second server", why: "A hundred friendly people will forgive ten minutes of downtime." },
        { name: "Ready-made feeds", why: "The query takes a few milliseconds. There is nothing to prepare in advance." },
      ],
      grow: ["Opening the feed on a phone moves more than 10 MB", "Photos need over two seconds to appear on a mobile connection"],
      also: [{ text: "Keep the store closed to the public, and let the app decide who may see which photo.", see: "object-storage/10" }],
      values: { rps: 0.1, p95: 90, kept: "5.5 GB", cost: 30 },
      scene: hundred,
    },
    {
      mark: "1K",
      title: "Stop sending the originals",
      story: [
        "A photo straight from a phone weighs four megabytes, and the feed shows twenty of them. That is **80 MB** each time somebody has a look around, and on a phone screen a copy of 150 KB looks the same.",
        "So make small copies once, when the photo arrives, and serve those from somewhere near the person looking.",
      ],
      adds: [
        { part: "worker", name: "A resizer", why: "Makes three smaller sizes a few seconds after a photo arrives. A full feed goes from 80 MB to 3.", see: "queues/2" },
        { part: "cdn", why: "Carries nearly all of the traffic from now on. A photo never changes under its name, so a copy may be kept for a year.", see: "cdn/8" },
      ],
      notYet: [
        { name: "A queue", why: "For thirty photos a day, a background task will do, with a nightly check for photos it missed." },
        { name: "Video", why: "One minute weighs as much as twenty photos, and needs converting for every kind of player. Wait until people ask, and keep asking." },
      ],
      grow: ["Slow uploads hold more than half of the server’s threads", "A restart in the evening breaks off uploads, and people write to you about it", "Losing the last day of posts would lose you users"],
      also: [
        { text: "Save the post as “pending” until its file has arrived, and sweep up the ones that never came.", see: "object-storage/6" },
        { text: "Page through the feed with “older than this photo”, never with page numbers.", see: "news-feed/10" },
      ],
      values: { rps: 1.4, p95: 90, kept: "55 GB", cost: 90 },
      scene: thousand,
    },
    {
      mark: "10K",
      title: "Uploads skip the server",
      story: [
        "Photos are posted from trains and basements with one bar of signal. Such an upload can take a minute, and all that time it occupies a thread of your server that does nothing but wait.",
        "So the phone sends the file **straight to the store**. What is left for the servers is small and quick. Two of them are enough, and one may fail.",
      ],
      adds: [
        { part: "store", name: "Uploads straight to the store", why: "The app gives the phone a link that is good for one file and ten minutes. The slow part no longer passes through your code.", see: "object-storage/5" },
        { part: "lb", name: "A balancer and a second server", why: "Either server can do all the work, so one can break, or be updated, while people go on scrolling.", see: "load-balancing/2" },
        { part: "db", name: "A standby for the database", why: "The store looks after the photos by itself. The facts about them get a second copy in another building, ready to take over.", see: "failover/4" },
      ],
      notYet: [
        { name: "A cache", why: "With the right index the feed query takes 30 ms, and the database is at 12%." },
        { name: "Smaller services", why: "Posting, following and liking use the same tables. Splitting them would only add calls between them." },
      ],
      grow: ["The feed takes over 300 ms for people who follow hundreds of others", "On Sundays, new photos wait more than a minute for their small copies", "The database passes 60% in the evening"],
      also: [
        { text: "Index posts by person and then by time. The feed asks for both.", see: "indexes/6" },
        { text: "Keep sign-ins in the database, where both servers can read them.", see: "stateless/4" },
      ],
      values: { rps: 14, p95: 130, kept: "550 GB", cost: 500 },
      scene: tenThousand,
    },
    {
      mark: "100K",
      title: "Everybody posts on Sunday",
      story: [
        "Three thousand photos a day sounds calm. But people walk around at the weekend and post on Sunday evening, **six hundred in one hour**, while everyone else is scrolling.",
        "Two remedies for two kinds of crowd. Work that can wait goes into a queue. Answers that are asked for again and again stay in memory.",
      ],
      adds: [
        { part: "jobs", why: "Each new photo leaves a note. When hundreds arrive at once, the notes wait their turn, and none is lost if a worker stops halfway.", see: "queues/8" },
        { part: "worker", name: "As many workers as needed", why: "Their number follows the age of the oldest note: four on Sunday evening, one on Tuesday morning.", see: "queues/9" },
        { part: "cache", why: "The newest posts, names and like counts. Nine lookups in ten stop here, which leaves the database one short question per feed.", see: "caching/2" },
      ],
      notYet: [
        { name: "Ready-made feeds", why: "Feeds are opened 14 times a second at the peak. Asking for each one is still cheaper than preparing them all." },
        { name: "Sharding", why: "A year brings a million posts. One database holds that many times over." },
      ],
      grow: ["Opening a feed takes over 300 ms in the evening", "Feeds cause more than half of all lookups", "People report more than a hundred photos a day"],
      also: [
        { text: "Check for deleted photos and blocked people when a feed is shown.", see: "news-feed/11" },
        { text: "Delete the cached post when its text or its visibility changes.", see: "caching/5" },
      ],
      values: { rps: 140, p95: 210, kept: "5.5 TB", cost: 2900 },
      scene: hundredThousand,
    },
    {
      mark: "1M",
      title: "Feeds made in advance",
      story: [
        "In the evening feeds are opened 140 times a second, and each one asks for the latest photos of a hundred people. That makes **14,000 lookups a second**. New photos are rare beside it: fewer than two a second.",
        "So turn the work around. When a photo is posted, add it to the feeds of those who follow. Opening a feed is now one look at a list.",
      ],
      adds: [
        { part: "feeds", why: "A list of photo numbers for each person, in memory. Take the first twenty, fetch their details in one go, and the screen is complete.", see: "news-feed/5" },
        { part: "fan", why: "They add each new photo to about a hundred lists. That is some 170 small writes a second in place of 14,000 reads.", see: "news-feed/4" },
        { part: "jobs", name: "The queue becomes an event log", why: "Two kinds of workers now need to hear of every photo. In a log each keeps its own place, and nobody takes a note away from the other.", see: "event-logs/3" },
      ],
      notYet: [
        { name: "Ranking", why: "Newest first is cheap and easy to explain. A ranked feed needs people to look after it." },
        { name: "A second region", why: "The photos already come from nearby. All that travels far is a few kilobytes of text." },
      ],
      grow: ["One account has 100,000 followers, and its photos take over a minute to reach them all", "Posts, follows and likes bring the primary past 70%", "More photos are reported each day than one person can look at"],
      also: [
        { text: "Prepare feeds only for people who were here in the last two weeks.", see: "news-feed/8" },
        { text: "Have an outside service check new photos, and decide what happens when it doesn’t answer.", see: "retries/8" },
      ],
      values: { rps: 1400, p95: 70, kept: "55 TB", cost: 17000 },
      scene: million,
    },
    {
      mark: "10M",
      title: "Shards, stars and old photos",
      story: [
        "Three hundred thousand photos a day, and half a petabyte after a year. The likes no longer fit through one database. A star with **two million followers** would keep the feed workers busy for minutes. And nobody can look at every photo by hand.",
        "Each of these gets its own answer. The shape of the system stays as it was.",
      ],
      adds: [
        { part: "db", name: "Posts split by person", why: "Sixteen shards, chosen by whose photo it is, so a profile is read from one place. Each shard has its own standby.", see: "sharding/3" },
        { part: "cache", name: "Big accounts are fetched", why: "Above 100,000 followers a photo is delivered to no one. It waits here, and is mixed in when somebody opens their feed.", see: "news-feed/7" },
        { part: "check", why: "A new photo stays pending until it has been looked at. An outside service did this so far. At this volume a model of your own is cheaper, and it learns from your reports.", see: "object-storage/6" },
        { part: "store", name: "Old originals, cheaper shelf", why: "The small copies stay at hand. Originals older than 90 days are hardly ever opened, so a rule moves them to a cheaper class.", see: "object-storage/9" },
      ],
      notYet: [
        { name: "Your own disks", why: "Renting half a petabyte costs around $10,000 a month. The people to run it yourself would cost more." },
        { name: "Regions that all take posts", why: "One home for the facts and photos at the edge is far simpler. Wait until distance or a law forces you." },
      ],
      grow: ["A law, or a distant crowd, asks for data to stay in its region: give every person a home region", "Video takes the same path at twenty times the weight, and needs its own workers", "People follow more than they can scroll through, and ranking begins to pay"],
      also: [
        { text: "Split the like counter of a very popular photo into several, and add them up.", see: "sharding/7" },
        { text: "Put a shield between the CDN and the store, so each photo is fetched once and not once per city.", see: "cdn/6" },
        { text: "Give each photo a number that sorts by time, and make it on the spot with no shared counter.", see: "unique-ids/7" },
      ],
      values: { rps: 14000, p95: 80, kept: "550 TB", cost: 125000 },
      scene: tenMillion,
    },
  ],
  assumes:
    "three users in ten come by each day, make 80 requests (pictures not counted) and post a photo every ten days. A photo weighs 5 MB in all its sizes. The busiest hour runs at five times the average.",
  reads: ["systems-at-scale/12-backing-up-photos", "systems-at-scale/04-caching-with-care"],
};
