import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const swamped = scene({
  nodes: {
    screens: { kind: "client", at: [0, -1], label: "Bus-stop screens", sub: "400 a second", icon: "pin", tag: { text: "“No data”", tone: "bad" } },
    kai: { kind: "client", at: [0, 0.2], label: "Kai’s script", sub: "2,600 a second" },
    api: { kind: "server", at: [2.2, 0.2], label: "Bus times API", sub: "copes with 1,000", load: 100, state: "hot" },
  },
  links: ["screens > api", "kai > api"],
  flows: ["req+bad 0.8: screens > api", "req 3.2: kai > api"],
});

const counted = vary(swamped, {
  nodes: {
    screens: { tag: undefined },
    kai: { tag: { text: "429 Too Many Requests", tone: "warn" } },
    gate: { kind: "gateway", at: [1, 0.2], sub: "counts per caller" },
    api: { load: 61, state: undefined },
  },
  unlink: ["screens > api", "kai > api"],
  links: ["screens <> gate", "kai <> gate", "gate > api"],
  flows: ["req+res 0.8: screens > gate > api", "req+bad 2.2: kai > gate", "req 0.2: kai > gate > api"],
  note: {
    title: "This minute, limit 600",
    rows: [
      { label: "screen 14", value: 4, text: "12", tone: "good" },
      { label: "Ada’s phone", value: 7, text: "31", tone: "good" },
      { label: "Kai", value: 100, text: "600", tone: "bad" },
    ],
  },
});

const seam = vary(counted, {
  nodes: {
    screens: { tag: { text: "one in six fails", tone: "bad" } },
    kai: { sub: "started at 12:00:59", tag: undefined },
    gate: { sub: "new minute, new count" },
    api: { load: 100, state: "hot" },
  },
  flows: ["req+res 0.6: screens > gate > api", "req 3: kai > gate > api"],
  note: {
    title: "Kai, around 12:01:00",
    rows: [
      { label: "12:00:58", value: 0, text: "0" },
      { label: "12:00:59", value: 100, text: "600", tone: "bad" },
      { label: "12:01:00", value: 100, text: "600", tone: "bad" },
      { label: "12:01:01", value: 0, text: "0" },
    ],
  },
});

const sliding = vary(counted, {
  nodes: {
    kai: { sub: "2,600 a second", tag: { text: "429: limit reached", tone: "warn" } },
    gate: { sub: "looks back 60 seconds" },
  },
  note: { title: "At 12:01:15, for Kai", rows: [["last minute", "600"], ["still counts", "75%  → 450"], ["this minute", "+ 150"], ["total", "600, so stop"]] },
});

const bucket = scene({
  nodes: {
    ada: { kind: "phone", at: [0, 0.2], label: "Ada’s phone", sub: "20 calls at once" },
    gate: { kind: "gateway", at: [1, 0.2], sub: "one call, one token" },
    api: { kind: "server", at: [2.2, 0.2], label: "Bus times API", sub: "copes with 1,000", load: 61 },
    tokens: { kind: "queue", at: [1, 1.4], label: "Ada’s bucket", sub: "10 of 30 left", fill: [3, 9], tone: "green" },
    clock: { kind: "scheduler", at: [2.3, 1.4], label: "Refill", sub: "10 tokens a second" },
  },
  links: ["ada <> gate", "gate > api", "gate <> tokens", "clock > tokens"],
  flows: ["req+res 2: ada > gate > api", "req+res 1: gate > tokens", "event 1: clock > tokens"],
  note: {
    title: "Tokens in Ada’s bucket",
    rows: [
      { label: "waiting", value: 100, text: "30", tone: "good" },
      { label: "app opens", value: 33, text: "10", tone: "warn" },
      { label: "1 s later", value: 67, text: "20", tone: "good" },
      { label: "2 s later", value: 100, text: "30", tone: "good" },
    ],
  },
});

const twoGates = scene({
  nodes: {
    kai: { kind: "client", at: [0, 0], label: "Kai’s script", sub: "20 a second get in" },
    lb: { kind: "balancer", at: [1, 0] },
    gate: { kind: "gateway", at: [2, -1.1], label: "Gateway 1", tag: { text: "Kai: 10 a second, fine", tone: "warn" } },
    gate2: { kind: "gateway", at: [2, 1.1], label: "Gateway 2", tag: { text: "Kai: 10 a second, fine", tone: "warn" } },
    api: { kind: "server", at: [3.2, 0], label: "Bus times API", sub: "copes with 1,000", load: 62 },
  },
  links: ["kai > lb", "lb > gate,gate2", "gate > api @x", "gate2 > api @x"],
  flows: ["req 2.6: kai > lb > gate|gate2", "req 1: gate|gate2 > api"],
});

