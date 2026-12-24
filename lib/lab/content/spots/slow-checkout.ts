import { scene, vary } from "../../scene";
import type { Spot } from "../../types";

const start = scene({
  nodes: {
    buyers: { kind: "users", at: [0, 0], count: 9, label: "Customers" },
    checkout: { kind: "server", at: [1.3, 0], label: "Checkout server", load: 20 },
    prices: { kind: "cache", at: [0, -1.4], label: "Prices", sub: "2 ms" },
    couriers: { kind: "external", at: [0, 1.4], label: "Couriers", sub: "asks all eight, 900 ms" },
    stock: { kind: "db", at: [2.7, -1.4], label: "Flower stock", sub: "one at a time, 650 ms" },
    fraud: { kind: "service", at: [1.3, 1.4], label: "Fraud check", sub: "60 ms", icon: "shield" },
    card: { kind: "external", at: [2.7, 0], label: "Card company", sub: "480 ms", icon: "coin" },
    orders: { kind: "db", at: [2.7, 1.4], label: "Orders", sub: "10 ms" },
    mail: { kind: "external", at: [1.3, -2.8], label: "Mail provider", sub: "the receipt, 800 ms", icon: "mail" },
  },
  links: ["buyers <> checkout", "checkout <> prices @s", "checkout <> couriers @s", "checkout <> stock @s", "checkout <> fraud", "checkout <> card", "checkout <> orders @s", "checkout <> mail"],
  flows: ["req+slow 0.8: buyers > checkout", "req+res 0.8: checkout > prices|fraud", "slow+slow 1.2: checkout > couriers|stock|mail", "req+res 0.4: checkout > card", "write+res 0.4: checkout > orders"],
});

const deadline = vary(start, {
  nodes: {
    couriers: { sub: "200 ms, no longer", tag: { text: "7 of 8 have answered", tone: "good" } },
  },
  flows: ["req+res 0.8: buyers > checkout", "req+res 1.6: checkout > couriers|prices|fraud", "slow+slow 0.8: checkout > stock|mail", "req+res 0.4: checkout > card", "write+res 0.4: checkout > orders"],
  note: {
    title: "A typical order",
    rows: [
      { label: "before", value: 100, text: "2.9 s", tone: "bad" },
      { label: "now", value: 76, text: "2.2 s", tone: "warn" },
    ],
  },
});

const shortLock = vary(start, {
  nodes: {
    stock: { sub: "locked for 5 ms", tag: { text: "one spring bouquet, held", tone: "good" } },
  },
  flows: ["req+res 0.8: buyers > checkout", "req+res 1.6: checkout > stock|prices|fraud", "slow+slow 0.8: checkout > couriers|mail", "req+res 0.4: checkout > card", "write+res 0.4: checkout > orders"],
  note: { title: "Two short transactions", rows: ["1  hold it for 15 minutes", "2  charge, nothing locked", "3  turn the hold into a sale"] },
});

const queued = vary(start, {
  nodes: {
    checkout: { tag: { text: "“Order placed”", tone: "good" } },
    line: { kind: "queue", at: [1.3, -1.4], label: "Receipts to send", fill: [3, 7] },
    mail: { tag: { text: "a few seconds later", tone: "good" }, sub: "still 800 ms each" },
  },
  unlink: ["checkout > mail"],
  links: ["checkout > line", "line > mail"],
  flows: ["req+res 0.8: buyers > checkout", "req+res 0.8: checkout > prices|fraud", "slow+slow 0.8: checkout > couriers|stock", "event 0.6: checkout > line", "event 0.5: line > mail", "req+res 0.4: checkout > card", "write+res 0.4: checkout > orders"],
  note: {
    title: "A typical order",
    rows: [
      { label: "before", value: 100, text: "2.9 s", tone: "bad" },
      { label: "now", value: 72, text: "2.1 s", tone: "warn" },
    ],
  },
});

const payment = vary(start, {
  nodes: { card: { tag: { text: "must say yes first", tone: "good" } } },
  note: { title: "If we asked afterwards", rows: [["card accepted", "all well"], ["card refused", "no flowers"]] },
});

const fraud = vary(start, {
  nodes: { fraud: { tag: { text: "before the charge", tone: "good" } } },
  note: { title: "Undoing a bad order", rows: [["before the charge", "free"], ["after it", "fee + refund"]] },
});

const saved = vary(start, {
  nodes: { orders: { tag: { text: "safe on disk", tone: "good" } } },
  note: { title: "The last step for real", rows: ["1  card accepted", "2  order saved, 10 ms", "3  now it is a promise"] },
});

const cached = vary(start, {
  nodes: { prices: { tag: { text: "2 of 2,900 ms", tone: "good" } } },
  note: {
    title: "Where the time goes",
    rows: [
      { label: "other calls", value: 100, text: "2,900 ms", tone: "bad" },
      { label: "prices", value: 1, text: "2 ms", tone: "good" },
    ],
  },
});

const roomy = vary(start, {
  nodes: { checkout: { tag: { text: "80% of it is free", tone: "good" } } },
  note: { title: "With a second server", rows: [["orders a second", "twice"], ["one order", "still 2.9 s"]] },
});

