import type { Lab } from "../../types";

/* ------------------------------------------------------------ step 1: one bucket */

const bucketStarter = `"use strict";

/**
 * A bucket of tokens. It starts full, holds at most \`capacity\` tokens and
 * gains \`refillPerSecond\` tokens every second. A request takes \`cost\` tokens.
 * \`clock()\` returns the time now, in seconds.
 */
class TokenBucket {
  constructor({ capacity, refillPerSecond, clock }) {
    this.capacity = capacity;
    this.refillPerSecond = refillPerSecond;
    this.clock = clock;
  }

  /** How many tokens the bucket holds now. */
  tokens() {
    return 0;
  }

  /** Take \`cost\` tokens and return true, or take nothing and return false. */
  tryTake(cost = 1) {
    return false;
  }

  /** Seconds until \`cost\` tokens will be there: 0 if they are there now. */
  retryAfter(cost = 1) {
    return 0;
  }
}

module.exports = { TokenBucket };
`;

const bucketSolution = `"use strict";

/**
 * A bucket of tokens. It starts full, holds at most \`capacity\` tokens and
 * gains \`refillPerSecond\` tokens every second. A request takes \`cost\` tokens.
 * \`clock()\` returns the time now, in seconds.
 */
class TokenBucket {
  constructor({ capacity, refillPerSecond, clock }) {
    this.capacity = capacity;
    this.refillPerSecond = refillPerSecond;
    this.clock = clock;
    this.level = capacity;     // tokens in the bucket when they were last counted
    this.countedAt = clock();  // when that was
  }

  /** Add what has grown since the last count. Nothing is added if the clock went back. */
  refill() {
    const now = this.clock();
    if (now > this.countedAt) {
      const grown = (now - this.countedAt) * this.refillPerSecond;
      this.level = Math.min(this.capacity, this.level + grown);
      this.countedAt = now;
    }
  }

  /** How many tokens the bucket holds now. */
  tokens() {
    this.refill();
    return this.level;
  }

  /** Take \`cost\` tokens and return true, or take nothing and return false. */
  tryTake(cost = 1) {
    this.refill();
    if (this.level < cost) return false;
    this.level -= cost;
    return true;
  }

  /** Seconds until \`cost\` tokens will be there: 0 if they are there now. */
  retryAfter(cost = 1) {
    if (cost > this.capacity) return Infinity; // the bucket can never hold that many
    this.refill();
    if (this.level >= cost) return 0;
    return (cost - this.level) / this.refillPerSecond;
  }
}

module.exports = { TokenBucket };
`;

const demo1 = `"use strict";
const { TokenBucket } = require("./bucket");

let now = 0;
const bucket = new TokenBucket({ capacity: 5, refillPerSecond: 1, clock: () => now });

const answers = [];
for (let i = 0; i < 7; i++) answers.push(bucket.tryTake());
console.log("seven requests at 0s:", answers.join(" "));        // five true, then two false
console.log("come back in", bucket.retryAfter(), "s");          // 1

now = 2.5;
console.log("tokens at 2.5s:", bucket.tokens());                // 2.5
console.log("a request costing 3 at 2.5s:", bucket.tryTake(3)); // false
console.log("wait for it:", bucket.retryAfter(3), "s");         // 0.5
`;

/* ------------------------------------------------------------ step 2: one bucket each */

const fairStarter = `"use strict";
const { TokenBucket } = require("./bucket");

/**
 * Gives every client its own token bucket, so a client that sends too much
 * uses up only its own allowance. \`limitsFor(client)\` returns that client's
 * { capacity, refillPerSecond }.
 */
class FairShare {
  constructor({ clock, limitsFor }) {
    this.clock = clock;
    this.limitsFor = limitsFor;
    this.buckets = new Map(); // client -> TokenBucket
  }

  /** May this client's request go ahead? Returns { allowed, retryAfter }. */
  allow(client, cost = 1) {
    return { allowed: false, retryAfter: 0 };
  }

  /** How many clients have a bucket at the moment. */
  tracked() {
    return 0;
  }

  /** Forget every client whose bucket is full again. Returns how many were forgotten. */
  sweep() {
    return 0;
  }
}

module.exports = { FairShare };
`;

