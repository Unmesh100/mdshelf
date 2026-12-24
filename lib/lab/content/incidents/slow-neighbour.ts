import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    gardeners: { kind: "users", at: [0, 0], count: 11, label: "Gardeners", sub: "250 pages a second" },
    web: { kind: "server", at: [1, 0], label: "Web servers", sub: "processors at 9%", state: "hot", tag: { text: "400 of 400 threads taken", tone: "bad" } },
    db: { kind: "db", at: [2, 0], label: "Shop database", load: 6 },
    box: { kind: "service", at: [3.25, -1.1], label: "“Goes well with”", sub: "the suggestion box", tone: "ochre", tag: { text: "12 s to answer", tone: "bad" } },
  },
  links: ["gardeners <> web", "web <> db", "web <> box @y"],
  flows: ["req+bad 1.8: gardeners > web", "slow+slow 1.4: web > box", "req+res 0.2: web > db"],
});

const restarted = vary(start, {
  nodes: {
    web: { sub: "one of four restarting", tag: { text: "full again after 3 s", tone: "bad" } },
  },
  note: {
    title: "Threads in use",
    rows: [
      { label: "restart", value: 2, text: "0", tone: "good" },
      { label: "1 s later", value: 38, text: "150", tone: "good" },
      { label: "2 s later", value: 75, text: "300", tone: "warn" },
      { label: "3 s later", value: 100, text: "400", tone: "bad" },
    ],
  },
});

const doubled = vary(start, {
  nodes: {
    web: { sub: "servers 1 to 4", tag: { text: "all taken", tone: "bad" } },
    web2: { kind: "server", at: [1, 1.1], label: "Web servers", sub: "servers 5 to 8", state: "hot", tag: { text: "all taken too", tone: "bad" } },
    box: { state: "hot", tag: { text: "24 s to answer", tone: "bad" } },
  },
  links: ["gardeners <> web2", "web2 <> db @x", "web2 <> box @x"],
  flows: ["req+bad 2: gardeners > web|web2", "slow+slow 1: web > box", "slow+slow 1: web2 > box"],
  note: {
    title: "Threads",
    rows: [
      { label: "before", value: 22, text: "400" },
      { label: "now", value: 44, text: "800", tone: "warn" },
      { label: "needed", value: 100, text: "1,800", tone: "bad" },
    ],
  },
});

const pool = vary(start, {
  nodes: {
    web: { sub: "360 threads for the rest", state: undefined, tag: { text: "65 of 400 threads in use", tone: "good" } },
    db: { load: 28 },
    guard: { kind: "queue", at: [2, -1.1], label: "Threads for the box", sub: "40, all waiting", tone: "blue", fill: [8, 8], tag: { text: "full: page without a box", tone: "warn" } },
  },
  unlink: ["web > box"],
  links: ["web <> guard", "guard > box"],
  flows: ["req+res 2: gardeners > web", "req+res 1.4: web > db", "slow 0.3: web > guard > box", "bad 0.8: web > guard !"],
});

const breaker = vary(start, {
  nodes: {
    web: { sub: "nobody waits for the box", state: undefined, tag: { text: "25 of 400 threads in use", tone: "good" } },
    db: { load: 28 },
    guard: { kind: "gateway", at: [2, -1.1], label: "Circuit breaker", sub: "open, one test per 10 s", icon: "bolt", tag: { text: "“no box” in 1 ms", tone: "good" } },
    box: { tag: { text: "left alone to recover", tone: "warn" } },
  },
  unlink: ["web > box"],
  links: ["web <> guard", "guard x> box"],
  flows: ["req+res 2: gardeners > web", "req+res 1.4: web > db", "req+bad 1: web > guard", "ping 0.2: guard > box !"],
});

const retried = vary(start, {
  nodes: {
    web: { sub: "8 s per product page", tag: { text: "400 of 400 threads taken", tone: "bad" } },
    box: { state: "hot", tag: { text: "196 calls/s, up from 33", tone: "bad" } },
  },
  flows: ["req+bad 1.6: gardeners > web", "req+bad 3: web > box", "req+res 0.3: web > db"],
  note: { title: "One product page", rows: [["first try", "2 s, nothing"], ["second", "2 s, nothing"], ["third", "2 s, nothing"], ["fourth", "2 s, nothing"]] },
});