const shared = vary(twoGates, {
  nodes: {
    kai: { sub: "10 a second get in" },
    counts: { kind: "cache", at: [2, 0], label: "Shared counters", tag: { text: "Kai: 0 tokens", tone: "good" } },
    gate: { tag: undefined },
    gate2: { tag: undefined },
    api: { load: 61 },
  },
  links: ["gate <> counts | 1 ms", "gate2 <> counts | 1 ms"],
  flows: ["req 2.4: kai > lb > gate|gate2", "write+res 2: gate|gate2 > counts", "req 0.4: gate|gate2 > api"],
});

const polite = vary(counted, {
  nodes: {
    kai: { sub: "never reads the reply", tag: { text: "asks again at once", tone: "bad" } },
    ada: { kind: "phone", at: [0, 1.4], label: "Ada’s phone", sub: "waits 2 s, then asks" },
    gate: { sub: "2,590 refusals/s" },
  },
  links: ["ada <> gate"],
  flows: ["req+res 0.8: screens > gate > api", "bad+bad 2.2: kai > gate", "req+res 0.4: ada > gate"],
  note: { title: "429 Too Many Requests", rows: [["Retry-After", "2"], ["X-RateLimit-Limit", "600"], ["X-RateLimit-Remaining", "0"]] },
});

const plans = vary(counted, {
  nodes: {
    screens: { sub: "key: city-screens", tag: { text: "1,000 a second", tone: "good" } },
    kai: { sub: "key: kai-hobby", tag: { text: "10 a second", tone: "warn" } },
    school: { kind: "users", at: [0, 1.4], count: 8, label: "A school", sub: "400 phones, one address" },
    gate: { sub: "asks: whose key is it?" },
  },
  links: ["school <> gate"],
  flows: ["req+res 0.9: screens > gate > api", "req+bad 0.8: kai > gate", "req+res 0.9: school > gate > api"],
  note: { title: "What a call costs", rows: [["next bus here", "1 token"], ["plan a trip", "5 tokens"], ["whole timetable", "50 tokens"]] },
});

const open = vary(shared, {
  nodes: {
    kai: { sub: "20 a second get in" },
    counts: { state: "down", tag: { text: "no answer", tone: "bad" } },
    gate: { tag: { text: "counts on its own", tone: "warn" } },
    gate2: { tag: { text: "counts on its own", tone: "warn" } },
    api: { load: 62 },
  },
  links: ["gate x> counts", "gate2 x> counts"],
  flows: ["req 2.4: kai > lb > gate|gate2", "bad 0.6: gate|gate2 > counts !", "req 0.8: gate|gate2 > api"],
});

const snow = vary(counted, {
  nodes: {
    screens: { sub: "400 a second", tag: { text: "always first", tone: "good" } },
    riders: { kind: "users", at: [0, 0.2], count: 12, label: "Riders", sub: "1,100 a second" },
    kai: { at: [0, 1.4], label: "Hobby scripts", sub: "300 a second", tag: { text: "not today", tone: "warn" } },
    gate: { sub: "lets 950 in, no more" },
    api: { load: 95, tag: { text: "busy, but answering", tone: "warn" } },
  },
  links: ["riders <> gate"],
  flows: ["req+res 0.9: screens > gate > api", "req+res 1.2: riders > gate > api", "req+bad 1: riders > gate", "req+bad 0.7: kai > gate"],
  note: {
    title: "Snow day: 1,800 a second",
    rows: [
      { label: "screens", value: 100, text: "100%", tone: "good" },
      { label: "riders", value: 50, text: "50%", tone: "warn" },
      { label: "scripts", value: 0, text: "0%", tone: "bad" },
    ],
  },
});

const whole = vary(shared, {
  nodes: {
    kai: null,
    all: { kind: "users", at: [0, 0], count: 10, label: "Every caller", sub: "a key, a plan" },
    counts: { tag: undefined, sub: "one bucket per key" },
    api: { sub: undefined, tag: { text: "never over 95%", tone: "good" } },
  },
  links: ["all <> lb"],
  flows: ["req+res 1.8: all > lb > gate|gate2 > api", "write+res 1.4: gate|gate2 > counts", "req+bad 0.4: all > lb"],
});

