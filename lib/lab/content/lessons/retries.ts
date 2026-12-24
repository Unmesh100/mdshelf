import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const start = scene({
  nodes: {
    eaters: { kind: "users", at: [0, 0], count: 11, label: "Hungry people", sub: "100 orders a second" },
    checkout: { kind: "server", at: [1, 0], label: "Checkout", load: 100, state: "hot", tag: { text: "200 of 200 threads", tone: "bad" } },
    orders: { kind: "db", at: [2, 0], label: "Orders", load: 12 },
    points: { kind: "service", at: [2, -1], label: "Loyalty points", icon: "coin", tone: "ochre", tag: { text: "20 s to answer", tone: "bad" } },
  },
  links: ["eaters <> checkout", "checkout > orders", "checkout <> points"],
  flows: ["req+slow 1.6: eaters > checkout", "slow 1.6: checkout > points"],
});

const timeout = vary(start, {
  nodes: {
    checkout: { load: 15, state: undefined, tag: { text: "30 of 200 threads", tone: "good" } },
    orders: { load: 38 },
    points: { tag: { text: "still slow", tone: "warn" } },
  },
  links: ["checkout <> points | up to 300 ms"],
  flows: ["req+res 1.4: eaters > checkout", "write 1.2: checkout > orders", "slow+bad 1: checkout > points"],
  note: {
    title: "How long points take",
    rows: [
      { label: "typical", value: 8, text: "30 ms", tone: "good" },
      { label: "slowest 1%", value: 32, text: "120 ms", tone: "good" },
      { label: "we give up", value: 80, text: "300 ms", tone: "warn" },
    ],
  },
});

const retry = vary(timeout, {
  nodes: {
    checkout: { load: 4, tag: undefined },
    points: { label: "Points 1", tag: { text: "fine", tone: "good" } },
    points2: { kind: "service", at: [2, -2], label: "Points 2", icon: "coin", tone: "ochre", state: "down", tag: { text: "restarting", tone: "warn" } },
  },
  links: ["checkout <> points", "checkout x> points2 @z"],
  flows: ["req+res 1.4: eaters > checkout", "write 1.2: checkout > orders", "bad 0.4: checkout > points2 !", "req+res 1.3: checkout > points"],
  note: { title: "One order", rows: ["1  ask Points 2: refused", "2  wait a moment", "3  ask Points 1: 240 points"] },
});

const storm = vary(retry, {
  nodes: {
    checkout: { load: 60, tag: { text: "4 tries per order", tone: "warn" } },
    points: { load: 100, state: "hot", tag: { text: "400 calls a second", tone: "bad" } },
    points2: { state: "hot", load: 100, tag: { text: "can’t get up", tone: "bad" } },
  },
  links: ["checkout <> points2 @z"],
  flows: ["req+slow 1: eaters > checkout", "write 0.6: checkout > orders", "req+bad 2.4: checkout > points", "req+bad 1.6: checkout > points2"],
});

const backoff = vary(storm, {
  nodes: {
    checkout: { load: 38, tag: { text: "retries, spread out", tone: "good" } },
    points: { load: 92, tag: { text: "220 a second, no waves", tone: "warn" } },
    points2: { load: 92, tag: undefined },
  },
  flows: ["req+res 1: eaters > checkout", "write 0.8: checkout > orders", "req+bad 1.2: checkout > points", "req+bad 0.8: checkout > points2"],
  note: {
    title: "Wait before each retry",
    rows: [
      { label: "first", value: 14, text: "0–100 ms", tone: "good" },
      { label: "second", value: 28, text: "0–200 ms", tone: "good" },
      { label: "third", value: 56, text: "0–400 ms", tone: "warn" },
    ],
  },
});

const budget = vary(retry, {
  nodes: {
    checkout: { load: 14, tag: { text: "10 retries/s, max", tone: "good" } },
    points: { load: 55, state: undefined, tag: { text: "110 calls a second", tone: "good" } },
    points2: { state: undefined, load: 55, tag: undefined },
  },
  links: ["checkout <> points2 @z"],
  flows: ["req+res 1.3: eaters > checkout", "write 1.2: checkout > orders", "req+res 0.8: checkout > points", "req+res 0.8: checkout > points2"],
  note: {
    title: "Calls a second, all failing",
    rows: [
      { label: "no retries", value: 25, text: "100", tone: "good" },
      { label: "budget 10%", value: 28, text: "110", tone: "good" },
      { label: "3 each", value: 100, text: "400", tone: "bad" },
    ],
  },
});

