/*
 * Runs a learner's JavaScript away from the page. The page owns this worker
 * and terminates it when a run takes too long, so nothing here needs a timer.
 *
 * Messages in:  { id, kind: "judge" | "time" | "script" | "run", ... }
 * Messages out: { id, ok, ... } exactly once per message in.
 */
"use strict";

let logs = [];
const show = (v) => {
  if (typeof v === "string") return v;
  if (v instanceof Error) return `${v.name}: ${v.message}`;
  try {
    const s = JSON.stringify(v);
    return s === undefined ? String(v) : s;
  } catch {
    return String(v);
  }
};
const capture = (...args) => {
  if (logs.length < 2000) logs.push(args.map(show).join(" "));
};
console.log = console.info = console.warn = console.error = console.debug = capture;

/* ---------------------------------------------------------------- comparing */

/** The value as JSON would carry it, so JavaScript and Python answers compare alike. */
function normal(x) {
  if (x === undefined) return null;
  if (x instanceof Set) x = [...x];
  if (x instanceof Map) x = Object.fromEntries(x);
  return JSON.parse(JSON.stringify(x, (_k, v) => (v instanceof Set ? [...v] : v instanceof Map ? Object.fromEntries(v) : v)));
}

/** A stable text form with sorted keys, for sorting and equality. */
function canon(x) {
  if (Array.isArray(x)) return "[" + x.map(canon).join(",") + "]";
  if (x && typeof x === "object") return "{" + Object.keys(x).sort().map((k) => JSON.stringify(k) + ":" + canon(x[k])).join(",") + "}";
  return JSON.stringify(x);
}

function close(a, b) {
  return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
}

function same(a, b, mode) {
  if (mode === "float") {
    if (typeof a === "number" && typeof b === "number") return close(a, b);
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i], mode));
    if (a && b && typeof a === "object" && typeof b === "object") {
      const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
      return canon(ka) === canon(kb) && ka.every((k) => same(a[k], b[k], mode));
    }
    return canon(a) === canon(b);
  }
  if (mode === "unordered" && Array.isArray(a) && Array.isArray(b)) {
    return canon(a.map(canon).sort()) === canon(b.map(canon).sort());
  }
  if (mode === "unordered-deep" && Array.isArray(a) && Array.isArray(b)) {
    const inner = (xs) => xs.map((x) => (Array.isArray(x) ? canon(x.map(canon).sort()) : canon(x))).sort();
    return canon(inner(a)) === canon(inner(b));
  }
  return canon(a) === canon(b);
}

/**
 * The error as one line, with where it happened in the learner's own files.
 * Every file is compiled by new Function with a "use strict" line on top and a
 * sourceURL comment naming it, so its line N shows in the stack as line N + 3
 * (N + 4 for checks, which sit inside one more wrapper line).
 */
function describe(e) {
  if (e && typeof e === "object" && "message" in e) {
    const head = `${e.name || "Error"}: ${e.message}`;
    for (const m of String(e.stack || "").matchAll(/([\w.\-/]+\.js):(\d+):\d+/g)) {
      const [, file, at] = m;
      if (file.includes("worker")) continue;
      if (file === "check.js") return Number(at) > 4 ? `${head} (in the check, line ${Number(at) - 4})` : head;
      const line = Number(at) - 3;
      if (line < 1) return head;
      return file === "solution.js" ? `${head} (line ${line})` : `${head} (in ${file}, line ${line})`;
    }
    return head;
  }
  return String(e);
}

/* ---------------------------------------------------------------- judging */

function load(code, entry) {
  const make = new Function(`"use strict";\n${code}\n;return typeof ${entry} === "function" ? ${entry} : undefined;\n//# sourceURL=solution.js`);
  const fn = make();
  if (typeof fn !== "function") throw new Error(`No function called ${entry} was found.`);
  return fn;
}

async function judge({ code, entry, cases, compare, inPlace }) {
  logs = [];
  let fn;
  try {
    fn = load(code, entry);
  } catch (e) {
    return { ok: false, error: describe(e), stdout: logs };
  }
  const results = [];
  for (const c of cases) {
    const before = logs.length;
    const args = structuredClone(c.args);
    const t0 = performance.now();
    try {
      let got = fn(...args);
      if (got && typeof got.then === "function") got = await got;
      const ms = performance.now() - t0;
      const value = normal(inPlace === undefined ? got : args[inPlace]);
      results.push({ passed: same(value, normal(c.expected), compare), got: value, ms, stdout: logs.slice(before) });
    } catch (e) {
      results.push({ passed: false, error: describe(e), ms: performance.now() - t0, stdout: logs.slice(before) });
    }
  }
  return { ok: true, results, stdout: logs };
}