export const slowCheckout: Spot = {
  kind: "spot",
  id: "slow-checkout",
  title: "The slow checkout",
  blurb: "“Place order” takes three seconds at a flower shop. Find the waiting that nobody needed to do.",
  level: "intermediate",
  minutes: 5,
  lesson: "latency",
  brief: [
    "It is the week before Mother’s Day. After pressing “Place order”, a flower shop’s typical customer waits **2.9 seconds**, and one in twenty waits more than six. Some close the page and buy chocolates.",
    "The checkout server takes one step after another: look up prices, ask the couriers which day they can deliver, lock the flowers, check for fraud, charge the card, save the order and let go of the flowers, send the receipt. Then it says “Order placed”. No part is failing.",
  ],
  ask: "Which three parts keep customers waiting longer than they need to?",
  gauges: [
    { key: "p50", label: "Typical order", unit: "s", warn: 1, bad: 2.5 },
    { key: "p95", label: "Slowest 1 in 20", unit: "s", warn: 2, bad: 6 },
    { key: "quit", label: "Give up waiting", unit: "%", warn: 2, bad: 8 },
  ],
  start: { scene: start, values: { p50: 2.9, p95: 6.4, quit: 9 } },
  targets: {
    couriers: {
      name: "Couriers",
      right: true,
      title: "Waiting for the slowest of eight",
      why: [
        "The shop asks eight couriers for a delivery day and waits for every one of them. Each is usually quick, but there is nearly always one having a bad moment, and that one sets the pace for the rest.",
        "Give them **200 ms**, then work with whoever has answered. Seven couriers are plenty to choose from. If none has, promise a day you know you can keep.",
      ],
      see: "latency/7",
      scene: deadline,
      values: { p50: 2.2, p95: 5, quit: 7 },
    },
    stock: {
      name: "Flower stock",
      right: true,
      title: "One bouquet, one line of people",
      why: [
        "Each order locks the row of the flower it wants and keeps it until the order is saved. In between come the fraud check and the card, so the row is taken for **550 ms** at a time. This week nearly everybody wants the same spring bouquet, and they stand in line for it.",
        "Make it two short transactions. The first writes a hold that runs out after 15 minutes. Then charge the card with nothing locked, and let the second turn the hold into a sale.",
      ],
      see: "transactions/11",
      scene: shortLock,
      values: { p50: 2.3, p95: 3.9, quit: 5 },
    },
    mail: {
      name: "Mail provider",
      right: true,
      title: "A receipt can come a little later",
      why: [
        "The order is paid and saved, and the customer is still looking at a spinner while two mail servers say hello. On the day the mail provider is down, nobody can order flowers either.",
        "Put a note in a **queue** and answer. A worker sends the receipt a few seconds later and can try again if it has to. Nobody expects it sooner.",
      ],
      see: "queues/2",
      scene: queued,
      values: { p50: 2.1, p95: 5.2, quit: 6 },
    },
    card: {
      name: "Card company",
      right: false,
      title: "Slow, and worth the wait",
      why: [
        "At 480 ms it is one of the slower steps, but “Order placed” means nothing until the card has been accepted. Ask afterwards, and some customers will hear an hour later that their flowers aren’t coming.",
        "Where a wait can’t be avoided, make sure that nobody else has to wait along with it. Have a look at what is locked in the meantime.",
      ],
      see: "queues/10",
      scene: payment,
      values: { p50: 2.9, p95: 6.4, quit: 9 },
    },
    fraud: {
      name: "Fraud check",
      right: false,
      title: "Sixty milliseconds in the right place",
      why: [
        "The answer is needed before the card is charged. Refusing an order costs nothing, while undoing one means a refund, a fee, and sometimes a bouquet that has already left.",
        "It is quick and steady as well. If it ever grew slow, it could run while the couriers are being asked, since neither needs the other’s answer.",
      ],
      see: "queues/10",
      scene: fraud,
      values: { p50: 2.9, p95: 6.4, quit: 9 },
    },
    orders: {
      name: "Orders",
      right: false,
      title: "The step that makes it true",
      why: [
        "Ten milliseconds to put the order on disk. From then on the shop can say “Order placed” and mean it, even if the server loses power a second later.",
        "Saving it after the answer would win nothing a customer could notice, and now and then it would lose an order somebody has paid for.",
      ],
      see: "storage-engines/2",
      scene: saved,
      values: { p50: 2.9, p95: 6.4, quit: 9 },
    },
    prices: {
      name: "Prices",
      right: false,
      title: "As good as free already",
      why: [
        "The prices come from memory and take **2 of the 2,900 ms**. Make that step twice as fast and nobody will ever know. Start with the big numbers.",
      ],
      see: "latency/8",
      scene: cached,
      values: { p50: 2.9, p95: 6.4, quit: 9 },
    },
    checkout: {
      name: "Checkout server",
      right: false,
      title: "Plenty of room, little to do",
      why: [
        "The server is 20% busy. For most of those 2.9 seconds it is waiting for somebody else to answer. With a second server you could take more orders at once, and each would still last as long.",
        "More machines help with **how many**. The complaint here is about **how long**.",
      ],
      see: "latency/2",
      scene: roomy,
      values: { p50: 2.9, p95: 6.4, quit: 9 },
    },
  },
  takeaway: "For each call, ask whether the customer needs its answer before leaving the page: if not, queue it, and if so, set a limit and hold no locks meanwhile. Together the three changes bring 2.9 seconds down to about 0.8.",
  see: "latency/7",
};