const breaker = vary(start, {
  nodes: {
    checkout: { load: 4, state: undefined, tag: undefined },
    orders: { load: 38 },
    fuse: { kind: "gateway", at: [2, -1], label: "Circuit breaker", sub: "open for 10 s", icon: "bolt", tag: { text: "answers “no” in 1 ms", tone: "good" } },
    points: { at: [3, -1], state: "down", tag: { text: "left alone to recover", tone: "warn" } },
  },
  unlink: ["checkout > points"],
  links: ["checkout <> fuse", "fuse x> points"],
  flows: ["req+res 1.4: eaters > checkout", "write 1.2: checkout > orders", "req+bad 1.2: checkout > fuse", "ping 0.2: fuse > points !"],
  note: { title: "The breaker’s three states", rows: [["closed", "calls go through"], ["open", "refused at once"], ["half open", "one call, to test"]] },
});

const fallback = vary(breaker, {
  nodes: {
    fuse: { tag: undefined },
    later: { kind: "queue", at: [2, 1], label: "Points to add", fill: [5, 8], tag: { text: "added when it’s back", tone: "good" } },
    checkout: { tag: { text: "“Points will follow”", tone: "good" } },
    points: { tag: undefined, sub: "still down" },
  },
  links: ["checkout > later @y"],
  flows: ["req+res 1.4: eaters > checkout", "write 1.2: checkout > orders", "event 1: checkout > later", "req+bad 0.8: checkout > fuse"],
});

const bulkhead = vary(start, {
  nodes: {
    checkout: { at: [0.9, 0], load: 9, state: undefined, tag: undefined },
    poolA: { kind: "queue", at: [2.1, -1.2], label: "Threads for points", tone: "blue", fill: [8, 8], sub: "20, all waiting", tag: { text: "full: refuse the next", tone: "warn" } },
    poolB: { kind: "queue", at: [2.1, 0], label: "Threads for orders", tone: "blue", fill: [2, 10], sub: "180, mostly free" },
    points: { at: [3.4, -1.2], state: undefined, tag: { text: "slow again", tone: "bad" } },
    orders: { at: [3.4, 0], load: 38 },
  },
  unlink: ["checkout > orders", "checkout > points"],
  links: ["checkout > poolA,poolB", "poolA > points", "poolB > orders"],
  flows: ["req+res 1.4: eaters > checkout", "slow 0.3: checkout > poolA > points", "bad 0.8: checkout > poolA !", "write 1.4: checkout > poolB > orders"],
});

const tooTight = vary(timeout, {
  nodes: {
    checkout: { load: 4, tag: { text: "gives up after 60 ms", tone: "bad" } },
    points: { tag: { text: "working normally", tone: "good" }, load: 30 },
    orders: { tag: undefined },
  },
  links: ["checkout <> points | up to 60 ms"],
  flows: ["req+res 1.4: eaters > checkout", "write 1.2: checkout > orders", "req+res 0.9: checkout > points", "bad 0.3: checkout > points !"],
  note: {
    title: "Good calls thrown away",
    rows: [
      { label: "60 ms", value: 80, text: "8%", tone: "bad" },
      { label: "120 ms", value: 10, text: "1%", tone: "warn" },
      { label: "300 ms", value: 2, text: "0.1%", tone: "good" },
    ],
  },
});

const finished = vary(fallback, {
  nodes: {
    fuse: { sub: "closed", tag: undefined },
    points: { state: undefined, sub: "one try, one retry", tag: undefined },
    checkout: { tag: undefined },
    later: { fill: [1, 8], tag: undefined },
  },
  links: ["fuse <> points | up to 300 ms", "later ~> points @x"],
  flows: ["req+res 1.4: eaters > checkout", "write 1.2: checkout > orders", "req+res 1.2: checkout > fuse > points", "event 0.3: checkout > later"],
});

