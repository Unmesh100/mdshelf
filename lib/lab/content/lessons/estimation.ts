import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const blank = scene({
  nodes: {
    birders: { kind: "users", at: [0, 0], count: 9, label: "Birdwatchers", sub: "2 million a day" },
    app: { kind: "server", at: [1.4, 0], label: "App servers", state: "ghost", tag: { text: "how many?", tone: "warn" } },
    db: { kind: "db", at: [2.8, 0], label: "Sightings", state: "ghost", tag: { text: "how big?", tone: "warn" } },
    photos: { kind: "store", at: [1.4, -1.4], label: "Photos", state: "ghost", tag: { text: "how big?", tone: "warn" } },
  },
  links: ["birders .. app", "app .. db", "app .. photos"],
  flows: [],
});

const people = scene({
  nodes: {
    birders: { kind: "users", at: [0, 0], count: 9, label: "Birdwatchers", sub: "2 million a day" },
    look: { kind: "client", at: [1.5, -0.8], label: "Look at sightings", sub: "25 views each", tag: "50 million views a day" },
    post: { kind: "phone", at: [1.5, 0.8], label: "Log a sighting", sub: "one every two days", tag: "1 million a day" },
  },
  links: ["birders > look,post"],
  flows: ["req 3: birders > look", "write 0.3: birders > post"],
});

const day = vary(blank, {
  nodes: {
    app: { tag: "500 views a second" },
    db: { tag: "10 new rows a second" },
    photos: { tag: "10 uploads a second" },
  },
  links: ["birders > app", "app > db", "app > photos"],
  flows: ["req 2.4: birders > app", "write 0.4: app > db", "write 0.4: app > photos"],
  note: { title: "A day in round numbers", rows: [["real day", "86,400 s"], ["our day", "100,000 s"], ["50 M views", "500/s"], ["1 M sightings", "10/s"]] },
});

const dawn = vary(blank, {
  nodes: {
    birders: { count: 12, sub: "most are up at dawn" },
    app: { tag: { text: "2,500 views a second", tone: "bad" }, state: "hot" },
    db: { tag: "50 new rows a second" },
    photos: null,
  },
  links: ["birders > app", "app > db"],
  flows: ["req 4: birders > app", "write 0.8: app > db"],
  note: {
    title: "Views a second, by hour",
    rows: [
      { label: "03:00", value: 4, text: "100" },
      { label: "07:00", value: 100, text: "2,500", tone: "bad" },
      { label: "13:00", value: 14, text: "350" },
      { label: "19:00", value: 28, text: "700" },
      { label: "all day", value: 20, text: "500", tone: "good" },
    ],
  },
});

const rows = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "App servers", state: "ghost" },
    db: { kind: "db", at: [1.4, 0], label: "Sightings", tag: { text: "180 GB a year", tone: "good" } },
    disk: { kind: "store", at: [2.8, 0], label: "One ordinary disk", sub: "2 TB", tag: "11 years’ worth" },
  },
  links: ["app > db", "db -- disk"],
  flows: ["write 0.8: app > db"],
  note: {
    title: "One sighting",
    rows: [["who, when, where", "60 bytes"], ["species, count", "20 bytes"], ["notes", "300 bytes"], ["indexes, slack", "120 bytes"], ["say", "500 bytes"]],
  },
});

const pictures = vary(blank, {
  nodes: {
    app: { tag: undefined },
    db: { state: undefined, tag: { text: "180 GB a year", tone: "good" } },
    photos: { state: undefined, tag: { text: "730 TB a year", tone: "bad" } },
  },
  links: ["birders > app", "app > db", "app > photos"],
  flows: ["write 1.2: birders > app", "event 0.3: app > db", "write 1.2: app > photos"],
  note: { title: "One photo a sighting", rows: [["one photo", "2 MB"], ["one day", "2 TB"], ["one year", "730 TB"], ["against the rows", "4,000×"]] },
});

