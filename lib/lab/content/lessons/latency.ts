import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const morning = scene({
  nodes: {
    riders: { kind: "users", at: [0, 0], count: 12, label: "Commuters", sub: "76 searches a second" },
    line: { kind: "queue", at: [1.25, 0], label: "Waiting", fill: [8, 8], tag: { text: "17 in the queue", tone: "bad" } },
    box: { kind: "zone", at: [2.5, 0.2], size: [1.3, 4.7], label: "Search server" },
    w1: { kind: "worker", at: [2.5, -1.5], label: "Worker 1", load: 95 },
    w2: { kind: "worker", at: [2.5, -0.5], label: "Worker 2", load: 95 },
    w3: { kind: "worker", at: [2.5, 0.5], label: "Worker 3", load: 95 },
    w4: { kind: "worker", at: [2.5, 1.5], label: "Worker 4", load: 95 },
  },
  links: ["riders > line", "line > w1,w2,w3,w4"],
  flows: ["req 2.6: riders > line", "slow 2.4: line > w1|w2|w3|w4"],
});

const night = vary(morning, {
  nodes: {
    riders: { count: 1, sub: "8 searches a second" },
    line: { fill: [0, 8], tag: { text: "nobody waits", tone: "good" } },
    w1: { load: 10 },
    w2: { load: 10 },
    w3: { load: 10 },
    w4: { load: 10 },
  },
  flows: ["req 0.5: riders > line > w1|w2|w3|w4"],
  note: { title: "Two different numbers", rows: [["one search", "50 ms"], ["four workers", "80 a second"], ["a fifth worker", "100 a second"], ["one search", "still 50 ms"]] },
});

const curve = vary(morning, {
  nodes: {
    riders: { count: 9, sub: "64 searches a second" },
    line: { fill: [2, 8], tag: "2 or 3 waiting" },
    w1: { load: 80 },
    w2: { load: 80 },
    w3: { load: 80 },
    w4: { load: 80 },
  },
  flows: ["req 2: riders > line", "req 2: line > w1|w2|w3|w4"],
  note: {
    title: "Average time per search",
    rows: [
      { label: "50% busy", value: 4, text: "54 ms", tone: "good" },
      { label: "80% busy", value: 7, text: "87 ms", tone: "good" },
      { label: "90% busy", value: 12, text: "150 ms", tone: "warn" },
      { label: "95% busy", value: 22, text: "270 ms", tone: "warn" },
      { label: "99% busy", value: 100, text: "1,270 ms", tone: "bad" },
    ],
  },
});

const two = scene({
  nodes: {
    riders: { kind: "users", at: [0, 0], count: 12, label: "Commuters", sub: "76 searches a second" },
    line: { kind: "queue", at: [1.25, 0], label: "Waiting", fill: [0, 8] },
    s1: { kind: "server", at: [2.6, -0.7], label: "Search server 1", sub: "4 workers", load: 48 },
    s2: { kind: "server", at: [2.6, 0.7], label: "Search server 2", sub: "4 workers", load: 48, tag: { text: "new", tone: "good" } },
  },
  links: ["riders > line", "line > s1,s2"],
  flows: ["req 2.6: riders > line", "req 2.6: line > s1|s2"],
});

const hidden = vary(two, {
  nodes: {
    line: null,
    riders: { tag: "“it hangs sometimes”" },
    s1: { at: [1.5, -0.7] },
    s2: { at: [1.5, 0.7], tag: undefined },
    disk: { kind: "store", at: [2.9, -0.7], label: "Old fares", sub: "on disk", tag: { text: "2 in 100: 900 ms", tone: "bad" } },
  },
  links: ["riders <> s1,s2", "s1 <> disk", "s2 <> disk"],
  flows: ["req+res 2.4: riders > s1|s2", "slow+res 0.3: s1 > disk", "slow+res 0.3: s2 > disk"],
  note: { title: "100 searches, sorted", rows: [["average", "67 ms"], ["p50", "50 ms"], ["p95", "58 ms"], ["p99", "900 ms"]] },
});

const fan = scene({
  nodes: {
    riders: { kind: "users", at: [0, 0], count: 9, label: "Commuters" },
    s1: { kind: "server", at: [1.2, 0], label: "Search servers", load: 48, tag: { text: "19 of 20 have answered", tone: "warn" } },
    north: { kind: "external", at: [2.6, 0.6], label: "North Line", sub: "40 ms" },
    coast: { kind: "external", at: [2.6, -0.6], label: "Coast Rail", sub: "38 ms" },
    valley: { kind: "external", at: [2.6, -1.8], label: "Valley Trains", tag: { text: "900 ms today", tone: "bad" }, state: "hot" },
    rest: { kind: "external", at: [2.6, 1.8], label: "17 more", sub: "35 to 60 ms" },
  },
  links: ["riders <> s1", "s1 <> north,coast,valley,rest"],
  flows: ["req+slow 1: riders > s1", "req+res 1.8: s1 > north|coast|rest", "slow 0.6: s1 > valley"],
});

