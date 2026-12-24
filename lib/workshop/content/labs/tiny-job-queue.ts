import type { Lab } from "../../types";

/* ------------------------------------------------------------ the heap */

const heapStarter = `"use strict";

/**
 * A binary heap: push and pop in O(log n) steps. before(a, b) returns true when
 * a should come out before b.
 */
class Heap {
  constructor(before) {
    this.before = before;
    this.items = []; // items[0] comes out first; the children of i are 2i + 1 and 2i + 2
  }

  /** How many items are in the heap. */
  size() {
    return 0;
  }

  /** The item that would come out next, without removing it, or null if empty. */
  peek() {
    return null;
  }

  /** Add an item. */
  push(item) {}

  /** Remove and return the item that comes out first, or null if empty. */
  pop() {
    return null;
  }
}

module.exports = { Heap };
`;

const heapSolution = `"use strict";

/**
 * A binary heap: push and pop in O(log n) steps. before(a, b) returns true when
 * a should come out before b.
 */
class Heap {
  constructor(before) {
    this.before = before;
    this.items = []; // items[0] comes out first; the children of i are 2i + 1 and 2i + 2
  }

  /** How many items are in the heap. */
  size() {
    return this.items.length;
  }

  /** The item that would come out next, without removing it, or null if empty. */
  peek() {
    return this.items.length > 0 ? this.items[0] : null;
  }

  /** Add an item. */
  push(item) {
    const items = this.items;
    items.push(item);
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.before(items[i], items[parent])) break;
      [items[i], items[parent]] = [items[parent], items[i]]; // swap upwards
      i = parent;
    }
  }

  /** Remove and return the item that comes out first, or null if empty. */
  pop() {
    const items = this.items;
    if (items.length === 0) return null;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      items[0] = last; // move the last item to the top, then sift it down
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let first = i;
        if (left < items.length && this.before(items[left], items[first])) first = left;
        if (right < items.length && this.before(items[right], items[first])) first = right;
        if (first === i) break;
        [items[i], items[first]] = [items[first], items[i]];
        i = first;
      }
    }
    return top;
  }
}

module.exports = { Heap };
`;

/* ------------------------------------------------------------ step 1: the queue */

const queue1Starter = `"use strict";
const { Heap } = require("./heap");

/**
 * Jobs waiting to run, most urgent first. A job is { id, kind, priority, payload }:
 * priority 1 is the most urgent. Jobs of equal priority come out in the order
 * they were added.
 */
class JobQueue {
  constructor() {}

  /** Add a job and return true, or return false if a job with its id is already waiting. */
  add(job) {
    return false;
  }

  /** Remove and return the most urgent job, or null if none is waiting. */
  take() {
    return null;
  }

  /** The job take() would return, without removing it, or null. */
  peek() {
    return null;
  }

  /** How many jobs are waiting. */
  size() {
    return 0;
  }
}

module.exports = { JobQueue };
`;

const queue1Solution = `"use strict";
const { Heap } = require("./heap");

// Most urgent first; equal priorities in the order they were added.
const urgentFirst = (a, b) => a.job.priority < b.job.priority || (a.job.priority === b.job.priority && a.seq < b.seq);

/**
 * Jobs waiting to run, most urgent first. A job is { id, kind, priority, payload }:
 * priority 1 is the most urgent. Jobs of equal priority come out in the order
 * they were added.
 */
class JobQueue {
  constructor() {
    this.added = 0;                      // counts adds, so equal priorities keep their order
    this.waiting = new Heap(urgentFirst); // entries { job, seq }
    this.ids = new Set();                 // ids of the jobs waiting
  }

  /** Add a job and return true, or return false if a job with its id is already waiting. */
  add(job) {
    if (this.ids.has(job.id)) return false;
    this.ids.add(job.id);
    this.waiting.push({ job, seq: this.added++ });
    return true;
  }

  /** Remove and return the most urgent job, or null if none is waiting. */
  take() {
    const entry = this.waiting.pop();
    if (entry === null) return null;
    this.ids.delete(entry.job.id);
    return entry.job;
  }

  /** The job take() would return, without removing it, or null. */
  peek() {
    const entry = this.waiting.peek();
    return entry === null ? null : entry.job;
  }

  /** How many jobs are waiting. */
  size() {
    return this.waiting.size();
  }
}

module.exports = { JobQueue };
`;

const demo1 = `"use strict";
const { JobQueue } = require("./queue");

const q = new JobQueue();
q.add({ id: "label-311", kind: "print-label", priority: 3, payload: { bike: 311 } });
q.add({ id: "text-302", kind: "text-customer", priority: 1, payload: { bike: 302 } });
q.add({ id: "part-17", kind: "order-part", priority: 2, payload: { part: "chain" } });
q.add({ id: "text-305", kind: "text-customer", priority: 1, payload: { bike: 305 } });
console.log("add text-302 a second time:", q.add({ id: "text-302", kind: "text-customer", priority: 1, payload: { bike: 302 } }));
console.log("waiting:", q.size());
for (let job = q.take(); job !== null; job = q.take()) {
  console.log("take", job.id, "(priority " + job.priority + ")");
}
`;

/* ------------------------------------------------------------ step 2: retries */

const queue2Starter = `"use strict";
const { Heap } = require("./heap");

// Most urgent first; equal priorities in the order they were added.
const urgentFirst = (a, b) => a.job.priority < b.job.priority || (a.job.priority === b.job.priority && a.seq < b.seq);

/**
 * Jobs waiting to run, most urgent first. A job is { id, kind, priority, payload }:
 * priority 1 is the most urgent. A job that fails waits before it is tried
 * again, twice as long after each failure.
 */
class JobQueue {
  constructor({ clock = () => 0, firstDelay = 1, maxDelay = Infinity } = {}) {
    this.clock = clock;           // the time now, in seconds
    this.firstDelay = firstDelay; // seconds to wait after the first failure
    this.maxDelay = maxDelay;     // the longest wait, however many failures
    this.added = 0;
    this.waiting = new Heap(urgentFirst);
    this.ids = new Set();
  }

  /** Add a job and return true, or return false if a job with its id is waiting or running. */
  add(job) {
    if (this.ids.has(job.id)) return false;
    this.ids.add(job.id);
    this.waiting.push({ job, seq: this.added++ });
    return true;
  }

  /** Remove and return the most urgent job that is due now, or null. */
  take() {
    const entry = this.waiting.pop();
    if (entry === null) return null;
    this.ids.delete(entry.job.id);
    return entry.job;
  }

  /** The job take() would return, without removing it, or null. */
  peek() {
    const entry = this.waiting.peek();
    return entry === null ? null : entry.job;
  }

  /** How many jobs are waiting, due or not. */
  size() {
    return this.waiting.size();
  }

  /** A job from take() failed: it waits, then is tried again. */
  fail(job, error) {}

  /** A job from take() succeeded: forget it. */
  done(job) {}

  /** How many times the job with this id has failed so far. */
  failures(id) {
    return 0;
  }

  /** When take() will next have a job: now if one is due, else the earliest retry time, else null. */
  nextDue() {
    return null;
  }
}

module.exports = { JobQueue };
`;

