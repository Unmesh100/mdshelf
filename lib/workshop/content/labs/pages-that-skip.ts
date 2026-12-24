import type { Lab } from "../../types";

const pagesBuggy = `"use strict";

/*
 * Pages of the lost-property list. An item looks like
 *   { id: "f-1204", foundAt: 38520, what: "blue scarf" }
 * where foundAt is in seconds. The list is newest first; items logged in the
 * same second are ordered by id, A to Z, so every item has exactly one place.
 */

function newestFirst(a, b) {
  if (a.foundAt !== b.foundAt) return b.foundAt - a.foundAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Page number \`page\` of the list, counting from 1, with \`size\` items to a page. */
function pageByNumber(items, page, size) {
  const sorted = [...items].sort(newestFirst);
  const start = page * size;
  return { items: sorted.slice(start, start + size), pages: Math.ceil(sorted.length / size) };
}

/** The cursor that means "after this item": its time and its id. */
function cursorFor(item) {
  return item.foundAt + "/" + item.id;
}

function readCursor(cursor) {
  const cut = cursor.indexOf("/");
  return { foundAt: Number(cursor.slice(0, cut)), id: cursor.slice(cut + 1) };
}

/**
 * Up to \`limit\` items that come after \`cursor\` in the list, or from the top
 * when cursor is null, and \`next\`: the cursor for the following page, or null
 * when nothing is left. The app scrolls by calling this with each \`next\`.
 */
function pageAfter(items, cursor, limit) {
  let rest = [...items].sort(newestFirst);
  if (cursor !== null) {
    const last = readCursor(cursor);
    rest = rest.filter((item) => item.foundAt < last.foundAt);
  }
  const page = rest.slice(0, limit);
  const next = rest.length > limit ? cursorFor(page[page.length - 1]) : null;
  return { items: page, next };
}

module.exports = { newestFirst, pageByNumber, cursorFor, pageAfter };
`;

const pagesFixed = `"use strict";

/*
 * Pages of the lost-property list. An item looks like
 *   { id: "f-1204", foundAt: 38520, what: "blue scarf" }
 * where foundAt is in seconds. The list is newest first; items logged in the
 * same second are ordered by id, A to Z, so every item has exactly one place.
 */

function newestFirst(a, b) {
  if (a.foundAt !== b.foundAt) return b.foundAt - a.foundAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Page number \`page\` of the list, counting from 1, with \`size\` items to a page. */
function pageByNumber(items, page, size) {
  const sorted = [...items].sort(newestFirst);
  const start = (page - 1) * size; // page 1 starts at item 0
  return { items: sorted.slice(start, start + size), pages: Math.ceil(sorted.length / size) };
}

/** The cursor that means "after this item": its time and its id. */
function cursorFor(item) {
  return item.foundAt + "/" + item.id;
}

function readCursor(cursor) {
  const cut = cursor.indexOf("/");
  return { foundAt: Number(cursor.slice(0, cut)), id: cursor.slice(cut + 1) };
}

/**
 * Up to \`limit\` items that come after \`cursor\` in the list, or from the top
 * when cursor is null, and \`next\`: the cursor for the following page, or null
 * when nothing is left. The app scrolls by calling this with each \`next\`.
 */
function pageAfter(items, cursor, limit) {
  let rest = [...items].sort(newestFirst);
  if (cursor !== null) {
    const last = readCursor(cursor);
    // "After" means after in the list's own order: time first, then id.
    rest = rest.filter((item) => newestFirst(item, last) > 0);
  }
  const page = rest.slice(0, limit);
  const next = rest.length > limit ? cursorFor(page[page.length - 1]) : null;
  return { items: page, next };
}

module.exports = { newestFirst, pageByNumber, cursorFor, pageAfter };
`;

const guardStarter = `"use strict";

/**
 * Throws an Error if paging through a list with mod.pageAfter loses an item or
 * shows one twice. Returns quietly if every item appears exactly once, in order.
 * \`mod\` has the same functions as pages.js.
 */
function guard(mod) {
  // Build a list of items here, page through it with
  // mod.pageAfter(items, cursor, limit), and throw new Error("...") if what you
  // saw is not the whole list, in order.
}

module.exports = guard;
`;