const deadline = vary(fan, {
  nodes: {
    riders: { tag: { text: "19 prices, 1 to follow", tone: "good" } },
    s1: { tag: { text: "waits 200 ms, no longer", tone: "good" } },
    valley: { tag: "shown when it arrives" },
  },
  links: ["s1 <~> valley"],
  flows: ["req+res 1.4: riders > s1", "req+res 1.8: s1 > north|coast|rest", "slow+event 0.4: s1 > valley"],
});

const ladder = scene({
  nodes: {
    here: { kind: "zone", at: [0.65, -0.65], size: [2.6, 2.6], label: "One machine" },
    s1: { kind: "server", at: [0, 0], label: "Search server" },
    memory: { kind: "cache", at: [0, -1.3], label: "Memory", sub: "0.1 µs" },
    ssd: { kind: "store", at: [1.3, -1.3], label: "SSD", sub: "100 µs" },
    next: { kind: "server", at: [2.6, 0], label: "Next machine", sub: "0.5 ms there and back" },
    sydney: { kind: "server", at: [2.6, -2.6], label: "Sydney", sub: "270 ms there and back" },
  },
  links: ["s1 <> memory", "s1 <> ssd @x", "s1 <> next", "next <~> sydney"],
  flows: ["req+res 2: s1 > memory", "req+res 1: s1 > ssd", "req+res 0.6: s1 > next", "slow+slow 0.2: next > sydney"],
  note: { title: "If memory took 1 second", rows: [["SSD", "17 minutes"], ["next machine", "83 minutes"], ["Sydney", "a month"]] },
});

const batch = scene({
  nodes: {
    riders: { kind: "users", at: [0, 0], count: 9, label: "Commuters" },
    s1: { kind: "server", at: [1.3, 0], label: "Search servers", load: 48 },
    line: { kind: "queue", at: [1.3, -1.7], label: "Collect for 100 ms", fill: [6, 8], tag: "8 searches, 1 request" },
    valley: { kind: "external", at: [2.8, -1.7], label: "Valley Trains", sub: "20 requests a second" },
    coast: { kind: "external", at: [2.8, 0], label: "19 others", sub: "one request per search" },
  },
  links: ["riders <> s1", "s1 > line", "line > valley", "s1 <> coast"],
  flows: ["req+res 1.4: riders > s1", "req+res 2: s1 > coast", "req 2: s1 > line", "write 0.4: line > valley"],
});

const finished = vary(deadline, {
  nodes: {
    riders: { tag: undefined },
    s1: { tag: { text: "never waits past 200 ms", tone: "good" }, sub: "kept half busy" },
    valley: { tag: "late, and that’s fine", state: undefined },
  },
  note: { title: "Watch these", rows: [["how long", "p50 and p99"], ["how many", "searches a second"], ["how close", "% busy"]] },
});

