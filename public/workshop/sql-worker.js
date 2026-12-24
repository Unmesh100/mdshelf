/*
 * Runs SQL against SQLite compiled to WebAssembly (sql.js), loaded once from
 * jsDelivr. Every check starts from a fresh in-memory database, so one task can
 * never leave data behind for the next.
 */
"use strict";

const SQLJS = "https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/";
importScripts(SQLJS + "sql-wasm.js");

const ready = initSqlJs({ locateFile: (f) => SQLJS + f });
ready.then(
  () => postMessage({ ready: true }),
  (e) => postMessage({ ready: false, error: `SQLite could not load: ${e && e.message}` }),
);

const canon = (rows) => rows.map((r) => JSON.stringify(r.map((v) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 : v))));

/** Run the setup, then the named files in order. Returns the last statement's result sets. */
function build(SQL, files, setup, order) {
  const db = new SQL.Database();
  if (setup) db.exec(setup);
  let last = [];
  for (const name of order) {
    if (!(name in files)) throw new Error(`There is no file called ${name}.`);
    if (files[name].trim()) last = db.exec(files[name]);
  }
  return { db, last };
}

function describe(e, file) {
  const msg = String((e && e.message) || e);
  return file ? `${msg} (in ${file})` : msg;
}

function check(SQL, files, setup, t) {
  let db;
  try {
    if (t.kind === "rows") {
      const built = build(SQL, files, setup, [...(t.before || []), t.file]);
      db = built.db;
      const result = built.last[built.last.length - 1] || { columns: [], values: [] };
      const got = result.values;
      const want = t.rows;
      if (t.columns && JSON.stringify(result.columns.map((c) => c.toLowerCase())) !== JSON.stringify(t.columns.map((c) => c.toLowerCase()))) {
        return { passed: false, error: `Expected the columns ${t.columns.join(", ")}, got ${result.columns.join(", ") || "none"}.`, table: result };
      }
      const a = canon(got), b = canon(want);
      const same = t.ordered ? JSON.stringify(a) === JSON.stringify(b) : JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
      if (same) return { passed: true, table: result };
      const why = got.length !== want.length ? `Expected ${want.length} row${want.length === 1 ? "" : "s"}, got ${got.length}.` : t.ordered ? "The rows are right but in the wrong order, or a value differs." : "A value differs.";
      return { passed: false, error: why, table: result };
    }
    const built = build(SQL, files, setup, t.run || []);
    db = built.db;
    const res = db.exec(t.sql);
    const value = res.length && res[0].values.length ? res[0].values[0][0] : null;
    return value ? { passed: true } : { passed: false, error: t.message || "The check query did not return a true value." };
  } catch (e) {
    return { passed: false, error: describe(e, t.file) };
  } finally {
    if (db) db.close();
  }
}

onmessage = async ({ data }) => {
  let reply;
  try {
    const SQL = await ready;
    if (data.kind === "script") {
      reply = { ok: true, results: data.tests.map((t) => ({ id: t.id, ...check(SQL, data.files, data.setup, t.sql) })) };
    } else if (data.kind === "run") {
      const { db, last } = build(SQL, data.files, data.setup, [data.main]);
      db.close();
      reply = { ok: true, tables: last.slice(-3), stdout: [] };
    } else {
      reply = { ok: false, error: `Unknown request ${data.kind}` };
    }
  } catch (e) {
    reply = { ok: false, error: describe(e, data.main), stdout: [] };
  }
  postMessage({ id: data.id, ...reply });
};
