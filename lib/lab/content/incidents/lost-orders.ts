import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    customer: { kind: "client", at: [0, 0], label: "Customer", sub: "paid for order 5512" },
    orders: { kind: "service", at: [1.1, 0], label: "Order service", state: "down", tag: { text: "restarted in between", tone: "bad" } },
    shopDb: { kind: "db", at: [1.1, 1.3], label: "Shop database", tag: { text: "5512: paid", tone: "good" } },
    line: { kind: "queue", at: [2.3, 0], label: "Orders to pack", fill: [2, 7] },
    warehouse: { kind: "worker", at: [3.5, 0], label: "Warehouse", icon: "box", tag: { text: "5512? never heard of it", tone: "bad" } },
  },
  links: ["customer <> orders", "orders > shopDb | 1  save", "orders x> line | 2  send", "line > warehouse"],
  flows: ["req+slow 0.6: customer > orders", "write 0.8: orders > shopDb", "bad 0.7: orders > line !", "event 0.5: line > warehouse"],
});

const sendFirst = vary(start, {
  nodes: {
    shopDb: { tag: { text: "5512: no such order", tone: "bad" } },
    warehouse: { tag: { text: "packs 5512 regardless", tone: "warn" } },
  },
  links: ["orders x> shopDb | 2  save", "orders > line | 1  send"],
  flows: ["req+slow 0.6: customer > orders", "event 0.9: orders > line > warehouse", "bad 0.7: orders > shopDb !"],
});

const outbox = vary(start, {
  nodes: {
    customer: { sub: undefined },
    orders: { state: undefined, tag: undefined },
    shopDb: { tag: { text: "order + message, together", tone: "good" } },
    sender: { kind: "worker", at: [2.3, 1.3], label: "Sender", sub: "carries on after a crash" },
    warehouse: { tag: { text: "5512: packed", tone: "good" } },
  },
  unlink: ["orders > line"],
  links: ["orders > shopDb", "shopDb > sender", "sender > line"],
  flows: ["req+res 0.8: customer > orders", "write 0.8: orders > shopDb", "event 0.8: shopDb > sender > line > warehouse"],
  note: { title: "Messages in the database", rows: [["order 5510", "sent"], ["order 5511", "sent"], ["order 5512", "to send"]] },
});

const retried = vary(start, {
  nodes: {
    orders: { tag: { text: "the retries died with it", tone: "bad" } },
  },
  note: { title: "Order 5512", rows: [["save the order", "done"], ["send, try 1", "crashed here"], ["send, try 2 to 5", "never ran"], ["after the restart", "no memory"]] },
});

const compared = vary(start, {
  nodes: {
    customer: { sub: "waits up to an hour" },
    shopDb: { tag: { text: "5512: paid at 14:03", tone: "plain" } },
    sender: { kind: "scheduler", at: [2.3, 1.3], label: "Hourly check", tag: { text: "one is missing", tone: "warn" } },
    warehouse: { tag: { text: "5512: here at 15:00", tone: "warn" } },
  },
  links: ["shopDb > sender", "sender > line"],
  flows: ["req+slow 0.6: customer > orders", "write 0.8: orders > shopDb", "bad 0.6: orders > line !", "ping 0.8: shopDb > sender", "event 0.3: sender > line > warehouse"],
});

const saferQueue = vary(start, {
  nodes: {
    copy2: { kind: "queue", at: [2.3, -1.2], label: "Second copy", fill: [2, 7] },
    copy3: { kind: "queue", at: [3.5, -1.2], label: "Third copy", fill: [2, 7] },
    line: { sub: "every message kept" },
  },
  links: ["line ~> copy2", "copy2 ~> copy3"],
  flows: ["req+slow 0.6: customer > orders", "write 0.8: orders > shopDb", "bad 0.7: orders > line !", "event 0.5: line > warehouse", "write 0.4: line > copy2 > copy3"],
});