const fairSolution = `"use strict";
const { TokenBucket } = require("./bucket");

/**
 * Gives every client its own token bucket, so a client that sends too much
 * uses up only its own allowance. \`limitsFor(client)\` returns that client's
 * { capacity, refillPerSecond }.
 */
class FairShare {
  constructor({ clock, limitsFor }) {
    this.clock = clock;
    this.limitsFor = limitsFor;
    this.buckets = new Map(); // client -> TokenBucket
  }

  bucketFor(client) {
    let bucket = this.buckets.get(client);
    if (!bucket) {
      const { capacity, refillPerSecond } = this.limitsFor(client);
      bucket = new TokenBucket({ capacity, refillPerSecond, clock: this.clock });
      this.buckets.set(client, bucket);
    }
    return bucket;
  }

  /** May this client's request go ahead? Returns { allowed, retryAfter }. */
  allow(client, cost = 1) {
    const bucket = this.bucketFor(client);
    if (bucket.tryTake(cost)) return { allowed: true, retryAfter: 0 };
    return { allowed: false, retryAfter: bucket.retryAfter(cost) };
  }

  /** How many clients have a bucket at the moment. */
  tracked() {
    return this.buckets.size;
  }

  /** Forget every client whose bucket is full again. Returns how many were forgotten. */
  sweep() {
    let forgotten = 0;
    for (const [client, bucket] of this.buckets) {
      // A full bucket behaves exactly like a new one, so nothing is lost.
      if (bucket.tokens() >= bucket.capacity) {
        this.buckets.delete(client);
        forgotten += 1;
      }
    }
    return forgotten;
  }
}

module.exports = { FairShare };
`;

const demo2 = `"use strict";
const { FairShare } = require("./fair");

let now = 0;
const plans = { "school-app": { capacity: 20, refillPerSecond: 5 } };
const limiter = new FairShare({
  clock: () => now,
  limitsFor: (client) => plans[client] || { capacity: 4, refillPerSecond: 1 },
});

let allowed = 0;
for (let i = 0; i < 50; i++) if (limiter.allow("busy-bot").allowed) allowed++;
console.log("busy-bot sent 50, allowed:", allowed);                  // 4
console.log("bin-reminder:", limiter.allow("bin-reminder"));          // allowed: its own bucket
console.log("busy-bot again:", limiter.allow("busy-bot"));            // refused, retry in 1s
console.log("clients tracked:", limiter.tracked());                   // 2

now = 60;
console.log("forgotten after a quiet minute:", limiter.sweep());      // 2
console.log("clients tracked:", limiter.tracked());                   // 0
`;

/* ------------------------------------------------------------ step 3: windows */

const fixedGiven = `"use strict";

/**
 * Given, for comparison: at most \`limit\` requests in each window of
 * \`windowSeconds\`, with windows counted from the clock's zero.
 */
class FixedWindow {
  constructor({ limit, windowSeconds, clock }) {
    this.limit = limit;
    this.windowSeconds = windowSeconds;
    this.clock = clock;
    this.window = null;
    this.count = 0;
  }

  tryTake() {
    const window = Math.floor(this.clock() / this.windowSeconds);
    if (window !== this.window) {
      this.window = window; // a new window starts empty
      this.count = 0;
    }
    if (this.count >= this.limit) return false;
    this.count += 1;
    return true;
  }
}

module.exports = { FixedWindow };
`;

const slidingStarter = `"use strict";

/**
 * Close to "at most \`limit\` requests in any \`windowSeconds\`", from two counts:
 * the current fixed window's and the one before it.
 */
class SlidingCounter {
  constructor({ limit, windowSeconds, clock }) {
    this.limit = limit;
    this.windowSeconds = windowSeconds;
    this.clock = clock;
  }

  /** Count this request and return true if it fits, or return false. */
  tryTake() {
    return false;
  }
}

module.exports = { SlidingCounter };
`;

const slidingSolution = `"use strict";

/**
 * Close to "at most \`limit\` requests in any \`windowSeconds\`", from two counts:
 * the current fixed window's and the one before it.
 */
class SlidingCounter {
  constructor({ limit, windowSeconds, clock }) {
    this.limit = limit;
    this.windowSeconds = windowSeconds;
    this.clock = clock;
    this.window = null; // number of the current fixed window
    this.current = 0;   // allowed in the current window
    this.previous = 0;  // allowed in the window just before it
  }

  /** Count this request and return true if it fits, or return false. */
  tryTake() {
    const now = this.clock();
    const window = Math.floor(now / this.windowSeconds);
    if (window !== this.window) {
      // Only the window immediately before counts; after a longer gap the past is empty.
      const follows = this.window !== null && window === this.window + 1;
      this.previous = follows ? this.current : 0;
      this.current = 0;
      this.window = window;
    }
    const into = (now - window * this.windowSeconds) / this.windowSeconds; // 0 to 1
    const estimate = this.previous * (1 - into) + this.current;
    if (estimate + 1 > this.limit) return false;
    this.current += 1;
    return true;
  }
}

module.exports = { SlidingCounter };
`;

const measureStarter = `"use strict";

/**
 * The most times that fall in any stretch [start, start + seconds).
 * \`times\` is in order, earliest first.
 */
function busiest(times, seconds) {
  return 0;
}

/**
 * Send the same requests through several limiters. \`makers\` maps a name to a
 * function (clock) => limiter, where a limiter has tryTake(). Returns, for each
 * name, { allowed, busiest }: how many requests it let through, and the busiest
 * stretch of \`seconds\` among those it let through.
 */
function compare(times, makers, seconds) {
  return {};
}

module.exports = { busiest, compare };
`;