const guardSolution = `"use strict";

/** The list's order, written out again here so the guard does not trust the code it checks. */
function newestFirst(a, b) {
  if (a.foundAt !== b.foundAt) return b.foundAt - a.foundAt;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Throws an Error if paging through a list with mod.pageAfter loses an item or
 * shows one twice. Returns quietly if every item appears exactly once, in order.
 * \`mod\` has the same functions as pages.js.
 */
function guard(mod) {
  // 30 items over 7 moments, so four or five share each time, given out of order.
  const items = [];
  for (let i = 0; i < 30; i++) items.push({ id: "g-" + (100 + i), foundAt: 1000 + 60 * (i % 7) });
  const want = [...items].sort(newestFirst).map((item) => item.id).join(" ");

  // Every page size from 1 to 8 puts page ends inside a group of equal times somewhere.
  for (let limit = 1; limit <= 8; limit++) {
    const seen = [];
    let cursor = null;
    for (let pages = 1; ; pages++) {
      if (pages > items.length + 1) throw new Error("pages of " + limit + ": still going after " + items.length + " pages");
      const page = mod.pageAfter(items, cursor, limit);
      if (page.items.length > limit) throw new Error("pages of " + limit + ": one page held " + page.items.length + " items");
      for (const item of page.items) seen.push(item.id);
      if (page.next === null) break;
      cursor = page.next;
    }
    const got = seen.join(" ");
    if (got !== want) throw new Error("pages of " + limit + ": saw " + got + " but the list is " + want);
  }
}

module.exports = guard;
`;

const demo = `"use strict";
const { pageByNumber, pageAfter } = require("./pages");

// Things handed in today; foundAt is seconds since midnight. At 10:42 the coach
// company brought in a box of four things, which were logged in the same second.
const found = [
  { id: "f-1201", foundAt: 41000, what: "black glove" },
  { id: "f-1202", foundAt: 40200, what: "phone charger" },
  { id: "f-1203", foundAt: 39000, what: "library book" },
  { id: "f-1204", foundAt: 38520, what: "blue scarf" },
  { id: "f-1205", foundAt: 38520, what: "child's coat" },
  { id: "f-1206", foundAt: 38520, what: "steel flask" },
  { id: "f-1207", foundAt: 38520, what: "reading glasses" },
  { id: "f-1208", foundAt: 36000, what: "keys on a fox keyring" },
  { id: "f-1209", foundAt: 35000, what: "green umbrella" },
  { id: "f-1210", foundAt: 33000, what: "lunch box" },
];

console.log("The desk's screen, 4 to a page:");
const pages = pageByNumber(found, 1, 4).pages;
for (let n = 1; n <= pages; n++) {
  console.log("  page " + n + ": " + pageByNumber(found, n, 4).items.map((x) => x.what).join(", "));
}

console.log("The app, scrolling 4 at a time:");
let cursor = null;
do {
  const page = pageAfter(found, cursor, 4);
  console.log("  " + page.items.map((x) => x.what).join(", "));
  cursor = page.next;
} while (cursor !== null);
`;

/* ------------------------------------------------------------ test helpers */

const rng = `let seed = 2024;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (n) => Math.floor(rand() * n);
const order = (a, b) => (a.foundAt !== b.foundAt ? b.foundAt - a.foundAt : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const randomItems = (n, moments) => Array.from({ length: n }, (_, i) => ({ id: "x-" + String(1000 + pick(9000)) + "-" + i, foundAt: 500 + 30 * pick(moments) }));`;

const found = `const found = [
  { id: "f-1201", foundAt: 41000 }, { id: "f-1202", foundAt: 40200 }, { id: "f-1203", foundAt: 39000 },
  { id: "f-1207", foundAt: 38520 }, { id: "f-1205", foundAt: 38520 }, { id: "f-1204", foundAt: 38520 }, { id: "f-1206", foundAt: 38520 },
  { id: "f-1208", foundAt: 36000 }, { id: "f-1209", foundAt: 35000 }, { id: "f-1210", foundAt: 33000 },
];
const ids = (list) => list.map((x) => x.id).join(" ");`;

// A correct pageAfter and two broken ones, for checking the learner's guard.
const versions = `const guard = require("./guard");
const order = (a, b) => (a.foundAt !== b.foundAt ? b.foundAt - a.foundAt : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const cursorFor = (item) => item.foundAt + "/" + item.id;
const readCursor = (c) => { const cut = c.indexOf("/"); return { foundAt: Number(c.slice(0, cut)), id: c.slice(cut + 1) }; };
const version = (keep, mark) => ({
  newestFirst: order,
  cursorFor,
  pageByNumber(items, page, size) { const s = [...items].sort(order); const start = (page - 1) * size; return { items: s.slice(start, start + size), pages: Math.ceil(s.length / size) }; },
  pageAfter(items, cursor, limit) {
    let rest = [...items].sort(order);
    if (cursor !== null) { const last = readCursor(cursor); rest = rest.filter((item) => keep(item, last)); }
    const page = rest.slice(0, limit);
    return { items: page, next: rest.length > limit ? cursorFor(mark(page)) : null };
  },
});
const right = version((item, last) => order(item, last) > 0, (page) => page[page.length - 1]);
const losesTies = version((item, last) => item.foundAt < last.foundAt, (page) => page[page.length - 1]);
const marksFirst = version((item, last) => order(item, last) > 0, (page) => page[0]);
assert.equal(typeof guard, "function", "guard.js should export one function: module.exports = guard");`;

