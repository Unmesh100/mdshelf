import { scene, vary } from "../../scene";
import type { Blueprint } from "../../types";

const s1 = scene({
  nodes: {
    viewers: { kind: "users", at: [1, 1], count: 3, label: "Viewers", sub: "5 at once" },
    app: { kind: "server", at: [1, 0], load: 3 },
    db: { kind: "db", at: [0, 0], label: "Database" },
    files: { kind: "store", at: [3, 0], label: "Video files", sub: "one MP4 per lesson" },
    teachers: { kind: "client", at: [4, 0], label: "Teachers" },
  },
  links: ["viewers <> app", "app <> db", "files > viewers @y", "teachers > files | upload"],
  flows: ["req+res 0.6: viewers > app > db", "res 1.6: files > viewers", "write 0.3: teachers > files"],
});

const s2 = vary(s1, {
  nodes: {
    viewers: { count: 5, sub: "50 at once" },
    app: { load: 8 },
    cdn: { kind: "cdn", at: [2, 1], tag: "copies nearby" },
    files: { sub: "short pieces" },
    encoder: { kind: "worker", at: [3, -1], label: "Encoder", sub: "one machine" },
  },
  unlink: ["files > viewers"],
  links: ["cdn > viewers", "files > cdn @y", "app > encoder @z", "encoder <> files"],
  flows: ["req+res 0.6: viewers > app > db", "res 2: cdn > viewers", "res 0.4: files > cdn", "write 0.3: teachers > files", "event 0.3: app > encoder", "write 0.6: encoder > files"],
});

const s3 = vary(s2, {
  nodes: {
    viewers: { count: 7, sub: "500 at once" },
    app: { label: "App servers", load: 14, tag: "×2" },
    db: { tag: { text: "+ standby copy", tone: "good" } },
    cdn: { tag: undefined },
    jobs: { kind: "queue", at: [2, 0], label: "To encode", fill: [4, 6] },
    encoder: { label: "Encoders", sub: undefined, tag: "×1 to ×6" },
    files: { sub: "4 TB" },
  },
  unlink: ["app > encoder"],
  links: ["app > jobs", "jobs > encoder @z"],
  flows: ["req+res 0.6: viewers > app > db", "res 2: cdn > viewers", "res 0.3: files > cdn", "write 0.4: teachers > files", "event 0.6: app > jobs > encoder", "write 0.7: encoder > files"],
});

const s4 = vary(s3, {
  nodes: {
    viewers: { count: 9, sub: "5,000 at once" },
    app: { load: 32, tag: "×4" },
    shield: { kind: "cache", at: [3, 1], label: "Shield", sub: "asks once for all" },
    encoder: { tag: "×2 to ×30" },
    files: { sub: "40 TB" },
  },
  unlink: ["files > cdn"],
  links: ["shield > cdn", "files > shield"],
  flows: ["req+res 0.7: viewers > app > db", "res 2.4: cdn > viewers", "res 0.6: shield > cdn", "res 0.2: files > shield", "write 0.4: teachers > files", "event 0.7: app > jobs > encoder", "write 0.8: encoder > files"],
});

const s5 = vary(s4, {
  nodes: {
    viewers: { count: 11, sub: "50,000 at once" },
    app: { load: 38, tag: "×16" },
    cdn: { label: "Two CDNs" },
    encoder: { tag: "×40 to ×100" },
    files: { sub: "400 TB" },
    events: { kind: "log", at: [1, -1], label: "Player log", fill: [4, 6] },
    history: { kind: "db", at: [2, -1], label: "Progress" },
  },
  links: ["app > events", "events > history", "history > app @s"],
  flows: ["req+res 0.6: viewers > app > db", "res 2.2: cdn > viewers", "res 0.5: shield > cdn", "write 0.3: teachers > files", "event 0.6: app > jobs > encoder", "write 0.7: encoder > files", "event 0.9: app > events > history"],
});

const s6 = vary(s5, {
  nodes: {
    viewers: { count: 12, sub: "500,000 at once" },
    app: { load: 40, tag: "×150, 3 regions" },
    cdn: { label: "CDNs", sub: "the other 30%" },
    edge: { kind: "cdn", at: [2, 2], icon: "box", label: "Our own caches", sub: "inside 60 providers" },
    encoder: { tag: "video chips" },
    files: { sub: "4 PB, by age" },
  },
  links: ["edge > viewers @x", "shield > edge @y"],
  flows: ["req+res 0.6: viewers > app > db", "res 1.7: edge > viewers", "res 0.8: cdn > viewers", "res 0.3: shield > cdn", "res 0.4: shield > edge", "write 0.3: teachers > files", "event 0.5: app > jobs > encoder", "write 0.6: encoder > files", "event 0.7: app > events > history"],
});