const measureSolution = `"use strict";

/**
 * The most times that fall in any stretch [start, start + seconds).
 * \`times\` is in order, earliest first.
 */
function busiest(times, seconds) {
  // The busiest stretch can always be slid right until it starts on one of the times.
  let best = 0;
  let first = 0;
  for (let last = 0; last < times.length; last++) {
    while (times[last] - times[first] >= seconds) first += 1;
    best = Math.max(best, last - first + 1);
  }
  return best;
}

/**
 * Send the same requests through several limiters. \`makers\` maps a name to a
 * function (clock) => limiter, where a limiter has tryTake(). Returns, for each
 * name, { allowed, busiest }: how many requests it let through, and the busiest
 * stretch of \`seconds\` among those it let through.
 */
function compare(times, makers, seconds) {
  const result = {};
  for (const [name, make] of Object.entries(makers)) {
    let now = times.length ? times[0] : 0;
    const limiter = make(() => now);
    const passed = [];
    for (const t of times) {
      now = t;
      if (limiter.tryTake()) passed.push(t);
    }
    result[name] = { allowed: passed.length, busiest: busiest(passed, seconds) };
  }
  return result;
}

module.exports = { busiest, compare };
`;

const demo3 = `"use strict";
const { FixedWindow } = require("./fixed");
const { SlidingCounter } = require("./sliding");
const { TokenBucket } = require("./bucket");
const { compare } = require("./measure");

// Every limiter aims at 60 requests a minute.
const makers = {
  fixed: (clock) => new FixedWindow({ limit: 60, windowSeconds: 60, clock }),
  sliding: (clock) => new SlidingCounter({ limit: 60, windowSeconds: 60, clock }),
  bucket: (clock) => new TokenBucket({ capacity: 60, refillPerSecond: 1, clock }),
};

function show(title, result) {
  console.log(title);
  console.log("  method     allowed   busiest minute");
  for (const [name, r] of Object.entries(result)) {
    console.log("  " + name.padEnd(9) + String(r.allowed).padStart(8) + String(r.busiest).padStart(17));
  }
}

// 1. A burst on each side of a window edge: 60 requests at 59.5s and 60 at 60s.
const edge = [];
for (let i = 0; i < 60; i++) edge.push(59.5);
for (let i = 0; i < 60; i++) edge.push(60);
show("A burst either side of a window edge", compare(edge, makers, 60));

// 2. Ten minutes of steady, too-busy traffic: three requests a second.
const steady = [];
for (let t = 0; t < 600; t += 1 / 3) steady.push(t);
show("Ten minutes at three requests a second", compare(steady, makers, 60));

// 3. A quiet spell, then a rush: the full bucket lets a burst through on top of its rate.
const rush = [];
for (let t = 300; t < 420; t += 0.25) rush.push(t);
show("Quiet for five minutes, then a rush", compare(rush, makers, 60));
`;

/* ------------------------------------------------------------ shared test helpers */

// A small seeded random number generator (Park and Miller), exact in floating point.
const rng = `let seed = 12345;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (n) => Math.floor(rand() * n);`;