async function time({ code, entry, inputs, repeat }) {
  logs = [];
  let fn;
  try {
    fn = load(code, entry);
  } catch (e) {
    return { ok: false, error: describe(e) };
  }
  const points = [];
  for (const { n, args } of inputs) {
    const runs = [];
    for (let r = 0; r < (repeat || 3); r++) {
      const copy = structuredClone(args);
      const t0 = performance.now();
      try {
        fn(...copy);
      } catch (e) {
        return { ok: false, error: describe(e), points };
      }
      runs.push(performance.now() - t0);
    }
    runs.sort((a, b) => a - b);
    points.push({ n, ms: runs[Math.floor(runs.length / 2)] });
    postMessage({ progress: true, n, ms: runs[Math.floor(runs.length / 2)] });
  }
  return { ok: true, points };
}

/* ---------------------------------------------------------------- labs */

const assert = (() => {
  const fail = (msg, fallback) => {
    const e = new Error(msg || fallback);
    e.name = "AssertionError";
    throw e;
  };
  const a = (cond, msg) => cond || fail(msg, "Expected a true value.");
  a.ok = a;
  a.equal = (got, want, msg) => Object.is(got, want) || fail(msg, `Expected ${show(want)}, got ${show(got)}.`);
  a.notEqual = (got, bad, msg) => !Object.is(got, bad) || fail(msg, `Did not expect ${show(bad)}.`);
  a.deepEqual = (got, want, msg) => same(normal(got), normal(want), "exact") || fail(msg, `Expected ${show(want)}, got ${show(got)}.`);
  a.close = (got, want, msg) => (typeof got === "number" && close(got, want)) || fail(msg, `Expected about ${want}, got ${show(got)}.`);
  a.throws = (fn, pattern, msg) => {
    try {
      fn();
    } catch (e) {
      if (pattern && !new RegExp(pattern).test(String(e && e.message))) fail(msg, `It threw, but with "${e && e.message}".`);
      return true;
    }
    return fail(msg, "Expected it to throw, and it did not.");
  };
  a.rejects = async (fn, pattern, msg) => {
    try {
      await fn();
    } catch (e) {
      if (pattern && !new RegExp(pattern).test(String(e && e.message))) fail(msg, `It failed, but with "${e && e.message}".`);
      return true;
    }
    return fail(msg, "Expected it to fail, and it did not.");
  };
  return a;
})();

function modules(files) {
  const cache = new Map();
  const key = (spec) => {
    let name = spec.replace(/^\.\//, "");
    if (!(name in files) && name + ".js" in files) name += ".js";
    return name;
  };
  const require = (spec) => {
    const name = key(spec);
    if (!(name in files)) throw new Error(`Cannot find module "${spec}". Files here: ${Object.keys(files).join(", ")}.`);
    if (cache.has(name)) return cache.get(name).exports;
    const module = { exports: {} };
    cache.set(name, module);
    new Function("require", "module", "exports", "assert", `"use strict";\n${files[name]}\n//# sourceURL=${name}`)(require, module, module.exports, assert);
    return module.exports;
  };
  return require;
}

async function script({ files, tests }) {
  const results = [];
  for (const t of tests) {
    logs = [];
    const require = modules(files);
    try {
      const run = new Function("require", "assert", `"use strict";\nreturn (async () => {\n${t.code}\n})();\n//# sourceURL=check.js`);
      await run(require, assert);
      results.push({ id: t.id, passed: true, stdout: logs });
    } catch (e) {
      results.push({ id: t.id, passed: false, error: describe(e), stdout: logs });
    }
  }
  return { ok: true, results };
}

async function run({ files, main }) {
  logs = [];
  try {
    const require = modules(files);
    const out = require(main);
    if (out && typeof out.then === "function") await out;
    return { ok: true, stdout: logs };
  } catch (e) {
    return { ok: false, error: describe(e), stdout: logs };
  }
}

const KINDS = { judge, time, script, run };

onmessage = async ({ data }) => {
  const handler = KINDS[data.kind];
  let reply;
  try {
    reply = handler ? await handler(data) : { ok: false, error: `Unknown request ${data.kind}` };
  } catch (e) {
    reply = { ok: false, error: describe(e), stdout: logs };
  }
  postMessage({ id: data.id, ...reply });
};

postMessage({ ready: true });