export const slowNeighbour: Incident = {
  kind: "incident",
  id: "slow-neighbour",
  title: "The slow neighbour",
  blurb: "A garden shop’s whole website hangs, and the servers have almost nothing to do.",
  level: "intermediate",
  minutes: 4,
  lesson: "retries",
  brief: [
    "It is the first warm Saturday of spring, and a garden shop’s website hangs. Product pages, search, even the login page: most of them load for half a minute and then fail.",
    "All **400 request threads** are taken, yet the web servers’ processors are at 9% and the database is nearly idle. One other graph looks odd. “Goes well with”, a box of suggestions at the foot of the product pages, comes from a service that normally answers in 40 ms. Today it takes **12 seconds**.",
  ],
  ask: "What do you change first?",
  gauges: [
    { key: "ok", label: "Pages that load", unit: "%", warn: 99, bad: 95 },
    { key: "threads", label: "Threads in use", unit: "%", warn: 60, bad: 90 },
    { key: "p99", label: "p99 page time", unit: "s", warn: 1, bad: 5 },
  ],
  start: { scene: start, values: { ok: 22, threads: 100, p99: 30 } },
  options: [
    {
      text: "Restart the web servers one after another, so that the stuck threads are freed",
      verdict: "bad",
      title: "Good for three seconds",
      why: [
        "A fresh set of servers has 400 free threads. But 150 product pages arrive every second, and each hands its thread to a call that takes 12 seconds. After **three seconds** they are all gone again.",
        "Meanwhile one server in four is always starting up. The restart cleared the threads and left the thing they were waiting for as it was.",
      ],
      scene: restarted,
      values: { ok: 20, threads: 100, p99: 30 },
    },
    {
      text: "Double the web servers from four to eight, since every thread they have is in use",
      verdict: "bad",
      title: "Twice as many threads, all waiting",
      why: [
        "At 150 calls a second and 12 seconds each, the site would need **1,800 threads** to keep up. Eight servers have 800, and the new ones fill within seconds.",
        "The suggestion service had 400 calls open at once and now has 800, so it slows to 24 seconds. You pay for twice the machines and serve about as many pages as before.",
      ],
      scene: doubled,
      values: { ok: 24, threads: 100, p99: 30 },
    },
    {
      text: "Set 40 threads aside for the suggestion box, and leave the box out when all 40 are taken",
      verdict: "ok",
      title: "The rest of the site is safe",
      why: [
        "The calls are as slow as before, but no more than 40 can be open at once. The other 360 threads go on serving search, login and checkout, and nearly every product page appears at once without its box. This is a **bulkhead**, and worth having.",
        "Real people are waiting on those 40 threads, though. Three product pages a second still hang for 12 seconds, and the struggling service never gets a pause.",
      ],
      scene: pool,
      values: { ok: 98.7, threads: 16, p99: 12 },
    },
    {
      text: "Stop waiting for the box after 300 ms, and stop asking for a while when most calls fail",
      verdict: "best",
      title: "A missing box, and a working shop",
      why: [
        "The service normally answers in 40 ms, so after 300 it is fair to go on without it. The page is sent with no box, and its thread is free again.",
        "When most recent calls have failed, a **circuit breaker** refuses new ones at once for ten seconds, then lets a single call through as a test. Pages no longer pay even the 300 ms, and the service gets the quiet it needs to recover. If somebody has built a switch that hides the box, use that today and add this on Monday.",
      ],
      scene: breaker,
      values: { ok: 99.9, threads: 6, p99: 0.4 },
    },
    {
      text: "Give up on a suggestion after 2 seconds, and try up to three more times before going on",
      verdict: "bad",
      title: "Eight seconds instead of twelve",
      why: [
        "Four tries of 2 seconds hold a thread for 8. At 150 product pages a second that takes **1,200 threads**, three times what there is, so everybody still queues for one.",
        "Every page now makes four calls, and the service goes on working at answers nobody is waiting for. Retries help with failures that are rare and brief. This one is neither.",
      ],
      scene: retried,
      values: { ok: 33, threads: 100, p99: 30 },
    },
  ],
  takeaway: "Waiting uses up threads as surely as work does. Give every optional call a short limit, and decide in advance what the page looks like without it.",
  see: "retries/7",
};