const queue2Solution = `"use strict";
const { Heap } = require("./heap");

// Most urgent first; equal priorities in the order they were added.
const urgentFirst = (a, b) => a.job.priority < b.job.priority || (a.job.priority === b.job.priority && a.seq < b.seq);
// Soonest retry first.
const soonestFirst = (a, b) => a.runAfter < b.runAfter || (a.runAfter === b.runAfter && a.seq < b.seq);

/**
 * Jobs waiting to run, most urgent first. A job is { id, kind, priority, payload }:
 * priority 1 is the most urgent. A job that fails waits before it is tried
 * again, twice as long after each failure.
 */
class JobQueue {
  constructor({ clock = () => 0, firstDelay = 1, maxDelay = Infinity } = {}) {
    this.clock = clock;           // the time now, in seconds
    this.firstDelay = firstDelay; // seconds to wait after the first failure
    this.maxDelay = maxDelay;     // the longest wait, however many failures
    this.added = 0;
    this.ready = new Heap(urgentFirst);  // jobs that may run now
    this.later = new Heap(soonestFirst); // jobs waiting for their retry time
    this.entries = new Map();            // id -> entry, for every job waiting or running
  }

  /** Add a job and return true, or return false if a job with its id is waiting or running. */
  add(job) {
    if (this.entries.has(job.id)) return false;
    const entry = { job, seq: this.added++, state: "waiting", failures: 0, runAfter: this.clock() };
    this.entries.set(job.id, entry);
    this.ready.push(entry);
    return true;
  }

  /** Move every job whose retry time has come from later to ready. */
  promote() {
    const now = this.clock();
    while (this.later.size() > 0 && this.later.peek().runAfter <= now) this.ready.push(this.later.pop());
  }

  /** Remove and return the most urgent job that is due now, or null. */
  take() {
    this.promote();
    const entry = this.ready.pop();
    if (entry === null) return null;
    entry.state = "running";
    return entry.job;
  }

  /** The job take() would return, without removing it, or null. */
  peek() {
    this.promote();
    const entry = this.ready.peek();
    return entry === null ? null : entry.job;
  }

  /** How many jobs are waiting, due or not. */
  size() {
    return this.ready.size() + this.later.size();
  }

  runningEntry(job) {
    const entry = this.entries.get(job.id);
    if (!entry || entry.state !== "running") throw new Error("job " + job.id + " is not running");
    return entry;
  }

  /** A job from take() failed: it waits, then is tried again. */
  fail(job, error) {
    const entry = this.runningEntry(job);
    entry.failures += 1;
    entry.state = "waiting";
    const delay = Math.min(this.maxDelay, this.firstDelay * 2 ** (entry.failures - 1));
    entry.runAfter = this.clock() + delay;
    entry.seq = this.added++; // among equal priorities, it counts as added now
    this.later.push(entry);
  }

  /** A job from take() succeeded: forget it. */
  done(job) {
    this.runningEntry(job);
    this.entries.delete(job.id);
  }

  /** How many times the job with this id has failed so far. */
  failures(id) {
    const entry = this.entries.get(id);
    return entry ? entry.failures : 0;
  }

  /** When take() will next have a job: now if one is due, else the earliest retry time, else null. */
  nextDue() {
    this.promote();
    if (this.ready.size() > 0) return this.clock();
    const entry = this.later.peek();
    return entry === null ? null : entry.runAfter;
  }
}

module.exports = { JobQueue };
`;

const demo2 = `"use strict";
const { JobQueue } = require("./queue");

let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 30, maxDelay: 300 });
q.add({ id: "text-302", kind: "text-customer", priority: 1, payload: { bike: 302 } });

// The text-message provider is down until 200 seconds; every try before then fails.
console.log("a worker that sleeps until nextDue():");
for (let due = q.nextDue(); due !== null; due = q.nextDue()) {
  now = due;
  const job = q.take();
  if (now < 200) {
    q.fail(job, new Error("provider down"));
    console.log("  " + now + "s: failed (" + q.failures(job.id) + " so far), next try at " + q.nextDue() + "s");
  } else {
    q.done(job);
    console.log("  " + now + "s: sent");
  }
}
`;

/* ------------------------------------------------------------ step 3: dead letters */

const queue3Starter = queue2Solution
  .replace(
    "constructor({ clock = () => 0, firstDelay = 1, maxDelay = Infinity } = {}) {",
    "constructor({ clock = () => 0, firstDelay = 1, maxDelay = Infinity, maxAttempts = 5 } = {}) {\n    this.maxAttempts = maxAttempts; // failures before a job is buried",
  )
  .replace(
    "  /** A job from take() failed: it waits, then is tried again. */\n  fail(job, error) {",
    "  /**\n   * A job from take() failed: it waits, then is tried again. After maxAttempts\n   * failures, or at once if permanent, it is buried instead.\n   */\n  fail(job, error, { permanent = false } = {}) {",
  )
  .replace(
    "  /** When take() will next have a job",
    "  /** The buried jobs, oldest burial first: [{ id, failures, error }]. */\n  dead() {\n    return [];\n  }\n\n  /** Give a buried job a fresh set of attempts. False if no job with this id is buried. */\n  replay(id) {\n    return false;\n  }\n\n  /** When take() will next have a job",
  );