export const rateLimiting: Lesson = {
  id: "rate-limiting",
  title: "Rate limiting",
  summary: "One caller can use up a service meant for a whole city. Give everyone a share, and say no politely.",
  minutes: 11,
  level: "intermediate",
  reads: ["systems-at-scale/08-fair-use-limits"],
  metrics: [
    { key: "screens", label: "Screens answered", unit: "%", warn: 99, bad: 90 },
    { key: "load", label: "API load", unit: "%", warn: 75, bad: 95 },
    { key: "kai", label: "Kai gets through", unit: "/s", warn: 50, bad: 300 },
    { key: "check", label: "Check takes", unit: "ms" },
  ],
  goals: [
    { text: "Limit each caller, and know what a fixed window misses", step: 3 },
    { text: "Allow short bursts with a token bucket", step: 5 },
    { text: "Keep one count across several gateways", step: 7 },
    { text: "Refuse in a way that helps the caller behave", step: 8 },
    { text: "Decide what happens when the limiter breaks", step: 10 },
  ],
  steps: [
    {
      title: "One script takes the whole city’s bus times",
      short: "One caller",
      kind: "problem",
      body: [
        "A city publishes live bus times through an API that copes with 1,000 requests a second. The screens at the stops need 400 of those, and riders’ phones about 200 more.",
        "Kai, a student, writes a script to draw a map of every bus. The loop has no pause in it, so it asks **2,600 times a second**. The API answers whoever it can, and two screens out of three go blank. Kai means no harm and has no idea.",
      ],
      metrics: { screens: 31, load: 100, kai: 810, check: "–" },
      scene: swamped,
    },
    {
      title: "Count, and stop at a number",
      short: "Fixed window",
      kind: "build",
      body: [
        "Give every caller a key and put a gateway in front of the API. It keeps one counter per key and per minute. Up to **600** requests go through; after that the answer is `429 Too Many Requests` until the minute is over.",
        "This is a [[fixed window]] counter, the simplest form of [[rate limiting]]. Each check adds one to a number in memory. A screen asks 12 times a minute and never notices.",
      ],
      changed: ["+ A key for every caller", "+ A gateway that allows 600 requests a minute per key"],
      metrics: { screens: 100, load: 61, kai: 10, check: 0.1 },
      scene: counted,
    },
    {
      title: "The seam between two minutes",
      short: "The seam",
      kind: "problem",
      body: [
        "The counter starts again at every full minute. Kai starts his script at 12:00:59. It gets 600 requests through before the minute ends, and another 600 straight after. Each minute is within the limit, yet **1,200 arrive within two seconds**.",
        "With the 600 a second that everybody else sends, the API is over its limit again, for a moment. A fixed window holds the average. It says little about the peak.",
      ],
      metrics: { screens: 83, load: 100, kai: 600, check: 0.1 },
      scene: seam,
    },
    {
      title: "Look back from now",
      short: "Sliding window",
      kind: "build",
      body: [
        "Ask how many requests came in the **last 60 seconds**, wherever the clock stands. This is a [[sliding window]]. Keeping the time of every request makes it exact, but costs up to 600 entries for each caller.",
        "A good approximation needs two numbers. Take this minute’s count, plus the last minute’s count times the part of it still in view. At 12:01:15 that part is 75%.",
      ],
      changed: ["~ The count looks back 60 seconds from now"],
      aside: { kind: "tip", text: "The two-number version assumes that last minute’s requests were spread evenly. They rarely were, and the error is small enough that hardly anyone minds." },
      metrics: { screens: 100, load: 61, kai: 10, check: 0.1 },
      scene: sliding,
    },
    {
      title: "A bucket of tokens",
      short: "Token bucket",
      kind: "build",
      body: [
        "A window still lets all 600 come in the first second. Allowing ten a second instead would be too strict: when Ada opens the app it makes 20 calls at once, then none for a minute.",
        "In a [[token bucket]] each call takes a token. Ada’s bucket holds 30 and gains 10 a second, so her burst goes through and the bucket is full again two seconds later. Two numbers to choose: **how big a burst**, and **how fast over time**.",
      ],
      changed: ["~ Windows → one bucket per key: 30 tokens, 10 a second"],
      aside: { kind: "tip", text: "Nothing has to tick. Store the token count and the time of the last call, and work out the refill when the next call comes." },
      metrics: { screens: 100, load: 61, kai: 10, check: 0.1 },
      scene: bucket,
    },
    {
      title: "Two gateways, two counts",
      short: "Double share",
      kind: "problem",
      body: [
        "One gateway is a risk, so the city runs two, and a balancer spreads the calls. Each gateway keeps its buckets in its own memory. Kai now has **a bucket in both** and gets twice his share.",
        "With ten gateways it would be ten times. You could divide the limit by the number of gateways, but calls are never spread perfectly, and the number changes whenever one is added.",
      ],
      metrics: { screens: 100, load: 62, kai: 20, check: 0.1 },
      scene: twoGates,
    },
    {
      title: "Put the counts in one place",
      short: "Shared count",
      kind: "build",
      body: [
        "Move the buckets into a small in-memory store that both gateways use. Each check costs a round trip of about a millisecond, and Kai is back to ten a second.",
        "Mind how it is updated. If both gateways **read** “1 token left” and then both write “0”, two calls got in on one token. The store has to read and subtract in a single step, an [[atomic operation]]. Redis can do this with a short script.",
      ],
      changed: ["+ Shared counters in memory", "~ Read, then write → one atomic step"],
      aside: { kind: "tip", text: "Let each bucket expire once it would be full anyway. Then the store holds only callers who were active in the last few seconds." },
      metrics: { screens: 100, load: 61, kai: 10, check: 1 },
      scene: shared,
    },
    {
      title: "A refusal is also an answer",
      short: "Saying no",
      kind: "detail",
      body: [
        "`429` tells the caller that the request was fine and there were too many of them. Add a `Retry-After` header that says when to come back, and show how much of the limit is left on every reply, refused or not.",
        "Ada’s app reads this and waits. Kai’s loop ignores it and asks again at once. Refusing him is **cheap**, though it still costs something, so callers who keep hammering are often blocked for a few minutes.",
      ],
      changed: ["+ Retry-After on every refusal", "+ Remaining allowance on every reply"],
      metrics: { screens: 100, load: 61, kai: 10, check: 1 },
      scene: polite,
    },
    {
      title: "Who are you counting?",
      short: "Keys and plans",
      kind: "build",
      body: [
        "Counting by network address is tempting, because it needs no sign-up. But a school with 400 phones shares **one address** and would be shut out by lunchtime, while somebody with 400 addresses would never be stopped. Count by key or account, and use addresses only for callers you can’t identify.",
        "Then a limit can belong to a plan. The screens get 1,000 a second, a hobby key gets 10. And calls that cost more take more tokens.",
      ],
      changed: ["~ Limits belong to a key and its plan", "+ Expensive calls take more tokens"],
      metrics: { screens: 100, load: 61, kai: 10, check: 1 },
      scene: plans,
    },
    {
      title: "And if the counter store is down?",
      short: "Open or closed",
      kind: "tradeoff",
      body: [
        "Every request now asks the shared store first. When it dies, the gateways have to choose. They can [[fail open]], letting everyone in and hoping, or [[fail closed]], refusing everyone and blanking the screens over a counter.",
        "For bus times, open is right. The city’s gateways **count on their own** until the store is back, so Kai gets 20 a second for a while. For password attempts or text messages that cost money, closed is safer.",
      ],
      aside: { kind: "careful", text: "Give the check a short timeout, a few milliseconds. A slow counter store otherwise slows down every request in the city." },
      metrics: { screens: 100, load: 62, kai: 20, check: 0.1 },
      scene: open,
    },
    {
      title: "Everyone behaves, and it’s still too much",
      short: "Load shedding",
      kind: "detail",
      body: [
        "It snows, and the whole city looks up its bus. Nobody is over their limit, but together they ask 1,800 times a second. Limits per caller don’t help here.",
        "So the gateway also watches the total. At **950 a second** it starts turning calls away, the least important first: scripts, then some riders, never the screens. This is [[load shedding]]. Serving half of the riders quickly beats serving all of them never.",
      ],
      changed: ["+ A cap on the total, with priorities"],
      metrics: { screens: 100, load: 95, kai: 0, check: 1 },
      scene: snow,
    },
    {
      title: "Rate limiting, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Count per key, allow short bursts, hold the average. Keep the counts in one shared place and change them in one step.",
        "Refuse early and cheaply, and say when to come back. Decide in advance what happens when the limiter itself is down, and keep a cap on the total for the days when everyone comes at once.",
      ],
      aside: { kind: "key", text: "A limit is a promise in both directions: this much you may use, and this much will still be there when you need it." },
      metrics: { screens: 100, load: 61, kai: 10, check: 1 },
      scene: whole,
    },
  ],
};