const pipe = scene({
  nodes: {
    birders: { kind: "users", at: [0, 0], count: 12, label: "Birdwatchers" },
    cdn: { kind: "cdn", at: [1.4, 0], label: "CDN", tag: { text: "4 Gbit/s at dawn", tone: "warn" } },
    photos: { kind: "store", at: [1.4, -1.4], label: "Photos" },
    app: { kind: "server", at: [0, 1.4], label: "App servers", state: "ghost", sub: "text only" },
    db: { kind: "db", at: [1.4, 1.4], label: "Sightings" },
  },
  links: ["birders <> cdn", "cdn ~> photos", "birders <> app", "app -- db"],
  flows: ["req+res 3: birders > cdn", "req+res 0.2: cdn > photos", "req+res 0.6: birders > app"],
  note: { title: "200 KB of thumbnails a view", rows: [["one day", "10 TB"], ["average", "100 MB/s"], ["in bits", "0.8 Gbit/s"], ["at dawn, ×5", "4 Gbit/s"]] },
});

const servers = scene({
  nodes: {
    birders: { kind: "users", at: [0, 0], count: 12, label: "Birdwatchers", sub: "2,500 views a second" },
    app: { kind: "server", at: [1.5, -1.3], label: "App server 1", load: 56 },
    app2: { kind: "server", at: [1.5, 0], label: "App servers 2–9", load: 56 },
    spare: { kind: "server", at: [1.5, 1.3], label: "App server 10", sub: "in case one fails", state: "off" },
    db: { kind: "db", at: [3, 0], label: "Sightings", load: 30 },
  },
  links: ["birders > app,app2", "birders .. spare", "app > db", "app2 > db", "spare .. db"],
  flows: ["req 0.5: birders > app", "req 3: birders > app2", "req 0.3: app > db", "req 1.5: app2 > db"],
  note: { title: "From load to machines", rows: [["one, flat out", "500/s"], ["one, at 60%", "300/s"], ["2,500 ÷ 300", "8.3, so 9"], ["one may fail", "10"]] },
});

const backwards = scene({
  nodes: {
    birders: { kind: "users", at: [0, 0], count: 1, label: "One birdwatcher", sub: "for one year" },
    photos: { kind: "store", at: [1.5, -0.8], label: "Their photos", sub: "365 MB", tag: { text: "about 180 pictures", tone: "good" } },
    db: { kind: "db", at: [1.5, 0.8], label: "Their sightings", sub: "90 KB", tag: { text: "about 180 rows", tone: "good" } },
  },
  links: ["birders > photos,db"],
  flows: ["write 0.6: birders > photos", "write 0.6: birders > db"],
  note: { title: "Divide the total back", rows: [["730 TB ÷ 2 M people", "365 MB"], ["÷ 2 MB a photo", "182"], ["one every 2 days", "182 ✓"]] },
});

const smaller = scene({
  nodes: {
    now: { kind: "zone", at: [0.7, -1.2], size: [2.9, 1.5], label: "Now" },
    phone: { kind: "phone", at: [0, -1.2], label: "Phone", sub: "sends 2 MB" },
    photos: { kind: "store", at: [1.4, -1.2], label: "730 TB", sub: "after a year", tag: { text: "$14,600 a month", tone: "bad" } },
    after: { kind: "zone", at: [0.7, 0.8], size: [2.9, 1.5], label: "Shrunk first" },
    phone2: { kind: "phone", at: [0, 0.8], label: "Phone", sub: "sends 400 KB" },
    photos2: { kind: "store", at: [1.4, 0.8], label: "146 TB", sub: "after a year", tag: { text: "$2,900 a month", tone: "good" } },
  },
  links: ["phone > photos", "phone2 > photos2"],
  flows: ["slow 1: phone > photos", "write 1: phone2 > photos2"],
});