export const retries: Lesson = {
  id: "retries",
  title: "Timeouts and retries",
  summary: "What to do when a service you depend on is slow, so that its bad evening doesn’t become yours.",
  minutes: 11,
  level: "intermediate",
  metrics: [
    { key: "ok", label: "Orders placed", unit: "%", warn: 99, bad: 95 },
    { key: "wait", label: "Threads waiting", warn: 100, bad: 180 },
    { key: "calls", label: "Calls to points", unit: "/s", warn: 150, bad: 300 },
  ],
  goals: [
    { text: "Work out how one slow call uses up every thread", step: 1 },
    { text: "Retry without making a bad moment worse", step: 6 },
    { text: "Stop calling something that is clearly down", step: 7 },
    { text: "Keep selling while a side feature is broken", step: 9 },
  ],
  reads: ["systems-at-scale/07-when-things-fail"],
  steps: [
    {
      title: "Nobody can order pizza because of the points",
      short: "Slow, not down",
      kind: "problem",
      body: [
        "It is Friday night at a pizza chain, 100 orders a second. Checkout asks a loyalty service how many points each order earns. That usually takes 30 ms, so about three of its 200 threads are waiting at any time.",
        "Tonight the loyalty service takes **20 seconds**. A hundred new threads get stuck every second, and two seconds later none are left. The orders database is idle, and nobody can buy a pizza.",
      ],
      aside: { kind: "key", text: "Threads waiting = calls per second × seconds each. At 100 a second and 20 s that is 2,000, ten times what checkout has." },
      metrics: { ok: 10, wait: 200, calls: 10 },
      scene: start,
    },
    {
      title: "Decide how long you are willing to wait",
      short: "Timeout",
      kind: "build",
      body: [
        "Give every call a [[timeout]]. After 300 ms checkout stops waiting, takes its thread back and shows an error for the points. Now 30 threads are busy at worst, and most orders go through; a few customers see the error and leave.",
        "Pick the number from measurements. Ninety-nine calls in a hundred finish within 120 ms, so 300 ms gives slow ones a fair chance. Many libraries wait **for ever** unless you say otherwise.",
      ],
      changed: ["+ A 300 ms limit on calls to the loyalty service"],
      aside: { kind: "tip", text: "If a customer waits two seconds in all, tell each service how much of that remains. A service can then skip work nobody is waiting for any more." },
      metrics: { ok: 96, wait: 30, calls: 100 },
      scene: timeout,
    },
    {
      title: "Ask again, once",
      short: "Retry",
      kind: "build",
      body: [
        "The slowness passes. What remains is ordinary bad luck: one of the two loyalty servers restarts now and then, and 2% of calls fail. A second try usually lands on the healthy one. If failures are independent, one [[retry]] turns 2% into 2% of 2%, or **0.04%**.",
        "Only retry what may work next time, such as a refused connection or a timeout. “No such customer” will be as true on the second try as on the first. And be sure that doing it twice does no harm.",
      ],
      changed: ["+ One retry, on the other server if possible"],
      metrics: { ok: 99.9, wait: 4, calls: 102 },
      scene: retry,
    },
    {
      title: "Helpful retries knock it over again",
      short: "Retry storm",
      kind: "problem",
      body: [
        "One retry worked so well that somebody raised it to three. Next Friday the loyalty service is overloaded and every call fails, so each order now makes four of them: 400 a second instead of 100.",
        "The service can’t recover under four times its normal load, so calls keep failing and the retries keep coming. This is a [[retry storm]]. It gets worse with layers: three layers that each try four times turn one tap into **64 calls**.",
      ],
      metrics: { ok: 91, wait: 120, calls: 400 },
      scene: storm,
    },
    {
      title: "Wait longer each time, and not in step",
      short: "Backoff, jitter",
      kind: "build",
      body: [
        "Double the wait before each retry: 100, 200, 400 ms, up to a ceiling of two seconds. This is [[exponential backoff]], and it gives a struggling service room to breathe.",
        "Backoff alone has a flaw. Calls that failed together wait the same time and come back together, in waves. So pick a **random** moment between zero and the limit. That randomness is called [[jitter]], and it turns the waves into a steady trickle. Some calls start to get through.",
      ],
      changed: ["+ Longer waits before each retry", "+ A random part in every wait"],
      aside: { kind: "careful", text: "These waits happen while a customer watches. In a checkout there is time for one retry. The long, patient schedules belong in background jobs." },
      metrics: { ok: 94, wait: 76, calls: 220 },
      scene: backoff,
    },
    {
      title: "Put a cap on retries as a whole",
      short: "Retry budget",
      kind: "build",
      body: [
        "If nothing gets an answer, spreading retries out doesn’t reduce them: it is 400 calls a second again. So checkout keeps a [[retry budget]]. Retries may add at most **10%** to its normal calls, and once that is used up, failures are final.",
        "A small hiccup still gets its second chance. In a real outage the loyalty service sees 110 calls a second instead of 400. Give only one layer the right to retry, usually the one closest to the failing call.",
      ],
      changed: ["+ Retries limited to 10% of calls", "- Retries in every other layer"],
      metrics: { ok: 96, wait: 33, calls: 110 },
      scene: budget,
    },
    {
      title: "Stop asking for a while",
      short: "Circuit breaker",
      kind: "build",
      body: [
        "The loyalty service goes down completely. Every order still spends 300 ms finding that out again. A [[circuit breaker]] remembers: when half of the last 100 calls have failed it **opens**, and for ten seconds every call is refused at once.",
        "Then it lets one call through as a test. If that works, the breaker closes and traffic returns. If it doesn’t, ten more seconds. Checkout stays fast and the loyalty service restarts in peace.",
      ],
      changed: ["+ A circuit breaker around the loyalty service"],
      metrics: { ok: 96, wait: 1, calls: 0.1 },
      scene: breaker,
    },
    {
      title: "Sell the pizza anyway",
      short: "Fallback",
      kind: "build",
      body: [
        "Fast errors are still errors, and some customers walk away. Decide what the page says without an answer. Here a [[fallback]] is easy: “Your points will follow”, and the order number goes in a queue to be handled later.",
        "This is [[graceful degradation]]. Go through each dependency and ask whether the pizza can be sold without it. Points, recommendations and photographs: yes. **Payment: no**, and there an honest error beats a guess.",
      ],
      changed: ["+ A message instead of an error", "+ A queue of points to add later"],
      metrics: { ok: 99.9, wait: 1, calls: 0.1 },
      scene: fallback,
    },
    {
      title: "Give each dependency its own share",
      short: "Bulkhead",
      kind: "build",
      body: [
        "A breaker takes a moment to notice. Until then a slow call can still pull in threads that other work needs. So divide them: **20** for the loyalty service, 180 for everything else.",
        "When the loyalty service slows down, its calls would like 30 threads. They get 20, and the next one goes straight to the fallback. Orders never notice. It is named a [[bulkhead]], after the walls that keep one flooded compartment from sinking a ship.",
      ],
      changed: ["~ 200 shared threads → 20 for points, 180 for the rest"],
      metrics: { ok: 99.9, wait: 20, calls: 67 },
      scene: bulkhead,
    },
    {
      title: "Every limit is a guess about normal",
      short: "Choosing limits",
      kind: "tradeoff",
      body: [
        "A timeout that is too long protects nothing. One that is too short breaks a healthy service: at 60 ms, **8%** of perfectly good answers are thrown away, and each becomes a retry on top.",
        "The same goes for the rest. A nervous breaker opens over a blip, and small pools refuse calls on a busy day. Start generous, take the numbers from real traffic, and check them again when that traffic changes.",
      ],
      aside: { kind: "tip", text: "Test it on purpose. Add 20 seconds of delay to the loyalty service in a test environment and see whether you can still buy a pizza." },
      metrics: { ok: 99.2, wait: 4, calls: 108 },
      scene: tooTight,
    },
    {
      title: "Timeouts and retries, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Never wait without a limit. Retry once, after a random pause, only if it is safe, and only while failures are rare.",
        "When they are not rare, stop asking, say something sensible, and keep the damage inside a fixed share of your threads. Then a broken extra stays an extra.",
      ],
      aside: { kind: "key", text: "A slow dependency does more harm than a dead one. The dead one gives your threads back." },
      metrics: { ok: 99.9, wait: 4, calls: 102 },
      scene: finished,
    },
  ],
};