const queue3Solution = `"use strict";
const { Heap } = require("./heap");

// Most urgent first; equal priorities in the order they were added.
const urgentFirst = (a, b) => a.job.priority < b.job.priority || (a.job.priority === b.job.priority && a.seq < b.seq);
// Soonest retry first.
const soonestFirst = (a, b) => a.runAfter < b.runAfter || (a.runAfter === b.runAfter && a.seq < b.seq);

/**
 * Jobs waiting to run, most urgent first. A job is { id, kind, priority, payload }:
 * priority 1 is the most urgent. A job that fails waits before it is tried
 * again, twice as long after each failure; one that keeps failing is buried.
 */
class JobQueue {
  constructor({ clock = () => 0, firstDelay = 1, maxDelay = Infinity, maxAttempts = 5 } = {}) {
    this.maxAttempts = maxAttempts; // failures before a job is buried
    this.clock = clock;           // the time now, in seconds
    this.firstDelay = firstDelay; // seconds to wait after the first failure
    this.maxDelay = maxDelay;     // the longest wait, however many failures
    this.added = 0;
    this.ready = new Heap(urgentFirst);  // jobs that may run now
    this.later = new Heap(soonestFirst); // jobs waiting for their retry time
    this.entries = new Map();            // id -> entry, for every job waiting, running or buried
    this.buried = [];                    // buried entries, oldest burial first
  }

  /** Add a job and return true, or return false if a job with its id is waiting, running or buried. */
  add(job) {
    if (this.entries.has(job.id)) return false;
    const entry = { job, seq: this.added++, state: "waiting", failures: 0, runAfter: this.clock(), error: null };
    this.entries.set(job.id, entry);
    this.ready.push(entry);
    return true;
  }

  /** Move every job whose retry time has come from later to ready. */
  promote() {
    const now = this.clock();
    while (this.later.size() > 0 && this.later.peek().runAfter <= now) this.ready.push(this.later.pop());
  }

  /** Remove and return the most urgent job that is due now, or null. */
  take() {
    this.promote();
    const entry = this.ready.pop();
    if (entry === null) return null;
    entry.state = "running";
    return entry.job;
  }

  /** The job take() would return, without removing it, or null. */
  peek() {
    this.promote();
    const entry = this.ready.peek();
    return entry === null ? null : entry.job;
  }

  /** How many jobs are waiting, due or not. */
  size() {
    return this.ready.size() + this.later.size();
  }

  runningEntry(job) {
    const entry = this.entries.get(job.id);
    if (!entry || entry.state !== "running") throw new Error("job " + job.id + " is not running");
    return entry;
  }

  /**
   * A job from take() failed: it waits, then is tried again. After maxAttempts
   * failures, or at once if permanent, it is buried instead.
   */
  fail(job, error, { permanent = false } = {}) {
    const entry = this.runningEntry(job);
    entry.failures += 1;
    entry.error = (error && error.message) || String(error);
    if (permanent || entry.failures >= this.maxAttempts) {
      entry.state = "dead"; // kept, with its error, until someone replays it
      this.buried.push(entry);
      return;
    }
    entry.state = "waiting";
    const delay = Math.min(this.maxDelay, this.firstDelay * 2 ** (entry.failures - 1));
    entry.runAfter = this.clock() + delay;
    entry.seq = this.added++; // among equal priorities, it counts as added now
    this.later.push(entry);
  }

  /** A job from take() succeeded: forget it. */
  done(job) {
    this.runningEntry(job);
    this.entries.delete(job.id);
  }

  /** How many times the job with this id has failed so far. */
  failures(id) {
    const entry = this.entries.get(id);
    return entry ? entry.failures : 0;
  }

  /** The buried jobs, oldest burial first: [{ id, failures, error }]. */
  dead() {
    return this.buried.map((entry) => ({ id: entry.job.id, failures: entry.failures, error: entry.error }));
  }

  /** Give a buried job a fresh set of attempts. False if no job with this id is buried. */
  replay(id) {
    const entry = this.entries.get(id);
    if (!entry || entry.state !== "dead") return false;
    this.buried = this.buried.filter((e) => e !== entry);
    entry.state = "waiting";
    entry.failures = 0;
    entry.error = null;
    entry.runAfter = this.clock();
    entry.seq = this.added++;
    this.ready.push(entry);
    return true;
  }

  /** When take() will next have a job: now if one is due, else the earliest retry time, else null. */
  nextDue() {
    this.promote();
    if (this.ready.size() > 0) return this.clock();
    const entry = this.later.peek();
    return entry === null ? null : entry.runAfter;
  }
}

module.exports = { JobQueue };
`;

const demo3 = `"use strict";
const { JobQueue } = require("./queue");

let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 10, maxAttempts: 3 });
q.add({ id: "text-318", kind: "text-customer", priority: 1, payload: { phone: "07700 90" } }); // a number cut short
q.add({ id: "label-318", kind: "print-label", priority: 3, payload: { bike: 318 } });

// A cap on turns, so a queue that never buries anything cannot keep this going for ever.
for (let due = q.nextDue(), turns = 0; due !== null && turns < 20; due = q.nextDue(), turns++) {
  now = due;
  const job = q.take();
  if (job.kind === "text-customer") {
    q.fail(job, new Error("phone number too short"));
    console.log(now + "s: " + job.id + " failed (" + q.failures(job.id) + " of 3)");
  } else {
    q.done(job);
    console.log(now + "s: " + job.id + " done");
  }
}
console.log("buried:", JSON.stringify(q.dead()));

// Someone corrects the number and replays the job.
console.log("replay:", q.replay("text-318"), "- waiting:", q.size());
`;

/* ------------------------------------------------------------ step 4: running at once */

const runnerStarter = `"use strict";

/**
 * Run every job that is due now, with at most \`limit\` handlers running at once.
 * handler(job) may return a promise. Success marks the job done; an error,
 * thrown or rejected, marks it failed, and permanently so if the error has
 * permanent: true. Resolves to { done, failed } once nothing due is left and
 * nothing is running.
 */
async function drain(queue, handler, { limit = 2 } = {}) {
  return { done: 0, failed: 0 };
}

module.exports = { drain };
`;

const runnerSolution = `"use strict";

/**
 * Run every job that is due now, with at most \`limit\` handlers running at once.
 * handler(job) may return a promise. Success marks the job done; an error,
 * thrown or rejected, marks it failed, and permanently so if the error has
 * permanent: true. Resolves to { done, failed } once nothing due is left and
 * nothing is running.
 */
async function drain(queue, handler, { limit = 2 } = {}) {
  const counts = { done: 0, failed: 0 };

  // Each worker runs one job at a time, so \`limit\` workers never run more than \`limit\` jobs.
  async function worker() {
    for (let job = queue.take(); job !== null; job = queue.take()) {
      try {
        await handler(job); // a plain throw lands in the catch too
      } catch (error) {
        queue.fail(job, error, { permanent: Boolean(error && error.permanent) });
        counts.failed += 1;
        continue;
      }
      queue.done(job);
      counts.done += 1;
    }
  }

  const workers = [];
  for (let i = 0; i < limit; i++) workers.push(worker());
  await Promise.all(workers);
  return counts;
}

module.exports = { drain };
`;

const demo4 = `"use strict";
const { JobQueue } = require("./queue");
const { drain } = require("./runner");

async function main() {
  let now = 0;
  const q = new JobQueue({ clock: () => now, firstDelay: 30 });
  for (const bike of [301, 302, 303, 304, 305]) {
    q.add({ id: "text-" + bike, kind: "text-customer", priority: 1, payload: { bike } });
  }
  q.add({ id: "label-301", kind: "print-label", priority: 2, payload: { bike: 301 } });

  let running = 0;
  let most = 0;
  const printerJammed = true;
  async function handler(job) {
    running += 1;
    most = Math.max(most, running);
    console.log("start " + job.id + " (" + running + " running)");
    for (let i = 0; i < 3; i++) await Promise.resolve(); // pretend to wait for the network
    running -= 1;
    if (job.kind === "print-label" && printerJammed) {
      console.log("  failed " + job.id + ": printer jammed");
      throw new Error("printer jammed");
    }
    console.log("  done " + job.id);
  }

  const counts = await drain(q, handler, { limit: 2 });
  console.log("drained:", JSON.stringify(counts), "- most at once:", most, "- next due at", q.nextDue() + "s");
}

module.exports = main();
`;