export const video: Blueprint = {
  id: "video",
  title: "A video platform",
  example: "Simmer, short cooking lessons",
  blurb: "Teachers upload a lesson once and viewers stream it thousands of times. The code stays modest; the bytes, and what they cost, do not.",
  icon: "play",
  tone: "plum",
  traits: ["Bytes are the bill", "Written once", "Heavy work up front", "Pauses are noticed"],
  unit: "viewers a day",
  gauges: [
    { key: "out", label: "Peak traffic", unit: "Gbit/s" },
    { key: "start", label: "Start time, p95", unit: "ms", warn: 2000, bad: 4000 },
    { key: "origin", label: "Sent from storage", unit: "%" },
    { key: "cost", label: "Monthly bill", unit: "$" },
  ],
  assumes:
    "30 minutes of watching per viewer at 3 Mbit/s, a tenth of it in the busiest hour, and a fifth less data from 1M on thanks to better compression. A gigabyte of traffic falls from $0.09 to about $0.003.",
  reads: ["systems-at-scale/12-backing-up-photos", "systems-at-scale/04-caching-with-care"],
  parts: {
    viewers: {
      name: "Viewers",
      what: "People with a phone propped up beside the stove. The player fetches a few seconds of video at a time, and picks a sharper or a smaller version as their connection changes.",
      see: "estimation/7",
    },
    teachers: {
      name: "Teachers",
      what: "The cooks who record lessons. The app gives them a signed link, and the file goes straight to storage in parts, so a dropped connection costs one part and not the whole upload.",
      see: "object-storage/7",
    },
    app: {
      name: "App servers",
      what: "Search, lesson pages, accounts, and permission to watch. They hand out links and never carry the video itself, which is why so few of them are enough.",
      see: "object-storage/4",
    },
    db: {
      name: "Lesson database",
      what: "Titles, teachers, viewers, and which files belong to which lesson. It is small next to the video, and every page needs it.",
      see: "object-storage/3",
    },
    files: {
      name: "Video files",
      what: "An object store with each original and every version made from it. Files are never edited. A corrected lesson gets new names, so no cache can hold an old piece by mistake.",
      see: "object-storage/2",
    },
    cdn: {
      name: "CDN",
      what: "Rented caches in hundreds of cities. The first viewer in a city waits for a piece to arrive from storage; the next thousand get it from around the corner.",
      see: "cdn/3",
    },
    shield: {
      name: "Shield",
      what: "One cache that all others have to ask before they may bother storage. When fifty cities want the same new lesson, storage sends it once.",
      see: "cdn/6",
    },
    edge: {
      name: "Our own caches",
      what: "Machines of ours, standing in the buildings of internet providers and filled at night with tomorrow’s popular lessons. Most video never leaves the viewer’s own provider.",
      see: "cdn/2",
    },
    jobs: {
      name: "Lessons to encode",
      what: "A list of lessons, later of single pieces, waiting to be encoded. It absorbs the Sunday evening when everybody uploads.",
      see: "queues/8",
    },
    encoder: {
      name: "Encoders",
      what: "Machines that turn an upload into five sizes, cut into pieces of a few seconds. This is the heaviest computing on the platform, and nobody watches it happen.",
      see: "queues/9",
    },
    events: {
      name: "Player log",
      what: "Every ten seconds each player reports where it is and whether it had to pause. The reports are written to a log and worked through in batches.",
      see: "event-logs/3",
    },
    history: {
      name: "Viewers’ progress",
      what: "Where each viewer stopped in each lesson. It is always read and written by viewer, so a key-value store spread over several machines suits it.",
      see: "choosing-a-database/4",
    },
  },
  stages: [
    {
      mark: "100",
      title: "One file per lesson",
      story: [
        "A few cooks, eighty lessons, a hundred viewers a day. Each lesson is one MP4 file in an object store, and the player asks for the part it needs. Every phone can play that.",
        "Five people watch at once in the evening, which is 15 megabits a second. A hosted video service would do the job as well, and may be the better choice if video isn’t your product.",
      ],
      adds: [
        { part: "app", name: "One app server", why: "Lesson pages, sign-in and search. It gives out links to the videos and is hardly busy.", see: "scaling/9" },
        { part: "db", name: "A managed database", why: "Titles, accounts and the name of each file. The provider takes care of backups.", see: "object-storage/3" },
        { part: "files", name: "An object store", why: "It keeps big files cheaply and sends them directly to viewers, so video never passes through your server.", see: "object-storage/4" },
      ],
      notYet: [
        { name: "Several versions of each lesson", why: "Ask teachers for one sensible size, 720p. Two people with slow connections can wait for it to load." },
        { name: "A CDN", why: "Two terabytes a month cost about $180 to send. It’s the next thing to add, once there are viewers far away." },
      ],
      grow: [
        "One viewer in twenty waits three seconds or more for a lesson to start",
        "Traffic passes 5 TB a month",
        "Teachers upload formats that some phones can’t play",
      ],
      also: [
        { text: "Let teachers upload straight to the store with a signed link", see: "object-storage/5" },
        { text: "Keep paid lessons private and sign the links for watching, too", see: "object-storage/10" },
      ],
      values: { out: 0.015, start: 2600, origin: 100, cost: 250 },
      scene: s1,
    },
    {
      mark: "1K",
      title: "Cut it into pieces",
      story: [
        "Now somebody is watching on a train. A single file can’t adapt: it is too heavy in the tunnel and too blurry at home. So each upload is encoded in five sizes and cut into pieces of a few seconds, and the player chooses piece by piece.",
        "Small files that never change are also ideal for a CDN, which keeps them near the viewers.",
      ],
      adds: [
        { part: "encoder", why: "One machine makes the five sizes, about five minutes of work for each minute of video. It runs apart from the app, which it would otherwise starve.", see: "services/3" },
        { part: "cdn", why: "Popular pieces come from a city nearby and start sooner. A gigabyte also costs about half as much this way.", see: "cdn/3" },
      ],
      notYet: [
        { name: "Encoding on demand", why: "Making a size when somebody first asks for it saves storage. Storage is the cheap part, and that viewer would have to wait." },
        { name: "Copy protection", why: "Licensed films need it. For a lesson on dumplings, links that expire after some hours will do." },
      ],
      grow: [
        "A teacher waits more than two hours for a lesson to appear",
        "Encoding stops whenever that one machine is updated",
        "An hour of downtime would now bring more than ten complaints",
      ],
      also: [
        { text: "Put a version in every file name, and let caches keep pieces for a year", see: "cdn/8" },
        { text: "Take uploads in parts, so a weak connection loses one of them", see: "object-storage/7" },
      ],
      values: { out: 0.15, start: 1700, origin: 14, cost: 1200 },
      scene: s2,
    },
    {
      mark: "10K",
      title: "A whole course arrives on Sunday",
      story: [
        "A cooking school uploads forty lessons in one evening. Each needs fifty minutes of encoding, so one machine would be busy until Tuesday morning.",
        "A queue holds the lessons and six encoders work through them in under six hours. By Monday noon five of the six are switched off again.",
      ],
      adds: [
        { part: "jobs", name: "A queue for encoding", why: "An upload becomes a job and waits its turn. If an encoder dies halfway, another one takes the job over.", see: "queues/4" },
        { part: "encoder", name: "Encoders that come and go", why: "The age of the oldest job decides how many run. You pay for six machines on Sunday night and for one on Wednesday.", see: "queues/9" },
        { part: "app", name: "A second app server", why: "Two servers behind a balancer, so an update or a crash no longer closes the kitchen.", see: "load-balancing/2" },
        { part: "db", name: "A standby database", why: "It copies every write in another building and takes over if the first one fails.", see: "failover/4" },
      ],
      notYet: [
        { name: "Encoding in parallel pieces", why: "Fifty minutes is fine for a lesson that goes online tomorrow. Splitting one lesson over many machines is more code to get wrong." },
        { name: "A second CDN", why: "A big one is down for perhaps an hour a year. At this size its volume discount is worth more than a spare." },
      ],
      grow: [
        "Traffic passes 500 TB a month and is most of the bill",
        "Storage still sends out nearly a tenth of all video",
        "Teachers with news to show won’t wait fifty minutes",
      ],
      also: [
        { text: "Set aside uploads that fail three times, and look at them", see: "queues/7" },
        { text: "Measure how long videos take to start for the slowest one in twenty", see: "observability/4" },
      ],
      values: { out: 1.5, start: 1500, origin: 9, cost: 7500 },
      scene: s3,
    },
    {
      mark: "100K",
      title: "The bill becomes the design",
      story: [
        "Two petabytes a month now cost about $24,000, two thirds of everything you spend. From here on, a good idea is one that sends fewer bytes or sends them from somewhere cheaper.",
        "Old lessons are the leak. Every city’s cache drops them, and each one asks storage again. A shared cache in between lets storage send a piece **once**.",
      ],
      adds: [
        { part: "shield", why: "All CDN cities ask it first. The share sent from storage falls from 9% to 3%, and a new lesson no longer brings fifty cities to your door.", see: "cdn/6" },
        { part: "encoder", name: "Cut first, then encode", why: "A lesson is split into pieces of thirty seconds, encoded on twenty machines at once and put back in order. Fifty minutes become four.", see: "stream-processing/10" },
      ],
      notYet: [
        { name: "Your own caches", why: "Buying machines pays off at hundreds of gigabits a second. You are at fifteen; ask your CDN for a better price instead." },
        { name: "Cheaper storage classes", why: "Forty terabytes cost about $900 a month. Traffic costs twenty-five times as much, so look there first." },
        { name: "Sharding the database", why: "A hundred new lessons a day are nothing. It will be the viewers’ progress that grows, and that can move out alone." },
      ],
      grow: [
        "Progress reports from players are most of the database’s writes",
        "A CDN outage of twenty minutes means refunds",
        "One lesson in a hundred gets more than half of all views",
      ],
      also: [
        { text: "Cache lesson pages for a minute, since thousands ask for the same one", see: "caching/2" },
        { text: "Keep a separate queue for urgent uploads, so a big import can’t block them", see: "retries/9" },
      ],
      values: { out: 15, start: 1200, origin: 3, cost: 36000 },
      scene: s4,
    },
    {
      mark: "1M",
      title: "Listen to the players",
      story: [
        "Fifty thousand people watch at once, and each player reports every ten seconds: where it is, and whether it had to pause. That makes 5,000 small writes a second, enough to crowd out everything else the database does.",
        "They go into a log. The reports keep everyone’s place, and they show which CDN is stuttering in which city, minutes before anybody complains.",
      ],
      adds: [
        { part: "events", why: "It takes in every report quickly. What reads it, for progress, statistics or teachers’ pay, can be slow or broken without a viewer noticing.", see: "event-logs/2" },
        { part: "history", why: "The log is boiled down to one row per viewer and lesson. Being a few seconds late doesn’t matter when you come back tomorrow.", see: "choosing-a-database/4" },
        { part: "cdn", name: "A second CDN", why: "Each player is sent to whichever works better in its city. An outage becomes a dip, and both suppliers know they have a rival.", see: "failover/10" },
        { part: "encoder", name: "Better compression where it pays", why: "Newer formats need far more computing and save a third of the bytes. Spend that on the few lessons most people watch.", see: "estimation/10" },
      ],
      notYet: [
        { name: "Newer formats for every lesson", why: "Most lessons are watched a dozen times. Encoding them again would cost more than the traffic it saves." },
        { name: "Computing suggestions live", why: "A list made each night from what people watched is a good start. Cooking habits don’t change by the minute." },
      ],
      grow: [
        "Traffic stays above 100 Gbit/s for hours, most of it to a handful of providers",
        "Far-away viewers spend about 500 ms waiting for a lesson page",
        "Stored video grows by a terabyte a day, and most of it isn’t watched any more",
      ],
      also: [
        { text: "If the progress store is down, play the lesson anyway, from the beginning", see: "retries/8" },
        { text: "Try a new player version on a few viewers in a hundred first", see: "deploys/5" },
      ],
      values: { out: 120, start: 1000, origin: 1.5, cost: 160000 },
      scene: s5,
    },
    {
      mark: "10M",
      title: "Move in with the providers",
      story: [
        "At 1,200 gigabits a second you have become a good part of the evening for some internet providers, and they would like that traffic to stay local. So you give them a cache, and they give it power and a cable.",
        "It works because cooking is predictable. Seven in ten views are of lessons you could have named yesterday, so the machines are filled overnight, when the network is quiet.",
      ],
      adds: [
        { part: "edge", why: "Machines in sixty provider networks now send 70% of the video. You pay for hardware once instead of for every gigabyte.", see: "cdn/2" },
        { part: "encoder", name: "Chips made for video", why: "Ten thousand lessons a day arrive. Special encoding chips do each for a fraction of the power, though the files come out slightly larger.", see: "estimation/8" },
        { part: "files", name: "Shelves by age", why: "Four petabytes at the standard price would be $90,000 a month. Originals and forgotten lessons move to slower, cheaper storage.", see: "object-storage/9" },
        { part: "app", name: "App servers in three regions", why: "Lesson pages are answered on the viewer’s own continent, from local copies of the data. New lessons are still written in one place.", see: "url-shortener/12" },
      ],
      notYet: [
        { name: "Leaving the CDNs", why: "They carry the other 30%: small countries, live premieres, and every evening one of your own machines breaks." },
        { name: "Your own storage system", why: "Four petabytes is a lot of video and still a normal customer. Building your own takes years and a team that never sleeps." },
      ],
      grow: [
        "Every tenth of a megabit now matters: tune compression for each kind of lesson",
        "Live cooking classes: pieces must reach everyone within seconds, and nothing can be filled overnight",
        "A lost region should cost minutes, so practise losing one",
      ],
      also: [
        { text: "Rehearse moving everyone off one CDN before you have to", see: "failover/11" },
        { text: "Check new uploads against known stolen or harmful video", see: "url-shortener/11" },
      ],
      values: { out: 1200, start: 800, origin: 0.5, cost: 800000 },
      scene: s6,
    },
  ],
};