export const lab: Lab = {
  id: "fair-share-limiter",
  title: "A fair share for every app",
  kind: "lab",
  lang: "javascript",
  level: "Intermediate",
  summary: "Build the rate limiter in front of a small public API: a token bucket on an injected clock, one bucket per client, and a sliding-window counter to compare it with.",
  about: `A small town council runs a public API with bus times and bin-collection days. A handful of apps call it: the school's app, a bin-reminder bot, a few hobby projects. One badly written app can ask a thousand times a second, and when it does, everybody else's answers slow down.

In three steps you build the part that keeps the shares fair, in JavaScript:

1. **A bucket of tokens.** Every request takes a token; tokens grow back at a steady rate. The bucket's size sets the biggest burst and the rate sets the long-run average.
2. **One bucket each.** A busy client empties only its own bucket. Quiet clients are forgotten so memory does not grow without limit.
3. **Windows, compared.** Build a sliding-window counter, measure the busiest minute each method lets through, and see where each one gives way.

Time always comes from a clock function you are given, so the tests can move time without waiting. The lab follows *Systems at Scale*, chapter 8, Fair Use Limits.`,
  chapters: ["systems-at-scale/08-fair-use-limits"],
  steps: [
    {
      id: "a-bucket-of-tokens",
      title: "A bucket of tokens",
      body: `Picture a bucket that holds \`capacity\` tokens and starts full. Each request takes a token out, or \`cost\` tokens for an expensive one. Tokens drip back in at \`refillPerSecond\`, but the bucket never holds more than \`capacity\`. When there are not enough tokens, the request is refused and **nothing is taken**.

The two numbers do different jobs. \`capacity\` is how big a burst a client may send after a quiet spell; \`refillPerSecond\` is what it may send on average over a long time. A page that makes 20 calls at once needs a capacity of at least 20, even if the app averages one call a second.

There is no timer that tops up buckets. Instead, each time the bucket is used, work out what has grown since it was last counted: $(now - countedAt) \\times refillPerSecond$, capped at \`capacity\`. Time comes from \`clock()\`, which returns seconds; never call \`Date.now()\`.

Write \`TokenBucket\` in \`bucket.js\`. Press **Run** to try \`demo.js\` and **Check** to run the tests.`,
      files: { "bucket.js": bucketStarter, "demo.js": demo1 },
      main: "demo.js",
      tasks: [
        {
          id: "take",
          title: "Start full, take tokens",
          body: "A new bucket holds `capacity` tokens. `tryTake(cost = 1)` takes `cost` tokens and returns `true`, or returns `false` and takes nothing if there are fewer than `cost`. `tokens()` says how many are there now. In this task the clock does not move.",
          hints: [
            "Keep two numbers in the constructor: `this.level = capacity` and `this.countedAt = clock()`.",
            "Check `this.level < cost` before subtracting anything, so a refused request leaves the bucket as it was.",
          ],
          tests: [
            {
              id: "full",
              name: "a new bucket is full",
              code: `const { TokenBucket } = require("./bucket");
const b = new TokenBucket({ capacity: 7, refillPerSecond: 1, clock: () => 0 });
assert.equal(b.tokens(), 7, "a new bucket of capacity 7 should hold 7 tokens, it holds " + b.tokens());`,
            },
            {
              id: "burst",
              name: "a burst up to capacity, then no",
              code: `const { TokenBucket } = require("./bucket");
const b = new TokenBucket({ capacity: 3, refillPerSecond: 1, clock: () => 10 });
for (let i = 1; i <= 3; i++) assert.equal(b.tryTake(), true, "request " + i + " of 3 should be allowed by a full bucket of 3");
assert.equal(b.tryTake(), false, "the fourth request at the same moment should be refused");
assert.equal(b.tokens(), 0, "after three requests the bucket should be empty, it holds " + b.tokens());`,
            },
            {
              id: "refused-takes-nothing",
              name: "a refused request takes nothing",
              code: `const { TokenBucket } = require("./bucket");
const b = new TokenBucket({ capacity: 5, refillPerSecond: 1, clock: () => 0 });
assert.equal(b.tryTake(4), true, "tryTake(4) from a full bucket of 5 should be allowed");
assert.equal(b.tryTake(3), false, "tryTake(3) with 1 token left should be refused");
assert.equal(b.tokens(), 1, "a refused tryTake(3) must not take anything: expected 1 token, found " + b.tokens());
assert.equal(b.tryTake(1), true, "the last token should still be there for tryTake(1)");`,
            },
          ],
        },
        {
          id: "refill",
          title: "Refill from the clock",
          body: "Tokens grow back at `refillPerSecond`, counted whenever the bucket is used, never above `capacity`. If the clock reads *earlier* than the last count (clocks do get set back), add nothing and leave the last count where it was.",
          hints: [
            "Write a small `refill()` that adds `(now - this.countedAt) * this.refillPerSecond`, caps it with `Math.min`, and sets `this.countedAt = now`.",
            "Call `refill()` at the start of `tokens()`, `tryTake()` and `retryAfter()`.",
            "Only refill when `now > this.countedAt`; otherwise do nothing at all.",
          ],
          tests: [
            {
              id: "grows",
              name: "tokens grow with time",
              code: `const { TokenBucket } = require("./bucket");
let now = 0;
const b = new TokenBucket({ capacity: 4, refillPerSecond: 2, clock: () => now });
for (let i = 0; i < 4; i++) b.tryTake();
now = 0.5;
assert.close(b.tokens(), 1, "half a second at 2 tokens a second should grow 1 token, found " + b.tokens());
now = 1.25;
assert.close(b.tokens(), 2.5, "at 1.25s an emptied bucket refilling at 2 a second should hold 2.5, found " + b.tokens());
assert.equal(b.tryTake(3), false, "2.5 tokens are not enough for a cost of 3");
assert.equal(b.tryTake(2), true, "2.5 tokens are enough for a cost of 2");`,
            },
            {
              id: "cap",
              name: "never more than capacity",
              code: `const { TokenBucket } = require("./bucket");
let now = 0;
const b = new TokenBucket({ capacity: 4, refillPerSecond: 2, clock: () => now });
b.tryTake(3);
now = 1000;
assert.equal(b.tokens(), 4, "after a long quiet spell the bucket should be full at 4, not " + b.tokens());
for (let i = 0; i < 4; i++) b.tryTake();
assert.equal(b.tryTake(), false, "a quiet client cannot save up more than one bucketful");`,
            },
            {
              id: "clock-back",
              name: "a clock that goes back adds nothing",
              code: `const { TokenBucket } = require("./bucket");
let now = 10;
const b = new TokenBucket({ capacity: 4, refillPerSecond: 1, clock: () => now });
for (let i = 0; i < 4; i++) b.tryTake();
now = 6;
assert.equal(b.tokens(), 0, "the clock went back from 10 to 6: the bucket should stay empty, it holds " + b.tokens());
now = 10.5;
assert.close(b.tokens(), 0.5, "back at 10.5, half a second after the last real count, expected 0.5 tokens, found " + b.tokens());`,
            },
            {
              id: "random",
              name: "matches a simple model over 2,000 random requests",
              code: `const { TokenBucket } = require("./bucket");
${rng}
for (const [capacity, rate] of [[1, 1], [3, 0.5], [5, 2], [8, 4]]) {
  let now = 0;
  const b = new TokenBucket({ capacity, refillPerSecond: rate, clock: () => now });
  let level = capacity;
  let at = 0;
  for (let step = 0; step < 500; step++) {
    now += pick(5) * 0.25;
    level = Math.min(capacity, level + (now - at) * rate);
    at = now;
    const cost = 1 + pick(3);
    const want = level >= cost;
    if (want) level -= cost;
    const got = b.tryTake(cost);
    assert.equal(got, want, "capacity " + capacity + ", refill " + rate + "/s, at " + now + "s: tryTake(" + cost + ") gave " + got + ", expected " + want);
  }
  assert.close(b.tokens(), level, "capacity " + capacity + ": expected " + level + " tokens at the end, found " + b.tokens());
}`,
            },
          ],
        },
        {
          id: "retry-after",
          title: "Say when to come back",
          body: "A bare refusal makes clients guess, and guessing clients retry too soon. `retryAfter(cost = 1)` returns how many seconds until `cost` tokens will be there: `0` if they are there now, and `Infinity` if `cost` is more than the bucket can ever hold. It only looks; it takes nothing.",
          hints: [
            "The missing tokens are `cost - this.level`, and they grow at `refillPerSecond`.",
            "Check `cost > this.capacity` first: no amount of waiting fills a bucket past its capacity.",
          ],
          tests: [
            {
              id: "now",
              name: "0 when the tokens are there",
              code: `const { TokenBucket } = require("./bucket");
const b = new TokenBucket({ capacity: 10, refillPerSecond: 2, clock: () => 0 });
assert.equal(b.retryAfter(3), 0, "a full bucket of 10 has 3 tokens now, so retryAfter(3) should be 0");`,
            },
            {
              id: "wait",
              name: "the wait until there are enough",
              code: `const { TokenBucket } = require("./bucket");
let now = 0;
const b = new TokenBucket({ capacity: 10, refillPerSecond: 2, clock: () => now });
b.tryTake(10);
assert.close(b.retryAfter(3), 1.5, "an empty bucket refilling at 2 a second needs 1.5s for 3 tokens, got " + b.retryAfter(3));
now = 1;
assert.close(b.retryAfter(3), 0.5, "one second later it holds 2, so 3 tokens are 0.5s away, got " + b.retryAfter(3));
assert.close(b.tokens(), 2, "retryAfter must not take tokens: expected 2, found " + b.tokens());`,
            },
            {
              id: "never",
              name: "Infinity for more than the bucket holds",
              code: `const { TokenBucket } = require("./bucket");
const b = new TokenBucket({ capacity: 10, refillPerSecond: 2, clock: () => 0 });
assert.equal(b.retryAfter(11), Infinity, "a bucket of 10 can never hold 11 tokens, so retryAfter(11) should be Infinity");`,
            },
          ],
        },
      ],
      solution: { "bucket.js": bucketSolution },
    },
    {
      id: "one-bucket-each",
      title: "One bucket each",
      body: `One bucket shared by every app is not fair: the bot that sends a thousand requests empties it, and the school app is refused for something it did not do. So give each client its own bucket, made the first time that client is seen.

Clients can have different plans. The school app may burst to 20 while a hobby project gets 4. \`FairShare\` is given \`limitsFor(client)\`, which returns \`{ capacity, refillPerSecond }\` for that client; ask it once, when the client's bucket is made.

A bucket per client means memory per client, and most clients go quiet. Here is the useful fact: **a full bucket behaves exactly like a brand-new one**. So a client whose bucket has filled up again can be forgotten, and if it comes back it gets a new, full bucket, which is what it would have had anyway.

\`bucket.js\` holds a finished \`TokenBucket\` to build on. Write \`FairShare\` in \`fair.js\`.`,
      files: { "fair.js": fairStarter, "bucket.js": bucketSolution, "demo.js": demo2 },
      readOnly: ["bucket.js"],
      main: "demo.js",
      tasks: [
        {
          id: "each",
          title: "A bucket for each client",
          body: "`allow(client, cost = 1)` uses that client's own bucket, made full on first sight with the limits from `limitsFor(client)`. It returns `{ allowed: true, retryAfter: 0 }`, or `{ allowed: false, retryAfter }` with the seconds until the request would fit. `tracked()` returns how many clients have a bucket.",
          hints: [
            "Keep the buckets in `this.buckets`, a `Map` from client to `TokenBucket`.",
            "Pass the same clock to every bucket: `new TokenBucket({ capacity, refillPerSecond, clock: this.clock })`.",
            "Only call `limitsFor` when the map has no bucket for the client.",
          ],
          tests: [
            {
              id: "separate",
              name: "one client's burst does not touch another's",
              code: `const { FairShare } = require("./fair");
const f = new FairShare({ clock: () => 0, limitsFor: () => ({ capacity: 3, refillPerSecond: 1 }) });
let allowed = 0;
for (let i = 0; i < 100; i++) if (f.allow("busy-bot").allowed) allowed++;
assert.equal(allowed, 3, "busy-bot has a bucket of 3, so 3 of its 100 requests should pass, not " + allowed);
assert.equal(f.allow("school-app").allowed, true, "school-app has its own full bucket and should be allowed");
assert.equal(f.tracked(), 2, "two clients have been seen, so tracked() should be 2, not " + f.tracked());`,
            },
            {
              id: "retry",
              name: "a refusal says when to retry",
              code: `const { FairShare } = require("./fair");
let now = 0;
const f = new FairShare({ clock: () => now, limitsFor: () => ({ capacity: 2, refillPerSecond: 0.5 }) });
assert.deepEqual(f.allow("app", 2), { allowed: true, retryAfter: 0 }, "a full bucket of 2 should allow a cost of 2 with retryAfter 0");
const no = f.allow("app");
assert.equal(no.allowed, false, "the bucket is empty, so the next request should be refused");
assert.close(no.retryAfter, 2, "one token at 0.5 a second is 2 seconds away, got retryAfter " + no.retryAfter);
now = 2;
assert.equal(f.allow("app").allowed, true, "after 2 seconds one token has grown back");`,
            },
            {
              id: "plans",
              name: "limits come from limitsFor, asked once per client",
              code: `const { FairShare } = require("./fair");
const asked = [];
const f = new FairShare({
  clock: () => 0,
  limitsFor: (client) => { asked.push(client); return client === "school-app" ? { capacity: 20, refillPerSecond: 5 } : { capacity: 4, refillPerSecond: 1 }; },
});
let school = 0, hobby = 0;
for (let i = 0; i < 30; i++) { if (f.allow("school-app").allowed) school++; if (f.allow("hobby").allowed) hobby++; }
assert.equal(school, 20, "school-app's plan allows a burst of 20, but " + school + " got through");
assert.equal(hobby, 4, "hobby's plan allows a burst of 4, but " + hobby + " got through");
assert.deepEqual(asked.sort(), ["hobby", "school-app"], "limitsFor should be asked once per new client, it was asked for " + JSON.stringify(asked));`,
            },
          ],
        },
        {
          id: "sweep",
          title: "Forget quiet clients",
          body: "`sweep()` forgets every client whose bucket is full again and returns how many it forgot. Because a full bucket is the same as a new one, sweeping must never change any answer `allow` gives.",
          hints: [
            "A bucket is full when `bucket.tokens() >= bucket.capacity`; `tokens()` refills it from the clock first.",
            "Deleting from a `Map` while looping over it with `for...of` is safe in JavaScript.",
          ],
          tests: [
            {
              id: "forget",
              name: "full buckets are forgotten, others kept",
              code: `const { FairShare } = require("./fair");
let now = 0;
const f = new FairShare({ clock: () => now, limitsFor: () => ({ capacity: 4, refillPerSecond: 1 }) });
f.allow("a", 4);
f.allow("b", 1);
f.allow("c", 1);
now = 1;
f.allow("c", 2);
now = 2;
const gone = f.sweep();
assert.equal(gone, 1, "at 2s only b's bucket is full again (a still lacks 2 tokens, c lacks 1), so sweep() should forget 1, not " + gone);
assert.equal(f.tracked(), 2, "a and c should still be tracked, tracked() is " + f.tracked());
now = 10;
assert.equal(f.sweep(), 2, "by 10s a and c are full too, so sweep() should forget both");
assert.equal(f.tracked(), 0, "nothing should be tracked after everyone is forgotten");`,
            },
            {
              id: "same-answers",
              name: "sweeping never changes an answer (2,000 random requests)",
              code: `const { FairShare } = require("./fair");
${rng}
let now = 0;
const limitsFor = (client) => (client === "c0" ? { capacity: 6, refillPerSecond: 2 } : { capacity: 3, refillPerSecond: 0.5 });
const swept = new FairShare({ clock: () => now, limitsFor });
const kept = new FairShare({ clock: () => now, limitsFor });
for (let step = 0; step < 2000; step++) {
  now += pick(4) * 0.5;
  const client = "c" + pick(5);
  const cost = 1 + pick(2);
  const a = swept.allow(client, cost);
  const b = kept.allow(client, cost);
  assert.deepEqual(a, b, "step " + step + " at " + now + "s: " + client + " got " + JSON.stringify(a) + " from the swept limiter but " + JSON.stringify(b) + " from one never swept");
  if (pick(10) === 0) swept.sweep();
}
assert(swept.tracked() <= kept.tracked(), "sweeping should never leave more clients tracked");`,
            },
          ],
        },
      ],
      solution: { "fair.js": fairSolution },
    },
    {
      id: "windows-compared",
      title: "Windows, compared",
      body: `Another common way to limit is to count requests per window of time. The simplest, a **fixed window**, is in \`fixed.js\`: at most \`limit\` requests in each minute on the clock. Its weakness is the edge. A client can send \`limit\` requests in the last moment of one minute and \`limit\` more in the first moment of the next, so twice the limit gets through in a second.

A **sliding counter** smooths the edge with two counts: this window's and the previous one's. It assumes the previous window's requests were spread evenly, so if you are a quarter of the way into this window, three quarters of the previous window still lies within the last minute:

$estimate = previous \\times (1 - into) + current$

where \`into\` runs from 0 at the start of the window to 1 at its end. A request is allowed if \`estimate + 1\` is within the limit.

To compare the methods you need a measure: **the busiest stretch**, the most requests let through in any \`seconds\`-long stretch of time. Then you can send the same requests through each limiter and see what each one really allows. Run \`demo.js\` when you are done: the fixed window lets a burst through twice at the edge, the sliding counter does not, and the token bucket lets a full bucket through on top of its rate, which is exactly what it promises.`,
      files: { "sliding.js": slidingStarter, "measure.js": measureStarter, "fixed.js": fixedGiven, "bucket.js": bucketSolution, "demo.js": demo3 },
      readOnly: ["fixed.js", "bucket.js"],
      main: "demo.js",
      tasks: [
        {
          id: "sliding",
          title: "A sliding counter",
          body: "Write `SlidingCounter` in `sliding.js` with `tryTake()`. Windows are numbered `Math.floor(now / windowSeconds)`. When a new window starts, the current count becomes the previous one, **unless** the new window does not directly follow the old one; then nothing that old should count, and previous is 0. Allow the request if `previous * (1 - into) + current + 1 <= limit`, and only then count it.",
          hints: [
            "Keep three numbers: `window` (start it at `null`), `current` and `previous`.",
            "`into` is `(now - window * windowSeconds) / windowSeconds`.",
            "A refused request is not counted, so `current` only grows when you return `true`.",
          ],
          tests: [
            {
              id: "fresh",
              name: "a fresh window allows up to the limit",
              code: `const { SlidingCounter } = require("./sliding");
const s = new SlidingCounter({ limit: 5, windowSeconds: 60, clock: () => 30 });
let n = 0;
for (let i = 0; i < 9; i++) if (s.tryTake()) n++;
assert.equal(n, 5, "with no history a limit of 5 should allow 5 requests, it allowed " + n);`,
            },
            {
              id: "part-previous",
              name: "counts the right share of the previous window",
              code: `const { SlidingCounter } = require("./sliding");
let now = 50;
const s = new SlidingCounter({ limit: 20, windowSeconds: 60, clock: () => now });
for (let i = 0; i < 16; i++) assert.equal(s.tryTake(), true, "the first 16 requests at 50s should all fit under 20");
now = 90;
let n = 0;
for (let i = 0; i < 20; i++) if (s.tryTake()) n++;
assert.equal(n, 12, "at 90s, half way into the next window, half of the previous 16 still counts: 8 + 12 = 20, so 12 should be allowed, not " + n);`,
            },
            {
              id: "gap",
              name: "forgets a window that is not the one just before",
              code: `const { SlidingCounter } = require("./sliding");
let now = 10;
const s = new SlidingCounter({ limit: 20, windowSeconds: 60, clock: () => now });
for (let i = 0; i < 20; i++) s.tryTake();
now = 130;
let n = 0;
for (let i = 0; i < 20; i++) if (s.tryTake()) n++;
assert.equal(n, 20, "window 0 is two windows before window 2, so none of it counts at 130s: expected 20 allowed, got " + n);`,
            },
            {
              id: "random",
              name: "matches a simple model over 2,000 random requests",
              code: `const { SlidingCounter } = require("./sliding");
${rng}
for (const limit of [1, 3, 5, 8]) {
  let now = 0;
  const s = new SlidingCounter({ limit, windowSeconds: 8, clock: () => now });
  const counts = new Map(); // window -> requests allowed in it
  for (let step = 0; step < 500; step++) {
    now += pick(3) === 0 ? pick(40) * 0.5 : pick(3) * 0.5;
    const w = Math.floor(now / 8);
    const into = (now - w * 8) / 8;
    const estimate = (counts.get(w - 1) || 0) * (1 - into) + (counts.get(w) || 0);
    const want = estimate + 1 <= limit;
    if (want) counts.set(w, (counts.get(w) || 0) + 1);
    const got = s.tryTake();
    assert.equal(got, want, "limit " + limit + " per 8s, at " + now + "s: tryTake() gave " + got + ", expected " + want);
  }
}`,
            },
          ],
        },
        {
          id: "busiest",
          title: "The busiest stretch",
          body: "Write `busiest(times, seconds)` in `measure.js`: the largest number of `times` inside any stretch `[start, start + seconds)`, which includes its start and excludes its end. `times` is sorted, earliest first, and may repeat. An empty list gives 0.",
          hints: [
            "The busiest stretch can always be moved to start exactly on one of the times without losing any.",
            "Use two indexes: for each `last`, move `first` forward while `times[last] - times[first] >= seconds`. Then `last - first + 1` times fit.",
          ],
          tests: [
            {
              id: "small",
              name: "small examples",
              code: `const { busiest } = require("./measure");
assert.equal(busiest([], 60), 0, "no times at all should give 0");
assert.equal(busiest([5], 60), 1, "one time should give 1");
assert.equal(busiest([0, 1, 2, 59, 60, 61], 60), 4, "in [0, 1, 2, 59, 60, 61] any 60-second stretch holds at most 4, got " + busiest([0, 1, 2, 59, 60, 61], 60));
assert.equal(busiest([0, 60], 60), 1, "0 and 60 are not in one stretch [s, s + 60), got " + busiest([0, 60], 60));
assert.equal(busiest([3, 3, 3, 10], 1), 3, "three requests at the same moment count together, got " + busiest([3, 3, 3, 10], 1));`,
            },
            {
              id: "random",
              name: "matches counting every stretch, on 300 random lists",
              code: `const { busiest } = require("./measure");
${rng}
for (let trial = 0; trial < 300; trial++) {
  const times = [];
  let t = 0;
  for (let i = pick(40); i > 0; i--) { t += pick(4) * 0.5; times.push(t); }
  const seconds = 1 + pick(6);
  let want = 0;
  for (const start of times) want = Math.max(want, times.filter((x) => x >= start && x < start + seconds).length);
  const got = busiest(times, seconds);
  assert.equal(got, want, "busiest(" + JSON.stringify(times) + ", " + seconds + ") gave " + got + ", expected " + want);
}`,
            },
          ],
        },
        {
          id: "compare",
          title: "Run them side by side",
          body: "Write `compare(times, makers, seconds)` in `measure.js`. `makers` maps a name to a function `(clock) => limiter`. For each name, make the limiter with a clock that **you** control, then for each request time, in order, set your clock to that time and call `tryTake()`. Return `{ [name]: { allowed, busiest } }`: how many were let through, and the busiest stretch of `seconds` among those let through.",
          hints: [
            "Inside the loop over makers: `let now = times[0]; const limiter = make(() => now);` then set `now = t` before each `tryTake()`.",
            "Collect the times that were let through and pass them to your `busiest`.",
          ],
          tests: [
            {
              id: "clock",
              name: "each limiter sees the request's time on its clock",
              code: `const { compare } = require("./measure");
const seen = [];
const everyOther = (clock) => { let n = 0; return { tryTake() { seen.push(clock()); n++; return n % 2 === 1; } }; };
const r = compare([1, 2, 4, 8, 9], { alt: everyOther, all: () => ({ tryTake: () => true }) }, 5);
assert.deepEqual(seen, [1, 2, 4, 8, 9], "while tryTake() runs, clock() should read that request's time; it read " + JSON.stringify(seen));
assert.deepEqual(r.alt, { allowed: 3, busiest: 2 }, "alt lets through 1, 4 and 9: 3 allowed, at most 2 in any 5 seconds; got " + JSON.stringify(r.alt));
assert.deepEqual(r.all, { allowed: 5, busiest: 3 }, "all lets everything through: 5 allowed, at most 3 in any 5 seconds; got " + JSON.stringify(r.all));`,
            },
            {
              id: "edge",
              name: "the fixed window lets an edge burst through twice",
              code: `const { compare } = require("./measure");
const { FixedWindow } = require("./fixed");
const { TokenBucket } = require("./bucket");
const times = [];
for (let i = 0; i < 10; i++) times.push(59.5);
for (let i = 0; i < 10; i++) times.push(60);
const r = compare(times, {
  fixed: (clock) => new FixedWindow({ limit: 10, windowSeconds: 60, clock }),
  bucket: (clock) => new TokenBucket({ capacity: 10, refillPerSecond: 1 / 6, clock }),
}, 60);
assert.deepEqual(r.fixed, { allowed: 20, busiest: 20 }, "10 at 59.5s and 10 at 60s all pass a fixed window of 10 a minute; got " + JSON.stringify(r.fixed));
assert.deepEqual(r.bucket, { allowed: 10, busiest: 10 }, "a bucket of 10 lets the first 10 through and has grown almost nothing by 60s; got " + JSON.stringify(r.bucket));`,
            },
          ],
        },
      ],
      solution: { "sliding.js": slidingSolution, "measure.js": measureSolution },
    },
  ],
};