export const lostOrders: Incident = {
  kind: "incident",
  id: "lost-orders",
  title: "Paid, but never packed",
  blurb: "Five orders a day vanish between the shop and the warehouse, and every part says it did its job.",
  level: "advanced",
  minutes: 4,
  lesson: "sagas",
  brief: [
    "A coffee roaster sends out 4,000 orders a day. About **five times a day** somebody has paid and no coffee comes. The shop’s database has the order, marked as paid. The warehouse has never heard of it.",
    "All other orders reach the warehouse within a second. The queue in between has lost nothing and refused nothing all month. The missing orders do have one thing in common. Each was placed in the very second an order server restarted, for a release or because it had run out of memory.",
  ],
  ask: "How do you close the gap?",
  gauges: [
    { key: "lost", label: "Orders never sent", unit: "/day", warn: 1, bad: 3 },
    { key: "ghost", label: "Parcels, no order", unit: "/day", warn: 1, bad: 3 },
    { key: "wait", label: "Slowest to arrive", unit: "min", warn: 15, bad: 120 },
  ],
  start: { scene: start, values: { lost: 5, ghost: 0, wait: "never" } },
  options: [
    {
      text: "Send the message first and save the order afterwards, so that the warehouse always hears of it",
      verdict: "bad",
      title: "The gap has moved to the other side",
      why: [
        "The warehouse does hear of every order now. But a server can stop right after sending as well, and then the order itself was never saved. Five parcels a day are packed for orders the shop knows nothing about, and nobody can change, refund or explain them.",
        "Two separate writes always have a moment between them. Swapping them decides which half goes missing.",
      ],
      scene: sendFirst,
      values: { lost: 0, ghost: 5, wait: 0.1 },
    },
    {
      text: "Save the message in the shop’s database along with the order, and have a small worker send it on",
      verdict: "best",
      title: "Saved together, sent when possible",
      why: [
        "The order and its message are written in **one transaction**. Whatever moment the server picks to stop, either both are there or neither is. The worker passes new messages to the queue, and after a crash of its own it carries on where it left off.",
        "This is a **transactional outbox**. The worker can stop between sending a message and ticking it off, and will then send it twice. So the warehouse has to skip an order number it already has.",
      ],
      scene: outbox,
      values: { lost: 0, ghost: 0, wait: 1 },
    },
    {
      text: "Try the send up to five times, with a longer pause before each, until the queue confirms it",
      verdict: "bad",
      title: "Nobody left to try again",
      why: [
        "The queue never refused anything. The server stopped **between** saving the order and sending the message, and the code that would have tried again stopped with it. After the restart, nothing remembers that a message was due.",
        "Retries are right for a queue that is out of reach for a moment. Here it is the sender who has gone.",
      ],
      scene: retried,
      values: { lost: 5, ghost: 0, wait: "never" },
    },
    {
      text: "Every hour, compare the paid orders with the warehouse’s list, and send the missing ones again",
      verdict: "ok",
      title: "Found within the hour",
      why: [
        "Nothing stays lost. An order that fell through is found at the next check and sent again, provided the warehouse skips the ones it already has. Many shops run a comparison like this, and it is worth keeping as a **safety net**.",
        "The hole is still there, though. Five orders a day arrive up to an hour late, and the job has to know which orders are too fresh to worry about. Repair the cause, and let the check find nothing.",
      ],
      scene: compared,
      values: { lost: 0, ghost: 0, wait: 60 },
    },
    {
      text: "Move to a queue that writes each message to three disks before it says that it has it",
      verdict: "bad",
      title: "A safer home for messages it never got",
      why: [
        "The queue has kept every message it was given. The five missing ones were never handed over, so it makes no difference how many disks were waiting for them.",
        "Look for the last place where the order was seen. That is the shop’s database, so the gap comes straight after it.",
      ],
      scene: saferQueue,
      values: { lost: 5, ghost: 0, wait: "never" },
    },
  ],
  takeaway: "Saving something and telling others about it are two steps, and a crash can fall between them. Save the message in the same transaction as the data, and send it from there.",
  see: "sagas/8",
};
