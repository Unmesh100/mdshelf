import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const nightly = scene({
  nodes: {
    listeners: { kind: "users", at: [0, 0], count: 10, label: "Listeners", sub: "120,000 plays a second" },
    files: { kind: "store", at: [1.2, 0], label: "Play files" },
    job: { kind: "scheduler", at: [2.3, 0], label: "Nightly job", sub: "02:00 to 05:00" },
    chart: { kind: "db", at: [3.4, 0], label: "Chart", tag: { text: "as of yesterday", tone: "bad" } },
  },
  links: ["listeners > files", "files > job", "job > chart"],
  flows: ["event 2.4: listeners > files", "slow 0.3: files > job > chart"],
});

const stream = scene({
  nodes: {
    listeners: { kind: "users", at: [0, 0], count: 10, label: "Listeners", sub: "120,000 plays a second" },
    plays: { kind: "log", at: [1.2, 0], label: "Plays", fill: [5, 7] },
    counter: { kind: "worker", at: [2.4, 0], label: "Counters", sub: "always running", load: 50 },
    chart: { kind: "db", at: [3.5, 0], label: "Live chart", tag: { text: "a minute old", tone: "good" } },
  },
  links: ["listeners > plays", "plays > counter", "counter > chart"],
  flows: ["event 2: listeners > plays", "event 2: plays > counter", "write 0.6: counter > chart"],
});

const windows = vary(stream, {
  nodes: {
    counter: { sub: undefined },
    chart: null,
    w30: { kind: "cache", at: [3.6, -1.1], label: "17:30", sub: "6,120 plays", icon: "clock", state: "off", tag: { text: "finished", tone: "good" } },
    w31: { kind: "cache", at: [3.6, 0], label: "17:31", sub: "6,540 plays", icon: "clock", state: "off", tag: { text: "finished", tone: "good" } },
    w32: { kind: "cache", at: [3.6, 1.1], label: "17:32", sub: "2,007 so far", icon: "clock", tag: { text: "counting", tone: "warn" } },
  },
  links: ["counter .. w30", "counter .. w31", "counter > w32"],
  flows: ["event 2: listeners > plays", "event 2: plays > counter > w32"],
});

const tunnel = vary(windows, {
  nodes: {
    listeners: { at: [0, -0.7], count: 7, sub: "online" },
    metro: { kind: "phone", at: [0, 0.8], label: "In the metro", tag: { text: "played 17:31, sent 17:36", tone: "bad" } },
    counter: { load: undefined },
    w30: { tag: undefined },
    w31: { tag: { text: "380 too few", tone: "bad" } },
    w32: null,
    w36: { kind: "cache", at: [3.6, 1.1], label: "17:36", sub: "4,410 so far", icon: "clock", tag: { text: "380 too many", tone: "bad" } },
  },
  links: ["listeners > plays @x", "metro > plays @x", "counter > w36"],
  flows: ["event 1.6: listeners > plays", "slow 0.6: metro > plays > counter > w36", "event 1.6: plays > counter > w36"],
});

const watermark = vary(tunnel, {
  nodes: {
    metro: { tag: undefined },
    w30: null,
    w36: null,
    w31: { at: [3.6, -1.1], tag: { text: "final", tone: "good" } },
    w32: { kind: "cache", at: [3.6, 0], label: "17:32", sub: "6,310 so far", icon: "clock", tag: { text: "still open", tone: "warn" } },
    w33: { kind: "cache", at: [3.6, 1.1], label: "17:33", sub: "5,902 so far", icon: "clock", tag: { text: "still open", tone: "warn" } },
  },
  links: ["counter > w32", "counter > w33"],
  flows: ["event 1.6: listeners > plays", "slow 0.5: metro > plays > counter > w32", "event 1.4: plays > counter > w32|w33"],
  note: { title: "At this moment", rows: [["newest play", "17:34:00"], ["allow for", "2 min"], ["watermark", "17:32:00"]] },
});

const late = vary(stream, {
  nodes: {
    listeners: { at: [0, -0.7], count: 7, sub: "online" },
    plane: { kind: "phone", at: [0, 0.8], label: "Off a plane", tag: { text: "plays from this morning", tone: "warn" } },
    counter: { sub: undefined, load: undefined },
    chart: { tag: { text: "17:31: 6,540 → 6,920", tone: "good" } },
    lateBox: { kind: "store", at: [2.4, 1.3], label: "Very late plays" },
  },
  links: ["listeners > plays @x", "plane > plays @x", "counter > lateBox"],
  flows: ["event 1.6: listeners > plays > counter", "slow 0.4: plane > plays > counter > lateBox", "write 0.5: counter > chart"],
  note: {
    title: "Plays in by the time we wait",
    rows: [
      { label: "10 seconds", value: 91, text: "91%", tone: "warn" },
      { label: "2 minutes", value: 98, text: "98%", tone: "good" },
      { label: "1 hour", value: 99, text: "99.4%", tone: "good" },
    ],
  },
});