export const latency: Lesson = {
  id: "latency",
  title: "Latency and throughput",
  summary: "How long one request takes, how many you can handle, and why the first gets worse as the second fills up.",
  minutes: 9,
  level: "beginner",
  metrics: [
    { key: "rate", label: "Searches", unit: "/s" },
    { key: "busy", label: "Servers busy", unit: "%", warn: 75, bad: 90 },
    { key: "p50", label: "p50 latency", unit: "ms", warn: 180, bad: 400 },
    { key: "p99", label: "p99 latency", unit: "ms", warn: 280, bad: 700 },
  ],
  goals: [
    { text: "Say how a slow answer differs from too few answers per second", step: 2 },
    { text: "Know why queues appear before a server is full", step: 3 },
    { text: "Read p50 and p99, and distrust the average", step: 5 },
    { text: "Keep one slow dependency from slowing everyone", step: 7 },
    { text: "Remember what memory, disk and distance cost", step: 8 },
  ],
  reads: ["systems-at-scale/02-rough-numbers"],
  steps: [
    {
      title: "Quick at midnight, slow at eight",
      short: "Rush hour",
      kind: "problem",
      body: [
        "A train search site finds you a ticket in 50 milliseconds, if you try it at midnight. At eight in the morning the same search takes a fifth of a second for most people, and **more than a second** for the unlucky.",
        "The code is the same and so are the timetables. Something about being busy makes each search slower, even though the server isn’t quite full.",
      ],
      metrics: { rate: 76, busy: 95, p50: 190, p99: 1200 },
      scene: morning,
    },
    {
      title: "How long, and how many",
      short: "Two numbers",
      kind: "idea",
      body: [
        "[[Latency]] is how long one search takes. [[Throughput]] is how many get finished in a second. The server has four workers, each needs 50 ms per search, so together they manage 80 a second.",
        "A fifth worker would lift that to 100, and your own search would still take 50 ms. A faster query improves both. Always ask which of the two you’re being asked to fix.",
      ],
      aside: { kind: "key", text: "Searches in progress = searches per second × seconds each one spends inside. At eight o’clock that is 76 × 0.27, about 21, and only four of them have a worker. This is [[Little’s law]]." },
      metrics: { rate: 8, busy: 10, p50: 50, p99: 60 },
      scene: night,
    },
    {
      title: "The queue forms before the server is full",
      short: "Queues",
      kind: "idea",
      body: [
        "People don’t press Search at even intervals. They come in clumps, so sometimes six searches arrive while four workers are free, and two of them wait. The busier the workers, the less slack there is to clear the clump before the next one.",
        "That is why the curve bends. Going from half busy to **80%** costs little. The last few per cent cost more than everything before them. Engineers call the busy share [[utilisation]].",
      ],
      aside: { kind: "tip", text: "The exact figures depend on how uneven the arrivals and the work are. The shape of the curve doesn’t." },
      metrics: { rate: 64, busy: 80, p50: 62, p99: 300 },
      scene: curve,
    },
    {
      title: "Buy some slack",
      short: "Headroom",
      kind: "build",
      body: [
        "Add a second server. There is now room for 160 searches a second and only 76 arrive, so the queue is almost always empty and nearly every search takes its natural 50 ms.",
        "Half of what you pay for sits idle at the busiest hour. That idle half is what keeps the site quick, and it is also what carries you if one of the two servers fails.",
      ],
      changed: ["+ A second search server", "~ Busy: 95% → 48%", "~ p99 latency: 1,200 ms → 90 ms"],
      metrics: { rate: 76, busy: 48, p50: 50, p99: 90 },
      scene: two,
    },
    {
      title: "The average says all is well",
      short: "Percentiles",
      kind: "problem",
      body: [
        "A month later the fares have outgrown memory. Ninety-eight searches in a hundred still take about 50 ms; the other two dig through a disk for 900. The average moves to 67 ms, and no alarm goes off, though the riders have noticed.",
        "So sort the searches from quickest to slowest and read off positions, called [[percentiles]]. Half are quicker than the **p50**. Ninety-nine in a hundred are quicker than the **p99**, and there is the complaint.",
      ],
      metrics: { rate: 76, busy: 48, p50: 50, p99: 900 },
      scene: hidden,
    },
    {
      title: "Waiting for the slowest of twenty",
      short: "Fan-out",
      kind: "problem",
      body: [
        "More memory fixes the fares. Then the site adds live prices: every search asks twenty train companies at once and answers when the last one has replied. This is a [[fan-out]].",
        "Each company is slow once in a hundred times. But the chance that all twenty are quick is 0.99 multiplied by itself twenty times, or 82%. A rare hiccup for each of them is now a wait for **almost one rider in five**.",
      ],
      aside: { kind: "key", text: "The more parts a request touches at once, the more its typical speed is decided by their worst moments. That is why people care about [[tail latency]]." },
      metrics: { rate: 76, busy: 48, p50: 85, p99: 950 },
      scene: fan,
    },
    {
      title: "Don’t wait for the last one",
      short: "A deadline",
      kind: "build",
      body: [
        "Give the companies 200 ms. When time is up, show the prices that have arrived and add the stragglers to the page as they come in. The slow company is still slow, but it no longer holds up the other nineteen.",
        "When you can’t leave a part out, ask a second copy if the first hasn’t replied quickly, and take whichever comes first. That is a [[hedged request]]. It costs a few per cent more traffic.",
      ],
      changed: ["+ A 200 ms deadline on live prices", "~ p99 latency: 950 ms → 220 ms"],
      metrics: { rate: 76, busy: 48, p50: 85, p99: 220 },
      scene: deadline,
    },
    {
      title: "What each step costs",
      short: "The ladder",
      kind: "detail",
      body: [
        "It helps to know the rough price of going somewhere for data. Memory answers in about a tenth of a microsecond, a solid-state disk in a hundred, another machine in the same building in half a millisecond, and Sydney, from London, in 270 milliseconds.",
        "Newer hardware moves these a little. The **gaps between them** stay huge, and a design that crosses the wide ones less often wins.",
      ],
      metrics: { rate: 76, busy: 48, p50: 85, p99: 220 },
      scene: ladder,
    },
    {
      title: "Trading one for the other",
      short: "Batching",
      kind: "tradeoff",
      body: [
        "Valley Trains runs an old system that accepts 20 requests a second, though each may ask about many trips. We need 76. So collect questions for a tenth of a second and send them together: ten requests a second, about eight trips in each.",
        "[[Batching]] bought throughput and paid with latency, since most searches now wait for the batch to leave. That suits a price that can arrive late. It would ruin a search box that answers as you type.",
      ],
      changed: ["+ Searches for Valley Trains travel in groups", "~ p50 latency: 85 ms → 140 ms"],
      metrics: { rate: 76, busy: 48, p50: 140, p99: 220 },
      scene: batch,
    },
    {
      title: "Latency and throughput, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Latency is how long, throughput is how many, and a server that is nearly full makes the first one terrible. Keep some of it idle on purpose.",
        "Watch percentiles instead of averages, above all where one request fans out to many. Give slow parts a deadline. And before you tune anything, look at how many times you cross a wide gap.",
      ],
      metrics: { rate: 76, busy: 48, p50: 85, p99: 220 },
      scene: finished,
    },
  ],
};
