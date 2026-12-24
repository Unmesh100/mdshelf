import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    shoppers: { kind: "users", at: [0, 0], count: 9, label: "Shoppers", tag: { text: "“where did my fern go?”", tone: "bad" } },
    lb: { kind: "balancer", at: [1.2, 0], sub: "takes turns" },
    a: { kind: "server", at: [2.5, -1.2], label: "Shop 1", sub: "baskets in memory", load: 34 },
    b: { kind: "server", at: [2.5, 0], label: "Shop 2", sub: "baskets in memory", load: 34 },
    c: { kind: "server", at: [2.5, 1.2], label: "Shop 3", sub: "baskets in memory", load: 34 },
  },
  links: ["shoppers <> lb", "lb <> a,b,c"],
  flows: ["req+res 0.7: shoppers > lb > a", "req+bad 1.4: shoppers > lb > b|c"],
});

const five = vary(start, {
  nodes: {
    a: { load: 21, tag: { text: "has the fern", tone: "good" } },
    b: { load: 21, tag: { text: "no fern", tone: "bad" } },
    c: { label: "Shops 3, 4 and 5", load: 21, tag: { text: "no fern, three times", tone: "bad" } },
  },
  flows: ["req+res 0.45: shoppers > lb > a", "req+bad 1.8: shoppers > lb > b|c|c|c"],
});

const pinned = vary(start, {
  nodes: {
    shoppers: { tag: { text: "a third of them start again", tone: "warn" } },
    lb: { sub: "same person, same shop" },
    a: { load: 58 },
    b: { load: undefined, state: "down", sub: "restarting", tag: { text: "1,300 baskets gone", tone: "bad" } },
    c: { load: 44 },
  },
  links: ["lb x> b"],
  flows: ["req+res 1.4: shoppers > lb > a|c", "bad 0.7: shoppers > lb > b !"],
});

const longer = vary(start, {
  nodes: {
    a: { sub: "kept for a day", load: 36, tag: { text: "has the fern", tone: "good" } },
    b: { sub: "kept for a day", load: 36, tag: { text: "still no fern", tone: "bad" } },
    c: { sub: "kept for a day", load: 36, tag: { text: "still no fern", tone: "bad" } },
  },
});

const store = vary(start, {
  nodes: {
    shoppers: { tag: undefined },
    a: { sub: undefined, load: 35 },
    b: { sub: undefined, load: 35 },
    c: { sub: undefined, load: 35 },
    baskets: { kind: "cache", at: [3.9, 0], label: "Basket store", sub: "answers in 1 ms", tag: { text: "every basket, once", tone: "good" } },
  },
  links: ["a <> baskets", "b <> baskets", "c <> baskets"],
  flows: ["req+res 2.1: shoppers > lb > a|b|c", "req+res 1.5: a|b|c > baskets"],
});

const copies = vary(start, {
  nodes: {
    shoppers: { tag: { text: "“it was empty for a moment”", tone: "warn" } },
    a: { sub: "all 3,900 baskets", load: 57 },
    b: { sub: "all 3,900 baskets", load: 57 },
    c: { sub: "all 3,900 baskets", load: 57 },
  },
  links: ["a <~> b", "b <~> c"],
  flows: ["req+res 1.8: shoppers > lb > a|b|c", "event 1: a > b > c", "event 1: c > b > a"],
});

export const emptyBaskets: Incident = {
  kind: "incident",
  id: "empty-baskets",
  title: "Empty baskets",
  blurb: "A plant shop added two servers so that evenings would be quicker. They are, and now the baskets keep emptying themselves.",
  level: "beginner",
  minutes: 4,
  lesson: "stateless",
  brief: [
    "A houseplant shop went from one server to three on Tuesday, because its evenings had become slow. Since then people write in to say their basket has emptied itself. Some add that it came back when they reloaded the page.",
    "The site is quick again and no server is above 34%. But **two basket pages in three** come up empty, and orders have dropped from 120 an hour to 41. Nobody has touched the basket code in months. A basket is kept for an hour after the last click.",
  ],
  ask: "What do you change?",
  gauges: [
    { key: "empty", label: "Empty baskets", unit: "%", warn: 1, bad: 10 },
    { key: "orders", label: "Orders", unit: "/h", warn: 100, bad: 60 },
    { key: "busy", label: "Busiest server", unit: "%", warn: 75, bad: 90 },
    { key: "lost", label: "Lost if one stops", warn: 1, bad: 1000 },
  ],
  start: { scene: start, values: { empty: 67, orders: 41, busy: 34, lost: 1300 } },
  options: [
    {
      text: "Add two more servers, in case these are short of memory and dropping baskets",
      verdict: "bad",
      title: "Now it’s four in five",
      why: [
        "A basket still lives on one server, and there are now five a click can land on. Four pages in five come up empty instead of two in three.",
        "Memory was never short. When more of something makes a fault worse, ask what those things **fail to share**.",
      ],
      scene: five,
      values: { empty: 80, orders: 25, busy: 21, lost: 780 },
    },
    {
      text: "Have the load balancer send each shopper back to the server they started on",
      verdict: "ok",
      title: "Fine until Thursday’s update",
      why: [
        "Everyone returns to the server that knows them, and the complaints stop that same evening. It took one setting, so it’s a good way to buy time.",
        "On Thursday shop 2 restarts for an update, and the **1,300 baskets** in its memory are gone. The baskets are still in the wrong place. You notice it once a week now instead of on every page.",
      ],
      scene: pinned,
      values: { empty: 4, orders: 108, busy: 58, lost: 1300 },
    },
    {
      text: "Keep baskets for a day instead of an hour, in case they expire too early",
      verdict: "bad",
      title: "They hadn’t expired",
      why: [
        "The fern was in its basket all along, in the memory of shop 1. The next click went to shop 2, which has never heard of it. How long shop 1 remembers makes no difference there.",
        "The reload was the clue. An expired basket doesn’t come back, and this one did, as soon as the turn came round to shop 1 again.",
      ],
      scene: longer,
      values: { empty: 67, orders: 41, busy: 36, lost: 10000 },
    },
    {
      text: "Keep the baskets in one small store that all three servers read and write",
      verdict: "best",
      title: "Any server knows every basket",
      why: [
        "It no longer matters where a click lands. Whichever server gets it looks the basket up in the same place, which adds about a millisecond.",
        "The servers now hold **nothing of their own**. You can restart one at noon, or add three before the next busy evening, and no basket is touched. Run the store as a pair, since every basket depends on it from here on.",
      ],
      scene: store,
      values: { empty: 0, orders: 121, busy: 35, lost: 0 },
    },
    {
      text: "Have each server send every basket change to the other two straight away",
      verdict: "ok",
      title: "Three copies, slightly out of step",
      why: [
        "Each server now holds all 3,900 baskets, so any of them can answer. A click that is quicker than the copy still finds the old basket, about one page in thirty.",
        "Every change is also done three times. With a fourth server it would be four times, so **each server you add helps less** than the one before.",
      ],
      scene: copies,
      values: { empty: 3, orders: 112, busy: 57, lost: 0 },
    },
  ],
  takeaway: "When something breaks on the day you add a second server, look for what the first one was keeping to itself. Shared things belong in a shared place.",
  see: "stateless/4",
};