const checkpoint = vary(stream, {
  nodes: {
    counter: { sub: undefined, load: undefined, tag: { text: "restarted, rewinding", tone: "warn" } },
    snaps: { kind: "store", at: [2.4, 1.3], label: "Snapshots", sub: "every 30 s" },
    plays: { fill: [7, 7], tag: "read again from 88,412" },
    chart: { tag: undefined },
  },
  links: ["counter <> snaps"],
  flows: ["event 1.2: listeners > plays", "event 2.4: plays > counter", "write 0.4: snaps > counter"],
  note: { title: "Snapshot, 17:33:30", rows: [["position", "88,412"], ["17:32", "6,310"], ["17:33", "3,020"]] },
});

const once = vary(checkpoint, {
  nodes: {
    counter: { tag: "sends 17:32 again" },
    plays: { fill: [5, 7], tag: undefined },
    chart: { tag: { text: "same key, same row", tone: "good" } },
  },
  flows: ["event 1.2: listeners > plays > counter", "write 0.4: counter > snaps", "write 1: counter > chart"],
  note: { title: "Writing it twice", rows: [["add 6,310", "12,620  wrong"], ["set to 6,310", "6,310  right"]] },
});

const hot = scene({
  nodes: {
    listeners: { kind: "users", at: [0, 0], count: 12, label: "Listeners", sub: "a new album is out" },
    plays: { kind: "log", at: [1.2, 0], label: "Plays", fill: [7, 7], tag: { text: "one partition 9 min behind", tone: "bad" } },
    c1: { kind: "worker", at: [2.5, -1.2], label: "Counter 1", sub: "songs A to F", load: 25 },
    c2: { kind: "worker", at: [2.5, 0], label: "Counter 2", sub: "with “Glasshouse”", load: 100, state: "hot" },
    c3: { kind: "worker", at: [2.5, 1.2], label: "Counter 3", sub: "songs R to Z", load: 24 },
    chart: { kind: "db", at: [3.8, 0], label: "Live chart" },
  },
  links: ["listeners > plays", "plays > c1", "plays > c2", "plays > c3", "c1 > chart", "c2 > chart", "c3 > chart"],
  flows: ["event 2: listeners > plays", "event 0.5: plays > c1", "slow 2.4: plays > c2", "event 0.5: plays > c3", "write 0.4: c1|c3 > chart"],
});

const split = vary(hot, {
  nodes: {
    plays: { fill: [4, 7], tag: undefined },
    c1: { sub: "“Glasshouse” #1", load: 52 },
    c2: { sub: "“Glasshouse” #2", load: 51, state: undefined },
    c3: { sub: "“Glasshouse” #3", load: 50 },
    merge: { kind: "worker", at: [3.6, 0], label: "Adder", tone: "violet", sub: "3 small sums" },
    chart: { at: [4.6, 0] },
  },
  unlink: ["c1 > chart", "c2 > chart", "c3 > chart"],
  links: ["c1 > merge", "c2 > merge", "c3 > merge", "merge > chart"],
  flows: ["event 2: listeners > plays", "event 2.4: plays > c1|c2|c3", "write 0.6: c1|c2|c3 > merge > chart"],
});

const both = scene({
  nodes: {
    listeners: { kind: "users", at: [0, 0], count: 10, label: "Listeners" },
    plays: { kind: "log", at: [1.2, 0], label: "Plays", fill: [5, 7] },
    counter: { kind: "worker", at: [2.4, -0.7], label: "Counters" },
    chart: { kind: "db", at: [3.5, -0.7], label: "Live chart", tag: { text: "nearly right, now", tone: "good" } },
    files: { kind: "store", at: [2.4, 0.7], label: "Every play" },
    job: { kind: "scheduler", at: [3.5, 0.7], label: "Monthly job" },
    royalties: { kind: "db", at: [4.6, 0.7], label: "Royalties", tag: { text: "exact, once a month", tone: "good" } },
  },
  links: ["listeners > plays", "plays > counter", "counter > chart", "plays > files", "files > job", "job > royalties"],
  flows: ["event 2: listeners > plays", "event 1.4: plays > counter > chart", "event 1: plays > files", "slow 0.2: files > job > royalties"],
});