const finished = scene({
  nodes: {
    birders: { kind: "users", at: [0, 0], count: 12, label: "Birdwatchers", sub: "2 million a day" },
    cdn: { kind: "cdn", at: [0, -1.4], label: "CDN", tag: "4 Gbit/s at dawn" },
    app: { kind: "server", at: [1.4, 0], label: "App servers", sub: "10, one to spare", load: 50, tag: "2,500 views a second" },
    photos: { kind: "store", at: [1.4, -1.4], label: "Photos", tag: "146 TB a year" },
    db: { kind: "db", at: [2.8, 0], label: "Sightings", tag: "180 GB a year" },
  },
  links: ["birders <> cdn", "birders <> app", "cdn ~> photos", "app > photos", "app <> db"],
  flows: ["req+res 1.8: birders > cdn", "req+res 1.6: birders > app", "req+res 1: app > db", "write 0.3: app > photos", "req+res 0.2: cdn > photos"],
});

export const estimation: Lesson = {
  id: "estimation",
  title: "Estimating on a napkin",
  summary: "Turn “two million people a day” into servers, disks and network, in ten minutes and with round numbers.",
  minutes: 9,
  level: "beginner",
  reads: ["systems-at-scale/02-rough-numbers"],
  metrics: [
    { key: "views", label: "Views to serve", unit: "/s" },
    { key: "photos", label: "Photos in year one", unit: "TB", warn: 300, bad: 600 },
    { key: "out", label: "Traffic out", unit: "Gbit/s" },
    { key: "servers", label: "App servers" },
  ],
  goals: [
    { text: "Go from daily users to requests per second", step: 3 },
    { text: "Plan for the peak, not the average", step: 4 },
    { text: "Estimate storage, traffic and machines", step: 8 },
    { text: "Check a result, and find the guess that matters", step: 10 },
  ],
  steps: [
    {
      title: "How many machines do we order?",
      short: "The question",
      kind: "problem",
      body: [
        "A birdwatching club is turning its paper logbook into an app. People will log what they saw, attach a photo, and browse what others found. The club expects **two million people a day** and wants to know what to pay for.",
        "One server or fifty? A disk or a warehouse? You can’t know yet, but you can find out which it is closer to, with a pencil and a handful of guesses. It’s called a [[back-of-the-envelope estimate]].",
      ],
      aside: { kind: "key", text: "The aim is the right number of zeros. Being off by a factor of two is fine. Being off by a hundred gives you the wrong design." },
      metrics: { views: "?", photos: "?", out: "?", servers: "?" },
      scene: blank,
    },
    {
      title: "Start with what people do",
      short: "People",
      kind: "idea",
      body: [
        "Begin with the people, called [[daily active users]], and what one of them does. Say each looks at 25 sightings a day and logs one every second day.",
        "That makes 50 million views and 1 million new sightings a day. Write the guesses down next to the results. When somebody questions the answer later, it’s the guesses you will want to argue about.",
      ],
      metrics: { views: "?", photos: "?", out: "?", servers: "?" },
      scene: people,
    },
    {
      title: "A day has 100,000 seconds",
      short: "Per second",
      kind: "detail",
      body: [
        "Machines are sized by the second. A day is really 86,400 seconds, but dividing by 100,000 only means dropping five zeros, and the error is smaller than that of any guess you made.",
        "So 50 million views become **500 a second**, and a million sightings become 10. Already you know something useful: fifty reads for every write, a high [[read-to-write ratio]]. This site is mostly for looking.",
      ],
      aside: { kind: "tip", text: "Worth remembering: one million a day is about ten a second. Everything else is a multiple of that." },
      metrics: { views: 500, photos: "?", out: "?", servers: "?" },
      scene: day,
    },
    {
      title: "Nobody turns up at the average",
      short: "The peak",
      kind: "detail",
      body: [
        "Birds are active at dawn, and so are the people who watch them. At seven in the morning traffic runs at about five times the daily average, so plan for **2,500 views a second**.",
        "The [[peak factor]] depends on the product. Two or three is common for something used all day around the world. A ticket sale can be a hundred. If you have an older system, its logs beat any rule of thumb.",
      ],
      metrics: { views: 2500, photos: "?", out: "?", servers: "?" },
      scene: dawn,
    },
    {
      title: "The rows are tiny",
      short: "Rows",
      kind: "detail",
      body: [
        "Now storage. Add up one sighting: a user, a time, a place, a species, a line of notes. Round it to 500 bytes with indexes. A million of those is 500 MB a day, or about **180 GB a year**.",
        "That fits on one ordinary disk with years to spare. Whatever else goes wrong, this database doesn’t need splitting up for its size.",
      ],
      metrics: { views: 2500, photos: "?", out: "?", servers: "?" },
      scene: rows,
    },
    {
      title: "The photos are not",
      short: "Photos",
      kind: "problem",
      body: [
        "Each sighting comes with a photo of about 2 MB. A million a day is 2 TB, and a year of that is **730 TB**. The pictures take up four thousand times the space of everything written about them.",
        "The estimate has made its first design decision. Photos go to an [[object store]], built for large files, and the database keeps only their names.",
      ],
      changed: ["+ A separate store for photos"],
      metrics: { views: 2500, photos: 730, out: "?", servers: "?" },
      scene: pictures,
    },
    {
      title: "What goes down the wire",
      short: "Traffic",
      kind: "detail",
      body: [
        "Views don’t send the full photo. Each sends about 200 KB of thumbnails, so 50 million views are 10 TB a day, or 100 MB a second. Networks are sold in bits, so multiply by eight, and by five for dawn: **4 Gbit/s**.",
        "Four gigabits is more than you’d like to push through app servers that have other work to do. That is the second decision: let a CDN hand out the pictures.",
      ],
      changed: ["+ A CDN for thumbnails"],
      aside: { kind: "careful", text: "A small b is bits, a capital B is bytes. Mixing them up is the most common way to be wrong by a factor of eight." },
      metrics: { views: 2500, photos: 730, out: 4, servers: "?" },
      scene: pipe,
    },
    {
      title: "Now count the servers",
      short: "Servers",
      kind: "build",
      body: [
        "Measure one server, or borrow a figure from something similar. Ours manages 500 views a second before it falls over. You don’t want to run it like that, so plan on 60% of it: 300.",
        "2,500 divided by 300 is 8.3, so nine servers, and one more so that a failure at dawn isn’t an emergency. **Ten.** The 50 sightings a second hardly show up in the sum.",
      ],
      changed: ["+ Ten app servers, one of them to spare"],
      metrics: { views: 2500, photos: 730, out: 4, servers: 10 },
      scene: servers,
    },
    {
      title: "Check it from the other end",
      short: "Sanity check",
      kind: "idea",
      body: [
        "Long sums lose zeros. Before showing the result to anybody, divide it back down to something you can picture: one person, one year.",
        "730 TB between two million people is 365 MB each, which is about 180 photos, or one every second day. **That is the guess we started with**, so no zeros went missing. If it had said 180,000 photos each, you’d know to look for a slip.",
      ],
      aside: { kind: "tip", text: "Going from KB to MB to GB to TB to PB, each is a thousand times the last. Thousand, million, billion follow the same steps, so pair them up: a million kilobytes is a gigabyte." },
      metrics: { views: 2500, photos: 730, out: 4, servers: 10 },
      scene: backwards,
    },
    {
      title: "Find the guess that matters",
      short: "The big guess",
      kind: "tradeoff",
      body: [
        "Double the size of a row and nothing changes. Double the photos and the bill doubles: at around $20 per terabyte a month, 730 TB costs $14,600 every month by the end of the first year.",
        "Shrinking photos to 400 KB on the phone brings that to $2,900. The cost is detail: nobody will identify a distant warbler by zooming in. **That is a question for the club**, and the napkin has shown it’s the one worth asking.",
      ],
      metrics: { views: 2500, photos: 146, out: 4, servers: 10 },
      scene: smaller,
    },
    {
      title: "Estimating, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "People, times what they do, divided by 100,000 seconds, times the peak. Then sizes for storage, bits for the network, and a measured server for the machine count.",
        "Round hard, write the guesses down, and divide the answer back to one person to check it. Then spend your time on the one or two guesses that would change the design.",
      ],
      aside: { kind: "key", text: "Once real traffic arrives, replace the guesses with measurements. The arithmetic stays the same." },
      metrics: { views: 2500, photos: 146, out: 4, servers: 10 },
      scene: finished,
    },
  ],
};