/* ------------------------------------------------------------ test helpers */

const rng = `let seed = 777;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (n) => Math.floor(rand() * n);`;

const job = `const job = (id, priority = 1, kind = "text-customer") => ({ id, kind, priority, payload: { id } });`;

export const lab: Lab = {
  id: "tiny-job-queue",
  title: "A tiny job queue",
  kind: "project",
  lang: "javascript",
  level: "Intermediate",
  summary: "Build the job queue behind a bike repair co-op's back office: a priority heap, retries that back off, a dead-letter list, and a runner that keeps a set number of jobs going at once.",
  about: `A bike repair co-op's back office has work that should not hold up the person at the counter: text the customer that their bike is ready, print a label for the parts shelf, order a chain from the wholesaler. Each is a **job**, put in a queue and done a moment later by a worker. Some jobs are urgent, some fail and need another try, and a few will never succeed however often they are tried.

You build the whole queue in plain JavaScript, in four steps that build on each other:

1. **A priority queue.** A binary heap, and a queue on top of it that gives out the most urgent job first.
2. **Try again later.** A failed job waits before its next try, twice as long each time, measured on a clock you are given.
3. **Jobs that never succeed.** After a set number of failures a job is buried in a dead-letter list, where a person can look at it and replay it.
4. **A few at a time.** A runner that keeps at most *n* jobs going at once, with handlers that return promises.

Each step starts from the previous step's finished code. It is the queue from *Systems at Scale*, chapter 5, Work That Can Wait, in about two hundred lines, with no libraries.`,
  chapters: ["systems-at-scale/05-work-that-can-wait", "systems-at-scale/07-when-things-fail"],
  steps: [
    {
      id: "a-priority-queue",
      title: "A priority queue",
      body: `Texting a customer that their bike is ready matters more than printing a shelf label, so the queue gives out the **most urgent** job first: priority 1 before priority 2. Jobs of equal priority come out **first in, first out**, or a busy morning could leave one customer's text at the back for ever.

Sorting the whole list on every add would work, but costs $O(n \\log n)$ each time. A **binary heap** does better. It keeps items in an array where every item comes out no later than its two children, at \`2i + 1\` and \`2i + 2\`; the item at index 0 is next. \`push\` adds at the end and swaps upwards while the new item beats its parent; \`pop\` takes index 0, moves the last item to the top and swaps it downwards past whichever child comes first. Both take $O(\\log n)$ steps.

The heap does not know about jobs. It is given \`before(a, b)\`, which says whether \`a\` comes out before \`b\`. The queue wraps each job as \`{ job, seq }\`, where \`seq\` counts adds, and compares priority first and \`seq\` second; that is how equal priorities keep their order.

Queues are told the same job twice more often than you would think: a page is submitted twice, a message is delivered twice. So adding a job whose \`id\` is already waiting changes nothing.`,
      files: { "heap.js": heapStarter, "queue.js": queue1Starter, "demo.js": demo1 },
      main: "demo.js",
      tasks: [
        {
          id: "heap",
          title: "A binary heap",
          body: "Write `Heap` in `heap.js`: `push(item)`, `pop()` (the first item out, or `null` when empty), `peek()` (the same item without removing it) and `size()`. The order comes from `before(a, b)`.",
          hints: [
            "The parent of index `i` is `(i - 1) >> 1`; its children are `2 * i + 1` and `2 * i + 2`.",
            "In `pop`, save `items[0]`, then `const last = items.pop()`; if anything is left, put `last` at index 0 and sift it down.",
            "Sifting down: find which of `i` and its children comes first by `before`; if it is not `i`, swap and carry on from there.",
          ],
          tests: [
            {
              id: "sorted",
              name: "pops the smallest first",
              code: `const { Heap } = require("./heap");
const h = new Heap((a, b) => a < b);
for (const x of [5, 3, 8, 1, 9, 2, 7]) h.push(x);
assert.equal(h.size(), 7, "seven pushes should give size 7, got " + h.size());
const out = [];
while (h.size() > 0) out.push(h.pop());
assert.deepEqual(out, [1, 2, 3, 5, 7, 8, 9], "popping everything should give the numbers smallest first, got " + JSON.stringify(out));
assert.equal(h.pop(), null, "pop() on an empty heap should return null");`,
            },
            {
              id: "peek",
              name: "peek shows the next item and leaves it",
              code: `const { Heap } = require("./heap");
const h = new Heap((a, b) => a > b);
assert.equal(h.peek(), null, "peek() on an empty heap should return null");
for (const x of [4, 10, 6]) h.push(x);
assert.equal(h.peek(), 10, "with before = (a, b) => a > b, the biggest comes first: peek() should be 10, got " + h.peek());
assert.equal(h.size(), 3, "peek() must not remove anything");
assert.equal(h.pop(), 10);
assert.equal(h.peek(), 6, "after popping 10, peek() should be 6, got " + h.peek());`,
            },
            {
              id: "random",
              name: "matches a sorted list over 2,000 random pushes and pops",
              code: `const { Heap } = require("./heap");
${rng}
const h = new Heap((a, b) => a < b);
const model = [];
for (let step = 0; step < 2000; step++) {
  if (pick(5) < 3) {
    const x = pick(100);
    h.push(x);
    model.push(x);
    model.sort((a, b) => a - b);
  } else {
    const want = model.length ? model.shift() : null;
    const got = h.pop();
    assert.equal(got, want, "step " + step + ": pop() gave " + got + ", expected " + want);
  }
  assert.equal(h.size(), model.length, "step " + step + ": size() is " + h.size() + ", expected " + model.length);
}`,
            },
          ],
        },
        {
          id: "order",
          title: "Most urgent first, then first come",
          body: "Write `JobQueue` in `queue.js` using your heap. `add(job)` puts a job in; `take()` removes and returns the job with the lowest `priority`, and among equal priorities the one added first, or `null` if nothing is waiting. `peek()` returns the same job without removing it. `size()` counts the jobs waiting.",
          hints: [
            "Wrap each job as `{ job, seq: this.added++ }` and give the heap `(a, b) => a.job.priority < b.job.priority || (a.job.priority === b.job.priority && a.seq < b.seq)`.",
            "`take` unwraps: it returns `entry.job`, or `null` if `pop()` gave `null`.",
          ],
          tests: [
            {
              id: "order",
              name: "most urgent first, equal priorities in order of adding",
              code: `const { JobQueue } = require("./queue");
${job}
const q = new JobQueue();
q.add(job("a", 3)); q.add(job("b", 1)); q.add(job("c", 2)); q.add(job("d", 1)); q.add(job("e", 3));
const out = [];
for (let j = q.take(); j !== null; j = q.take()) out.push(j.id);
assert.deepEqual(out, ["b", "d", "c", "a", "e"], "priorities a3 b1 c2 d1 e3 should come out b, d, c, a, e; got " + JSON.stringify(out));`,
            },
            {
              id: "empty-peek",
              name: "take and peek on an empty queue give null; peek leaves the job",
              code: `const { JobQueue } = require("./queue");
${job}
const q = new JobQueue();
assert.equal(q.take(), null, "take() on an empty queue should return null");
assert.equal(q.peek(), null, "peek() on an empty queue should return null");
q.add(job("a", 2));
assert.equal(q.peek() && q.peek().id, "a", "peek() should show job a");
assert.equal(q.size(), 1, "peek() must not remove the job: size() should still be 1");
assert.equal(q.take().id, "a");
assert.equal(q.size(), 0, "after take() the queue should be empty");`,
            },
            {
              id: "random",
              name: "matches a simple model over 2,000 random adds and takes",
              code: `const { JobQueue } = require("./queue");
${rng}
const q = new JobQueue();
const model = []; // { id, priority, seq }
let seq = 0;
for (let step = 0; step < 2000; step++) {
  if (pick(2) === 0) {
    const j = { id: "j" + step, kind: "k", priority: 1 + pick(4), payload: null };
    q.add(j);
    model.push({ id: j.id, priority: j.priority, seq: seq++ });
  } else {
    model.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
    const want = model.length ? model.shift().id : null;
    const got = q.take();
    assert.equal(got && got.id, want, "step " + step + ": take() gave " + (got && got.id) + ", expected " + want);
  }
}`,
            },
          ],
        },
        {
          id: "duplicates",
          title: "The same job twice",
          body: "`add(job)` returns `true`, or returns `false` and changes nothing if a job with the same `id` is already waiting. Once that job has been taken, its id may be added again.",
          hints: ["Keep the ids of waiting jobs in a `Set`: add to it in `add`, delete from it in `take`."],
          tests: [
            {
              id: "ignored",
              name: "a second job with a waiting id is ignored",
              code: `const { JobQueue } = require("./queue");
const q = new JobQueue();
assert.equal(q.add({ id: "text-302", kind: "text", priority: 1, payload: "first" }), true, "the first add should return true");
assert.equal(q.add({ id: "text-302", kind: "text", priority: 1, payload: "second" }), false, "adding text-302 again while it waits should return false");
assert.equal(q.size(), 1, "the repeat must not be added: size() should be 1, got " + q.size());
assert.equal(q.take().payload, "first", "the job that waits should be the first one added");`,
            },
            {
              id: "again",
              name: "once taken, the id may be added again",
              code: `const { JobQueue } = require("./queue");
const q = new JobQueue();
q.add({ id: "label-9", kind: "label", priority: 2, payload: null });
q.take();
assert.equal(q.add({ id: "label-9", kind: "label", priority: 2, payload: null }), true, "label-9 was taken, so adding it again should return true");
assert.equal(q.size(), 1);`,
            },
          ],
        },
      ],
      solution: { "heap.js": heapSolution, "queue.js": queue1Solution },
    },
    {
      id: "try-again-later",
      title: "Try again later",
      body: `Jobs fail. The text-message provider is down, the label printer is out of paper. Most such failures are **transient**: the same job will work in a while. So a failed job goes back in the queue, but not straight away; trying again at once would only fail again and keep a worker busy doing it.

The usual rule is **exponential backoff**: wait \`firstDelay\` seconds after the first failure, twice that after the second, four times after the third, never more than \`maxDelay\`. A short outage is ridden out quickly, and a long one is not hammered.

The queue now has two kinds of waiting job: those **due** now, and those waiting for a retry time. A neat way to keep both is two heaps: \`ready\`, ordered by urgency, and \`later\`, ordered by retry time. Whenever \`take\` is called, first move every job from \`later\` whose time has come into \`ready\`.

A job also has a life now: added, then running after \`take\`, then either \`done\` or \`fail\`. Until it is done, its id is still busy, so the same job cannot be added twice while a worker is on it. Time comes from \`clock()\`, in seconds; \`nextDue()\` tells a worker how long it may sleep.

\`queue.js\` holds your step 1 queue, with the new methods to fill in. Change \`take\`, \`peek\` and \`size\` as needed.`,
      files: { "heap.js": heapSolution, "queue.js": queue2Starter, "demo.js": demo2 },
      main: "demo.js",
      tasks: [
        {
          id: "retry",
          title: "A failed job comes back later",
          body: "`fail(job, error)` puts a job from `take()` back to wait `firstDelay` seconds; `take()` does not return it before then, and does once `clock()` reaches that time. `failures(id)` says how many times it has failed. `done(job)` forgets the job. A job's id stays busy, so `add` returns `false` for it, until `done`. `fail` or `done` for a job that is not running throws an `Error`.",
          hints: [
            "Keep one record per job, `{ job, seq, state, failures, runAfter }`, in a `Map` from id to record, and put the records in the heaps.",
            "In `fail`, set `runAfter = this.clock() + delay` and push the record onto the `later` heap, ordered by `runAfter`.",
            "At the start of `take`, move every record from `later` with `runAfter <= now` into `ready`.",
          ],
          tests: [
            {
              id: "waits",
              name: "a failed job waits firstDelay, then comes back",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 5 });
q.add(job("a"));
const a = q.take();
q.fail(a, new Error("provider down"));
assert.equal(q.failures("a"), 1, "after one failure, failures('a') should be 1, got " + q.failures("a"));
assert.equal(q.take(), null, "a job that has just failed should not be taken again at once");
now = 4.5;
assert.equal(q.take(), null, "with firstDelay 5, the job should still be waiting at 4.5s");
now = 5;
const again = q.take();
assert.equal(again && again.id, "a", "at 5s the job is due again and take() should return it, got " + (again && again.id));`,
            },
            {
              id: "busy",
              name: "an id stays busy until done",
              code: `const { JobQueue } = require("./queue");
${job}
const q = new JobQueue({ clock: () => 0 });
q.add(job("a"));
const a = q.take();
assert.equal(q.add(job("a")), false, "job a is running, so adding it again should return false");
q.done(a);
assert.equal(q.add(job("a")), true, "after done(a), the id a is free again");`,
            },
            {
              id: "not-running",
              name: "fail or done for a job that is not running throws",
              code: `const { JobQueue } = require("./queue");
${job}
const q = new JobQueue({ clock: () => 0 });
q.add(job("a"));
assert.throws(() => q.done(job("a")), undefined, "done() for a job that is waiting, not running, should throw");
assert.throws(() => q.fail(job("zz"), new Error("x")), undefined, "fail() for a job the queue has never seen should throw");
const a = q.take();
q.done(a);
assert.throws(() => q.done(a), undefined, "done() twice for the same job should throw the second time");`,
            },
          ],
        },
        {
          id: "backoff",
          title: "Wait longer each time",
          body: "After the *n*th failure the job waits `firstDelay × 2^(n−1)` seconds, but never more than `maxDelay`. `nextDue()` returns when `take()` will next have a job: the time now if a job is due, otherwise the earliest retry time, or `null` if no job is waiting at all.",
          hints: [
            "`Math.min(this.maxDelay, this.firstDelay * 2 ** (failures - 1))`.",
            "In `nextDue`, move due jobs into `ready` first; then if `ready` has anything, the answer is `this.clock()`, else the `runAfter` at the top of `later`.",
          ],
          tests: [
            {
              id: "doubles",
              name: "each failure doubles the wait, up to maxDelay",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 100;
const q = new JobQueue({ clock: () => now, firstDelay: 2, maxDelay: 10 });
q.add(job("a"));
const waits = [];
for (let i = 0; i < 6; i++) {
  const a = q.take();
  assert(a !== null, "the job should be due at " + now + "s");
  q.fail(a, new Error("down"));
  const due = q.nextDue();
  waits.push(due - now);
  now = due;
}
assert.deepEqual(waits, [2, 4, 8, 10, 10, 10], "waits after each failure should be 2, 4, 8, then 10 (maxDelay); got " + JSON.stringify(waits));`,
            },
            {
              id: "next-due",
              name: "nextDue says when there will be work",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 50;
const q = new JobQueue({ clock: () => now, firstDelay: 30 });
assert.equal(q.nextDue(), null, "an empty queue has nothing due: nextDue() should be null");
q.add(job("a"));
assert.equal(q.nextDue(), 50, "a job waits that is due now, so nextDue() should be the time now, 50");
q.fail(q.take(), new Error("down"));
assert.equal(q.nextDue(), 80, "the only job waits until 50 + 30 = 80, got " + q.nextDue());
assert.equal(q.size(), 1, "a job waiting for a retry still counts in size()");
now = 90;
assert.equal(q.nextDue(), 90, "at 90s the job is overdue, so nextDue() should be now, 90");`,
            },
          ],
        },
        {
          id: "due-order",
          title: "Waiting jobs do not block the rest",
          body: "A job waiting for its retry must not hold up other jobs that are due. When its time comes it goes by priority again; among equal priorities it counts as added at the moment it failed.",
          hints: [
            "Give the record a new `seq` (`this.added++`) when it fails.",
            "Because `take` only looks at `ready`, a job in `later` cannot block anything.",
          ],
          tests: [
            {
              id: "no-block",
              name: "others run while a retry waits, and the retry keeps its priority",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 1 });
q.add(job("a", 1));
const a = q.take();
q.add(job("b", 2));
q.add(job("c", 1));
q.fail(a, new Error("down"));
assert.equal(q.take().id, "c", "at 0s only b and c are due, and c is more urgent");
now = 1;
const order = [q.take().id, q.take().id];
assert.deepEqual(order, ["a", "b"], "at 1s a is due again and is more urgent than b; got " + JSON.stringify(order));`,
            },
            {
              id: "random",
              name: "matches a simple model over 2,000 random actions",
              code: `const { JobQueue } = require("./queue");
${rng}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 1, maxDelay: 8 });
const model = new Map(); // id -> { priority, seq, runAfter, failures, running }
const taken = new Map(); // id -> job object from take()
let seq = 0;
for (let step = 0; step < 2000; step++) {
  const roll = pick(20);
  const running = [...model].filter(([, e]) => e.running).map(([id]) => id);
  if (roll < 6) {
    const id = "j" + pick(12);
    const priority = 1 + pick(3);
    const want = !model.has(id);
    if (want) model.set(id, { priority, seq: seq++, runAfter: now, failures: 0, running: false });
    const got = q.add({ id, kind: "k", priority, payload: null });
    assert.equal(got, want, "step " + step + ": add(" + id + ") gave " + got + ", expected " + want);
  } else if (roll < 12) {
    let best = null;
    for (const [id, e] of model) {
      if (e.running || e.runAfter > now) continue;
      if (!best || e.priority < best[1].priority || (e.priority === best[1].priority && e.seq < best[1].seq)) best = [id, e];
    }
    if (best) best[1].running = true;
    const got = q.take();
    if (got) taken.set(got.id, got);
    assert.equal(got && got.id, best && best[0], "step " + step + " at " + now + "s: take() gave " + (got && got.id) + ", expected " + (best && best[0]));
  } else if (roll < 15 && running.length) {
    const id = running[pick(running.length)];
    const e = model.get(id);
    e.failures += 1;
    e.running = false;
    e.runAfter = now + Math.min(8, 2 ** (e.failures - 1));
    e.seq = seq++;
    q.fail(taken.get(id), new Error("down"));
  } else if (roll < 18 && running.length) {
    const id = running[pick(running.length)];
    model.delete(id);
    q.done(taken.get(id));
  } else {
    now += pick(4);
  }
  const waiting = [...model.values()].filter((e) => !e.running);
  const wantDue = waiting.length === 0 ? null : waiting.some((e) => e.runAfter <= now) ? now : Math.min(...waiting.map((e) => e.runAfter));
  assert.equal(q.nextDue(), wantDue, "step " + step + " at " + now + "s: nextDue() gave " + q.nextDue() + ", expected " + wantDue);
}`,
            },
          ],
        },
      ],
      solution: { "queue.js": queue2Solution },
    },
    {
      id: "jobs-that-never-succeed",
      title: "Jobs that never succeed",
      body: `Some jobs fail every time. A customer's phone number was typed with a digit missing; no number of retries will deliver that text, and without a limit the job would be tried for ever, taking a worker's time and filling the logs.

So after \`maxAttempts\` failures, a job is **buried**: taken out of the queue and put on a **dead-letter list**, with the last error, where a person can see it. Some failures are known at once to be **permanent**: the provider says "no such number", not "try later". Those are buried on the first failure, with no retries.

A dead-letter list nobody reads is a slow way of losing work. Once someone has fixed the cause, say by correcting the number, \`replay(id)\` gives the job a fresh set of attempts. Until then the buried job keeps its id, so the same job cannot sneak back in by being added again.

\`queue.js\` is your step 2 queue with the new parts to fill in.`,
      files: { "heap.js": heapSolution, "queue.js": queue3Starter, "demo.js": demo3 },
      main: "demo.js",
      tasks: [
        {
          id: "bury",
          title: "Bury after maxAttempts",
          body: "With `maxAttempts` (default 5), the failure that brings a job's count to `maxAttempts` buries it instead of scheduling a retry. A buried job is never taken again and is not counted by `size()`. `dead()` lists the buried jobs, oldest burial first, as `{ id, failures, error }`, where `error` is the error's `message` (or the error itself as text, if it is not an `Error`).",
          hints: [
            "In `fail`, after counting the failure, check `entry.failures >= this.maxAttempts`; if so, mark it dead, push it on a `buried` list and return before scheduling a retry.",
            "`(error && error.message) || String(error)` gives text for both `new Error(\"x\")` and `\"x\"`.",
          ],
          tests: [
            {
              id: "buried",
              name: "the job is buried after maxAttempts failures",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 1, maxAttempts: 3 });
q.add(job("text-318"));
for (let i = 1; i <= 3; i++) {
  const j = q.take();
  assert(j !== null, "attempt " + i + " of 3 should be taken at " + now + "s");
  q.fail(j, new Error("phone number too short"));
  if (i < 3) now = q.nextDue();
}
now += 1000;
assert.equal(q.take(), null, "after 3 failures with maxAttempts 3, the job should be buried, not taken again");
assert.equal(q.nextDue(), null, "a buried job is not waiting, so nextDue() should be null");
assert.equal(q.size(), 0, "a buried job is not counted by size()");
assert.deepEqual(q.dead(), [{ id: "text-318", failures: 3, error: "phone number too short" }], "dead() should list the buried job; got " + JSON.stringify(q.dead()));`,
            },
            {
              id: "default",
              name: "by default a job has five tries",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 1 });
q.add(job("a"));
let tries = 0;
for (let j = q.take(); j !== null && tries < 20; j = q.take()) {
  tries += 1;
  q.fail(j, "timeout");
  now += 100;
}
assert.equal(tries, 5, "with the default maxAttempts of 5 the job should be tried 5 times, it was tried " + tries);
assert.deepEqual(q.dead(), [{ id: "a", failures: 5, error: "timeout" }], "an error given as text should be kept as it is; dead() gave " + JSON.stringify(q.dead()));`,
            },
          ],
        },
        {
          id: "permanent",
          title: "Some failures are final",
          body: "`fail(job, error, { permanent: true })` buries the job at once, whatever its count. Without the option, `fail` behaves as before.",
          hints: ["Give `fail` a third parameter with a default: `{ permanent = false } = {}`, and bury when `permanent ||` the count is reached."],
          tests: [
            {
              id: "at-once",
              name: "a permanent failure buries the job on the first try",
              code: `const { JobQueue } = require("./queue");
${job}
const q = new JobQueue({ clock: () => 0, firstDelay: 1, maxAttempts: 5 });
q.add(job("text-319"));
q.add(job("label-319", 2));
q.fail(q.take(), new Error("no such number"), { permanent: true });
assert.deepEqual(q.dead(), [{ id: "text-319", failures: 1, error: "no such number" }], "a permanent failure should bury the job at once; dead() gave " + JSON.stringify(q.dead()));
assert.equal(q.take().id, "label-319", "the other job should still run");
assert.equal(q.take(), null, "nothing else should be waiting");`,
            },
          ],
        },
        {
          id: "replay",
          title: "Replay after a fix",
          body: "`replay(id)` takes a buried job off the dead-letter list and makes it due now, with its failure count back at 0, and returns `true`. For an id that is not buried it returns `false`. While a job is buried, `add` of the same id returns `false`.",
          hints: ["Set the record's state back to waiting, reset `failures`, give it a new `seq` and `runAfter = this.clock()`, and push it onto `ready`."],
          tests: [
            {
              id: "fresh",
              name: "a replayed job runs again with a fresh set of attempts",
              code: `const { JobQueue } = require("./queue");
${job}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 1, maxAttempts: 2 });
q.add(job("a"));
q.fail(q.take(), new Error("bad number"), { permanent: true });
assert.equal(q.add(job("a")), false, "a buried job keeps its id: add() of the same id should return false");
now = 50;
assert.equal(q.replay("a"), true, "replay of a buried job should return true");
assert.deepEqual(q.dead(), [], "after replay the dead-letter list should be empty");
assert.equal(q.failures("a"), 0, "a replayed job starts with 0 failures");
const a = q.take();
assert.equal(a && a.id, "a", "the replayed job should be due at once");
q.fail(a, new Error("still bad"));
now = q.nextDue();
const again = q.take();
assert.equal(again && again.id, "a", "with maxAttempts 2, one failure after replay should still allow a retry");
q.fail(again, new Error("still bad"));
assert.deepEqual(q.dead(), [{ id: "a", failures: 2, error: "still bad" }], "two more failures should bury it again; dead() gave " + JSON.stringify(q.dead()));`,
            },
            {
              id: "not-buried",
              name: "replay of a job that is not buried returns false",
              code: `const { JobQueue } = require("./queue");
${job}
const q = new JobQueue({ clock: () => 0 });
q.add(job("a"));
assert.equal(q.replay("a"), false, "job a is waiting, not buried: replay should return false");
assert.equal(q.replay("nobody"), false, "an unknown id is not buried: replay should return false");
assert.equal(q.size(), 1, "replay of a waiting job must not add a second copy");`,
            },
          ],
        },
      ],
      solution: { "queue.js": queue3Solution },
    },
    {
      id: "a-few-at-a-time",
      title: "A few at a time",
      body: `So far something outside the queue took jobs one by one. A real worker runs them, and most jobs spend their time **waiting**: for the text provider, the printer, the wholesaler's website. While one job waits, others could be running. But not too many: the text provider allows a few requests at once, and the label printer only one.

Write \`drain(queue, handler, { limit })\` in \`runner.js\`. It runs every job that is due, with **at most \`limit\` handlers running at once**. \`handler(job)\` returns a promise: if it resolves, the job is done; if it rejects, or the handler throws, the job failed. An error with \`permanent: true\` on it is a permanent failure. \`drain\` resolves, once nothing due is left and nothing is running, to \`{ done, failed }\`.

There is a simple shape for this: start \`limit\` workers, each an \`async\` loop that takes a job, awaits its handler, records the result and takes the next, until \`take()\` returns \`null\`. Since each worker has one job at a time, there can never be more than \`limit\` running; and \`Promise.all\` of the workers resolves when the last one stops. JavaScript runs one piece of code at a time, so two workers can never take the same job.

Failed jobs are scheduled for later, so they are not due during this drain; a worker would call \`drain\` again at \`nextDue()\`. \`queue.js\` is your finished queue from step 3.`,
      files: { "heap.js": heapSolution, "queue.js": queue3Solution, "runner.js": runnerStarter, "demo.js": demo4 },
      main: "demo.js",
      tasks: [
        {
          id: "drain",
          title: "Run what is due",
          body: "`drain` takes every due job, runs `handler(job)`, and calls `queue.done(job)` or `queue.fail(job, error)` for it. It resolves to `{ done, failed }`, the number of jobs that succeeded and failed in this drain. With `limit` 1, jobs run one after another, most urgent first.",
          hints: [
            "`for (let job = queue.take(); job !== null; job = queue.take())` inside an `async function worker()`.",
            "Put `await handler(job)` inside `try`; call `queue.done(job)` only after it, and `queue.fail(job, error)` in the `catch`.",
          ],
          tests: [
            {
              id: "all",
              name: "runs every due job once, most urgent first with limit 1",
              code: `const { JobQueue } = require("./queue");
const { drain } = require("./runner");
${job}
const q = new JobQueue({ clock: () => 0 });
q.add(job("label-1", 3)); q.add(job("text-1", 1)); q.add(job("part-1", 2)); q.add(job("text-2", 1));
const ran = [];
const counts = await drain(q, async (j) => { ran.push(j.id); }, { limit: 1 });
assert.deepEqual(ran, ["text-1", "text-2", "part-1", "label-1"], "with limit 1, jobs should run most urgent first; they ran " + JSON.stringify(ran));
assert.deepEqual(counts, { done: 4, failed: 0 }, "four jobs succeeded, so drain should resolve to { done: 4, failed: 0 }, got " + JSON.stringify(counts));
assert.equal(q.size(), 0, "nothing should be left waiting");
assert.equal(q.add(job("text-1", 1)), true, "finished jobs should have been marked done, freeing their ids");`,
            },
            {
              id: "failures",
              name: "a failure is counted, and the job is retried later",
              code: `const { JobQueue } = require("./queue");
const { drain } = require("./runner");
${job}
let now = 0;
const q = new JobQueue({ clock: () => now, firstDelay: 30 });
q.add(job("text-1")); q.add(job("label-1", 2));
let printerOk = false;
const handler = async (j) => { if (j.id === "label-1" && !printerOk) throw new Error("out of paper"); };
const first = await drain(q, handler, { limit: 2 });
assert.deepEqual(first, { done: 1, failed: 1 }, "one job succeeds and the label fails: expected { done: 1, failed: 1 }, got " + JSON.stringify(first));
assert.equal(q.failures("label-1"), 1, "the label's failure should be recorded in the queue");
assert.equal(q.nextDue(), 30, "the label should be waiting to retry at 30s, nextDue() is " + q.nextDue());
now = 30;
printerOk = true;
const second = await drain(q, handler, { limit: 2 });
assert.deepEqual(second, { done: 1, failed: 0 }, "at 30s the label is retried and succeeds; got " + JSON.stringify(second));`,
            },
          ],
        },
        {
          id: "limit",
          title: "No more than limit at once",
          body: "While handlers are waiting, `drain` keeps exactly `limit` of them running if there is that much work, and never more. When one finishes, the next job starts.",
          hints: [
            "Start `limit` workers: `for (let i = 0; i < limit; i++) workers.push(worker());`, then `await Promise.all(workers)`.",
            "Do not await anything before the first `take()` in each worker, or one worker may take every job before the others start.",
          ],
          tests: [
            {
              id: "three",
              name: "with limit 3, three handlers run at once and never four",
              code: `const { JobQueue } = require("./queue");
const { drain } = require("./runner");
${job}
const q = new JobQueue({ clock: () => 0 });
for (let i = 1; i <= 7; i++) q.add(job("text-" + i));
let running = 0, most = 0;
const finishers = [];
const handler = () => new Promise((resolve) => {
  running += 1;
  most = Math.max(most, running);
  finishers.push(() => { running -= 1; resolve(); });
});
const settle = async () => { for (let i = 0; i < 50; i++) await Promise.resolve(); };
const finished = drain(q, handler, { limit: 3 });
await settle();
assert.equal(running, 3, "with 7 jobs due and limit 3, 3 handlers should be running at once; " + running + " are");
finishers.shift()();
await settle();
assert.equal(running, 3, "when one handler finishes, the next job should start: expected 3 running, got " + running);
while (finishers.length) { finishers.shift()(); await settle(); }
const counts = await finished;
assert.equal(most, 3, "at most 3 handlers may run at once, but " + most + " did");
assert.deepEqual(counts, { done: 7, failed: 0 }, "all seven jobs should be done, got " + JSON.stringify(counts));`,
            },
          ],
        },
        {
          id: "errors",
          title: "Errors of every kind",
          body: "A handler that throws straight away, without returning a promise, counts as a failure like any other. An error with `permanent: true` on it is passed to the queue as a permanent failure, so the job is buried at once.",
          hints: [
            "`await handler(job)` inside `try` catches a plain `throw` as well as a rejected promise.",
            "`queue.fail(job, error, { permanent: Boolean(error && error.permanent) })`.",
          ],
          tests: [
            {
              id: "permanent",
              name: "an error marked permanent buries the job at once",
              code: `const { JobQueue } = require("./queue");
const { drain } = require("./runner");
${job}
const q = new JobQueue({ clock: () => 0, maxAttempts: 5 });
q.add(job("text-77"));
const counts = await drain(q, async () => { const e = new Error("no such number"); e.permanent = true; throw e; });
assert.deepEqual(counts, { done: 0, failed: 1 }, "one job failed; got " + JSON.stringify(counts));
assert.deepEqual(q.dead(), [{ id: "text-77", failures: 1, error: "no such number" }], "a permanent error should bury the job at once; dead() gave " + JSON.stringify(q.dead()));`,
            },
            {
              id: "sync",
              name: "a handler that throws without a promise is a failure, not a crash",
              code: `const { JobQueue } = require("./queue");
const { drain } = require("./runner");
${job}
const q = new JobQueue({ clock: () => 0, firstDelay: 5 });
q.add(job("a")); q.add(job("b"));
const handler = (j) => { if (j.id === "a") throw new Error("bad payload"); return Promise.resolve(); };
let counts;
try {
  counts = await drain(q, handler, { limit: 1 });
} catch (e) {
  assert(false, "drain should catch a handler's error, but it escaped: " + e.message);
}
assert.deepEqual(counts, { done: 1, failed: 1 }, "a failed and b succeeded; got " + JSON.stringify(counts));
assert.equal(q.failures("a"), 1, "a's failure should be recorded in the queue");`,
            },
          ],
        },
      ],
      solution: { "runner.js": runnerSolution },
    },
  ],
};