const finished = vary(checkpoint, {
  nodes: {
    counter: { sub: "by event time", load: 58, tag: "waits 2 min for stragglers" },
    snaps: { sub: "every 30 s" },
    plays: { fill: [5, 7], tag: undefined },
    chart: { sub: "one row per minute" },
    files: { kind: "store", at: [1.2, 1.3], label: "Every play", sub: "for the monthly job" },
  },
  links: ["plays > files"],
  flows: ["event 2: listeners > plays", "event 1.6: plays > counter", "write 0.4: counter > snaps", "write 0.6: counter > chart", "event 0.6: plays > files"],
});

export const streamProcessing: Lesson = {
  id: "stream-processing",
  title: "Stream processing",
  summary: "Counting things while they happen, when some arrive late, some twice, and the counter can crash.",
  minutes: 11,
  level: "advanced",
  reads: ["systems-at-scale/10-tracking-parcels"],
  metrics: [
    { key: "behind", label: "Chart is behind by", unit: "min", warn: 5, bad: 60 },
    { key: "counted", label: "Plays counted", unit: "%", warn: 97, bad: 90 },
    { key: "busiest", label: "Busiest counter", unit: "%", warn: 75, bad: 90 },
  ],
  goals: [
    { text: "Tell when something happened from when you heard about it", step: 4 },
    { text: "Decide how long to wait for late events", step: 6 },
    { text: "Survive a crash without losing or doubling a count", step: 8 },
    { text: "Spread one very popular key over several workers", step: 10 },
  ],
  steps: [
    {
      title: "Yesterday’s chart",
      short: "Too late",
      kind: "problem",
      body: [
        "A music service logs four billion plays a day, up to 120,000 a second in the evening. Each night at two, a job reads the day’s files and works out the most-played songs. The chart is ready at five.",
        "A song that takes off at breakfast appears in the chart **the next morning**. By then everybody has heard about it somewhere else.",
      ],
      aside: { kind: "key", text: "This style of work is batch processing: wait until the pile is complete, then go through it. It is simple, and it is always late." },
      metrics: { behind: 1300, counted: 100, busiest: 60 },
      scene: nightly,
    },
    {
      title: "Count them as they arrive",
      short: "Always on",
      kind: "build",
      body: [
        "Send every play to an event log instead of a file. A group of workers reads the log all day, keeps running totals in memory, and writes the results out as it goes. That is [[stream processing]].",
        "The job no longer starts and stops. It has no last row to wait for either, and nearly everything difficult in this lesson comes from that.",
      ],
      changed: ["+ An event log that receives every play", "+ Counters that never stop", "- The nightly job"],
      metrics: { behind: 1, counted: 100, busiest: 50 },
      scene: stream,
    },
    {
      title: "Cut time into pieces",
      short: "Windows",
      kind: "idea",
      body: [
        "“How many plays?” has no answer for a stream without an end. “How many between 17:31 and 17:32?” does. Each such slice is a [[window]], with its own small total for every song.",
        "Slices laid end to end are [[tumbling window]]s. For “the last hour, updated every minute” they overlap, and are called [[sliding window]]s; adding up sixty one-minute totals gives the same result for less work.",
      ],
      metrics: { behind: 1, counted: 100, busiest: 50 },
      scene: windows,
    },
    {
      title: "The metro",
      short: "Two clocks",
      kind: "problem",
      body: [
        "Someone plays “Low Tide” at 17:31, underground. The phone finds a signal at 17:36 and reports it then. Which minute does it belong to?",
        "When it happened is the [[event time]]. When the counter saw it is the [[processing time]]. Counting by the second one is easy and wrong: a train leaving a tunnel looks like a hit song, and a slow network looks like silence.",
      ],
      metrics: { behind: 1, counted: 94, busiest: 50 },
      scene: tunnel,
    },
    {
      title: "When is a minute finished?",
      short: "Watermark",
      kind: "build",
      body: [
        "Count by event time, and a window can no longer close when the clock says so. The counter needs a guess: “I have probably seen everything up to here.” That guess is the [[watermark]].",
        "Here it runs two minutes behind the newest play seen. The newest is from 17:34, so the watermark stands at 17:32, and the 17:31 window can be closed and published.",
      ],
      changed: ["~ Plays are counted in the minute they happened", "+ Windows close when the watermark passes them"],
      metrics: { behind: 3, counted: 98, busiest: 52 },
      scene: watermark,
    },
    {
      title: "The ones that miss even that",
      short: "Very late",
      kind: "tradeoff",
      body: [
        "Waiting longer catches more plays and makes the chart older. No wait is long enough for a phone that spent nine hours on a plane.",
        "So decide per case. Publish after two minutes. Keep the window’s total for an hour more, and send a **correction** when a straggler turns up. Set anything later aside, to be counted by a slower job. What you shouldn’t do is drop it without counting how much you drop.",
      ],
      changed: ["+ Corrections for plays up to an hour late", "+ A place for everything later than that"],
      metrics: { behind: 3, counted: 99.4, busiest: 52 },
      scene: late,
    },
    {
      title: "The counter falls over",
      short: "Checkpoints",
      kind: "detail",
      body: [
        "The totals live in memory, and a crash wipes them. Every 30 seconds the counter saves a [[checkpoint]]: all its open windows, **and** the position in the log they were counted up to.",
        "After a restart it loads the last one and reads on from that position. The log still has every play since then, so the half-minute is counted again from the same starting point, and ends up the same.",
      ],
      changed: ["+ Totals and log position saved together, every 30 s"],
      aside: { kind: "careful", text: "The two only make sense as a pair. Totals from 17:33 with a position from 17:32 would count a minute twice." },
      metrics: { behind: 4, counted: 99.4, busiest: 71 },
      scene: checkpoint,
    },
    {
      title: "Done twice, counted once",
      short: "Exactly once",
      kind: "detail",
      body: [
        "After rewinding, the counter publishes the 17:32 result a second time. If the chart **adds** what it receives, the song now has twice its plays. If it **sets** the row for this song and this minute, nothing changes.",
        "This is what [[exactly-once processing]] means in practice. Work may be repeated; its effect shows up once. Where you can’t overwrite, save the result and the position in one transaction.",
      ],
      metrics: { behind: 3, counted: 99.4, busiest: 52 },
      scene: once,
    },
    {
      title: "Everybody plays the same song",
      short: "Hot key",
      kind: "problem",
      body: [
        "Plays are split among counters by song, so that all plays of one song meet in one place. Then the album everybody waited for comes out, and its first song, “Glasshouse”, is half of all traffic.",
        "That one song is a [[hot key]]. Counter 2 is flat out and nine minutes behind, while its neighbours are at a quarter of their capacity. More counters won’t help: a song can only be in one of them.",
      ],
      metrics: { behind: 12, counted: 99.4, busiest: 100 },
      scene: hot,
    },
    {
      title: "Count in parts, then add up",
      short: "Split the key",
      kind: "build",
      body: [
        "Give the hot song a suffix chosen at random: `glasshouse#1`, `#2`, `#3`. Its plays now spread over three counters, and each produces a part of the total every minute. A second, small stage adds the parts.",
        "The adder handles three numbers a minute instead of 60,000 plays a second. It works because sums can be added in pieces. A median couldn’t be split this way.",
      ],
      changed: ["+ Hot songs split into three keys", "+ A second stage that adds the parts", "~ Busiest counter: 100% → 52%"],
      metrics: { behind: 3, counted: 99.4, busiest: 52 },
      scene: split,
    },
    {
      title: "Do you need it at all?",
      short: "Batch or both",
      kind: "tradeoff",
      body: [
        "A stream job runs day and night, holds state and needs watching. If the answer is read once a day, a nightly query is cheaper and easier to trust.",
        "This service keeps both. The live chart may be half a percent off and nobody minds. Royalties are money, so once a month a batch job goes through **every stored play**, stragglers included, and that number is the one that counts.",
      ],
      aside: { kind: "tip", text: "Keep the raw events. When you find a bug in the counting code, you can run the history through the corrected version." },
      metrics: { behind: 3, counted: 99.4, busiest: 58 },
      scene: both,
    },
    {
      title: "Streams, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Cut the stream into windows, by the time things happened. Let a watermark decide when to publish, and correct yourself when stragglers come in.",
        "Save totals and position together, write results so that repeating them is harmless, and split any key too popular for one worker. Keep the raw events for the day you need the exact answer.",
      ],
      aside: { kind: "key", text: "With a stream you choose between early and complete. Most systems publish early, correct later, and settle accounts from the raw events." },
      metrics: { behind: 3, counted: 99.4, busiest: 58 },
      scene: finished,
    },
  ],
};