export const lab: Lab = {
  id: "pages-that-skip",
  title: "Pages that skip",
  kind: "bug",
  lang: "javascript",
  level: "Intermediate",
  summary: "A lost-property office's list skips its newest items on the desk screen and silently loses things in the app. Find both bugs, then write a guard that would have caught them.",
  about: `A lost-property office at a bus station logs everything handed in. Staff see the list on a screen at the desk, page by numbered page; visitors scroll it in an app, which fetches the next few items each time they reach the bottom. Both read pages from one small module, \`pages.js\`.

Two reports have come in. Neither is a crash: the code runs, and most of the time the list looks right. That is what makes paging bugs dangerous. A repeated item is easy to notice; a **missing** item is invisible to the person who needed it.

You will fix both bugs, then write a guard: a check that pages through a list and fails loudly if any item is lost or repeated, so the bugs cannot quietly come back. It draws on *Pocket Apps*, chapter 3, Talking to the Server, which explains why apps page with cursors rather than offsets.`,
  chapters: ["pocket-apps/03-talking-to-the-server"],
  steps: [
    {
      id: "pages-that-skip",
      title: "Two reports and a guard",
      body: `\`pages.js\` has two ways to page through the list, which is sorted newest first, with items logged in the same second ordered by id:

- \`pageByNumber(items, page, size)\` for the desk screen: page 1 is the first \`size\` items.
- \`pageAfter(items, cursor, limit)\` for the app: up to \`limit\` items **after** the cursor, plus \`next\`, the cursor to ask with next time. A cursor marks the last item already shown, as its time and id, so new items arriving at the top cannot shift the pages.

**Report 1, from the desk.** "Page 1 starts with a child's coat from 10:42. The four newest things never appear on any page, and the last page is always blank."

**Report 2, from a visitor.** "I lost my reading glasses on the coach. The office says they were handed in at 10:42 with a box of other things from the coach company. I scrolled the whole list in the app and they were not there. The man at the desk found them on his screen straight away."

Press **Run**: \`demo.js\` prints the desk's pages and the app's pages for the same ten items. Each bug is one line. Fix it so the line does what its comment says, without changing what the functions take or return.`,
      files: { "pages.js": pagesBuggy, "guard.js": guardStarter, "demo.js": demo },
      main: "demo.js",
      tasks: [
        {
          id: "page-numbers",
          title: "Report 1: the desk's first page",
          body: "Pages are numbered from 1, but `pageByNumber` works out where a page starts as if they were numbered from 0. Fix it so page 1 starts with the newest item and every item is on exactly one page.",
          hints: [
            "Work out by hand where page 1 should start for `size` 4, and where page 2 should start.",
            "Page `page` starts `page - 1` whole pages into the list.",
          ],
          tests: [
            {
              id: "first",
              name: "page 1 starts with the newest item",
              code: `const { pageByNumber } = require("./pages");
${found}
const got = ids(pageByNumber(found, 1, 4).items);
assert.equal(got, "f-1201 f-1202 f-1203 f-1204", "page 1 of 4 should be the four newest, f-1201 to f-1204, but it was: " + got);`,
            },
            {
              id: "all",
              name: "every item is on exactly one page, and no page is empty",
              code: `const { pageByNumber } = require("./pages");
${rng}
for (let trial = 0; trial < 200; trial++) {
  const items = randomItems(1 + pick(30), 12);
  const size = 1 + pick(7);
  const first = pageByNumber(items, 1, size);
  assert.equal(first.pages, Math.ceil(items.length / size), "pages should be " + Math.ceil(items.length / size) + " for " + items.length + " items, " + size + " to a page");
  const seen = [];
  for (let n = 1; n <= first.pages; n++) {
    const page = pageByNumber(items, n, size).items;
    assert(page.length > 0, "page " + n + " of " + first.pages + " is empty (" + items.length + " items, " + size + " to a page)");
    seen.push(...page);
  }
  assert.equal(seen.map((x) => x.id).join(" "), [...items].sort(order).map((x) => x.id).join(" "), "pages 1 to " + first.pages + " together should show every item once, newest first (" + items.length + " items, " + size + " to a page)");
}`,
            },
          ],
        },
        {
          id: "ties",
          title: "Report 2: the missing glasses",
          body: "When the app asks for the page after a cursor, it gets only items found **strictly earlier** than the cursor's time. Items found in the same second as the last item shown, but later in the list, are never shown. Fix `pageAfter` so the next page starts right after the cursor's position in the list's own order.",
          hints: [
            "The list is ordered by time and then by id, so \"after the cursor\" must look at both.",
            "`newestFirst(item, last)` is positive exactly when `item` comes after `last` in the list. `last` has a `foundAt` and an `id`, which is all `newestFirst` reads.",
          ],
          tests: [
            {
              id: "glasses",
              name: "items logged in the same second as a page's last item are not lost",
              code: `const { pageAfter } = require("./pages");
${found}
const first = pageAfter(found, null, 4);
assert.equal(ids(first.items), "f-1201 f-1202 f-1203 f-1204", "the first page should be the four newest, got " + ids(first.items));
const second = pageAfter(found, first.next, 4);
assert.equal(ids(second.items), "f-1205 f-1206 f-1207 f-1208", "the next page should go on with the rest of the 10:42 box, f-1205 to f-1207, then f-1208; got " + ids(second.items));`,
            },
            {
              id: "random",
              name: "scrolling shows every item once, on 500 random lists with many shared times",
              code: `const { pageAfter } = require("./pages");
${rng}
for (let trial = 0; trial < 500; trial++) {
  const items = randomItems(pick(40), 1 + pick(8));
  const limit = 1 + pick(6);
  const seen = [];
  let cursor = null;
  for (let pages = 0; pages <= items.length + 1; pages++) {
    const page = pageAfter(items, cursor, limit);
    assert(page.items.length <= limit, "a page held " + page.items.length + " items, more than the limit of " + limit);
    seen.push(...page.items.map((x) => x.id));
    cursor = page.next;
    if (cursor === null) break;
  }
  const want = [...items].sort(order).map((x) => x.id);
  assert.equal(seen.join(" "), want.join(" "), "scrolling " + items.length + " items, " + limit + " at a time, should show each once in order; " + (want.length - new Set(seen).size) + " never appeared");
}`,
            },
            {
              id: "gone",
              name: "still works if the cursor's own item has since been removed",
              code: `const { pageAfter } = require("./pages");
${found}
const first = pageAfter(found, null, 5);
const claimed = found.filter((x) => x.id !== "f-1205"); // the coat was collected
const second = pageAfter(claimed, first.next, 5);
assert.equal(ids(second.items), "f-1206 f-1207 f-1208 f-1209 f-1210", "the cursor still marks a place in the list after its item has gone; got " + ids(second.items));`,
            },
          ],
        },
        {
          id: "guard",
          title: "A guard against both",
          body: `Write \`guard(mod)\` in \`guard.js\`. \`mod\` is a module with the same functions as \`pages.js\`. The guard builds its own list of items, pages through it with \`mod.pageAfter\`, starting from a \`null\` cursor and following \`next\` until it is \`null\`, and **throws an Error** if what it saw is not every item exactly once, in the list's order. If all is well it returns quietly.

The check runs your guard against a correct \`pageAfter\`, which it must pass, and against two broken ones, each of which it must catch. A guard only catches what its list can show: think about which lists and page sizes would have caught Report 2. Stop after a sensible number of pages, so a broken version cannot keep you paging for ever.`,
          hints: [
            "Give several items the same `foundAt`, and list them out of order so the guard does not rely on the input being sorted.",
            "Try every page size from 1 to about 8: some page will then end in the middle of a group of equal times.",
            "Work out the expected order inside the guard with your own comparison, rather than trusting `mod`, and compare the ids you saw with it.",
          ],
          tests: [
            {
              id: "passes",
              name: "your guard passes a correct pageAfter",
              code: `${versions}
try {
  guard(right);
} catch (e) {
  assert(false, "your guard threw on a correct pageAfter: " + (e && e.message));
}`,
            },
            {
              id: "ties",
              name: "your guard catches a pageAfter that loses items sharing a time",
              code: `${versions}
assert.throws(() => guard(losesTies), undefined, "your guard passed a pageAfter that loses items found in the same second as the last item of a page. Does your list have items that share a time, and page sizes that end a page among them?");`,
            },
            {
              id: "repeats",
              name: "your guard catches a pageAfter that repeats items",
              code: `${versions}
assert.throws(() => guard(marksFirst), undefined, "your guard passed a pageAfter whose cursor marks the first item of a page instead of the last, so items repeat. Check for repeats, with pages of 2 or more.");`,
            },
          ],
        },
      ],
      solution: { "pages.js": pagesFixed, "guard.js": guardSolution },
    },
  ],
};
