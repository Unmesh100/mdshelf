import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const halfDone = scene({
  nodes: {
    customer: { kind: "client", at: [0, 0], label: "Customer" },
    orders: { kind: "service", at: [1.1, 0], label: "Orders" },
    pianos: { kind: "service", at: [2.4, -1.3], label: "Pianos", tone: "ochre", tag: { text: "no. 212 reserved", tone: "warn" } },
    deposit: { kind: "service", at: [2.4, 0], label: "Payments", tone: "green", tag: { text: "€90 taken", tone: "warn" } },
    movers: { kind: "service", at: [2.4, 1.3], label: "Movers", tone: "orange", tag: { text: "no van that day", tone: "bad" } },
    pianosDb: { kind: "db", at: [3.5, -1.3] },
    depositDb: { kind: "db", at: [3.5, 0] },
    moversDb: { kind: "db", at: [3.5, 1.3] },
  },
  links: ["customer <> orders", "orders <> pianos", "orders <> deposit", "orders <> movers", "pianos > pianosDb", "deposit > depositDb", "movers > moversDb"],
  flows: ["req+bad 0.9: customer > orders", "write+res 1.2: orders > pianos|deposit > pianosDb|depositDb", "req+bad 0.6: orders > movers"],
});

const twoPhase = vary(halfDone, {
  nodes: {
    orders: { label: "Coordinator", state: "down", tag: { text: "died before “commit”", tone: "bad" } },
    pianos: { tag: { text: "voted yes, row locked", tone: "warn" } },
    deposit: { tag: { text: "voted yes, row locked", tone: "warn" } },
    movers: { tag: { text: "voted yes, row locked", tone: "warn" } },
  },
  links: ["orders .. pianos", "orders .. deposit", "orders .. movers"],
  flows: ["slow+bad 0.8: customer > orders"],
  note: { title: "Two-phase commit", rows: ["1  can everyone do this?", "2  yes, yes, yes", "3  then do it", "Stuck between 2 and 3"] },
});

const chain = vary(halfDone, {
  nodes: {
    orders: { tag: undefined },
    pianos: { tag: { text: "1  reserved", tone: "good" } },
    deposit: { tag: { text: "2  €90 taken", tone: "good" } },
    movers: { tag: { text: "3  van booked", tone: "good" } },
  },
  flows: ["req+res 0.9: customer > orders", "write+res 0.7: orders > pianos > pianosDb", "write+res 0.7: orders > deposit > depositDb", "write+res 0.7: orders > movers > moversDb"],
  note: { title: "Each step has an undo", rows: [["reserve piano", "release"], ["take deposit", "refund"], ["book van", "cancel"]] },
});

const backwards = vary(halfDone, {
  nodes: {
    pianos: { tag: { text: "3  released", tone: "plain" } },
    deposit: { tag: { text: "2  €90 refunded", tone: "plain" } },
    movers: { tag: { text: "1  no van", tone: "bad" } },
  },
  flows: ["bad 0.6: movers > orders", "write 0.6: orders > deposit > depositDb", "write 0.6: orders > pianos > pianosDb", "req+res 0.5: customer > orders"],
  note: { title: "The bank statement", rows: [["12 May  deposit", "−€90"], ["12 May  refund", "+€90"]] },
});

const conductor = vary(chain, {
  nodes: {
    orders: { label: "Orders", sub: "runs the saga", tag: { text: "restarted, carries on", tone: "good" } },
    ordersDb: { kind: "db", at: [1.1, 1.3], label: "Orders data" },
    pianos: { tag: undefined },
    deposit: { tag: undefined },
    movers: { tag: { text: "asked again", tone: "warn" } },
    pianosDb: null,
    depositDb: null,
    moversDb: null,
  },
  links: ["orders <> ordersDb"],
  flows: ["req+res 0.7: customer > orders", "write+res 0.8: orders > ordersDb", "req+res 1: orders > movers"],
  note: { title: "saga 8841", rows: [["reserve piano", "done"], ["take deposit", "done"], ["book van", "asked 14:02"]] },
});

const dance = scene({
  nodes: {
    customer: { kind: "client", at: [0, 0], label: "Customer" },
    orders: { kind: "service", at: [1.1, 0], label: "Orders" },
    log: { kind: "log", at: [2.3, 0], label: "Event log", fill: [5, 7] },
    pianos: { kind: "service", at: [3.5, -1.2], label: "Pianos", tone: "ochre", tag: "hears “order placed”" },
    deposit: { kind: "service", at: [3.5, 0], label: "Payments", tone: "green", tag: "hears “piano reserved”" },
    movers: { kind: "service", at: [3.5, 1.2], label: "Movers", tone: "orange", tag: "hears “deposit taken”" },
  },
  links: ["customer <> orders", "orders <> log", "log <> pianos", "log <> deposit", "log <> movers"],
  flows: ["req+res 0.8: customer > orders", "event 0.6: orders > log > pianos", "event 0.6: pianos > log > deposit", "event 0.6: deposit > log > movers"],
});

const dualWrite = vary(dance, {
  nodes: {
    orders: { state: "down", tag: { text: "crashed in between", tone: "bad" } },
    ordersDb: { kind: "db", at: [1.1, 1.3], label: "Orders data", tag: { text: "order 8842 saved", tone: "good" } },
    log: { fill: [2, 7], tag: { text: "8842 never arrived", tone: "bad" } },
    pianos: { state: "off", tag: undefined },
    deposit: { state: "off", tag: undefined },
    movers: { state: "off", tag: undefined },
  },
  links: ["orders > ordersDb | 1", "orders x> log | 2"],
  flows: ["req+slow 0.6: customer > orders", "write 0.8: orders > ordersDb", "bad 0.8: orders > log !"],
});

const outbox = vary(dualWrite, {
  nodes: {
    orders: { state: undefined, tag: undefined },
    ordersDb: { tag: { text: "order + message, together", tone: "good" } },
    relay: { kind: "worker", at: [2.3, 1.3], label: "Relay" },
    log: { fill: [4, 7], tag: undefined },
    pianos: { state: undefined },
    deposit: { state: undefined },
    movers: { state: undefined },
  },
  links: ["orders > ordersDb", "ordersDb > relay", "relay > log"],
  unlink: ["orders > log"],
  flows: ["req+res 0.8: customer > orders", "write 0.8: orders > ordersDb", "event 0.8: ordersDb > relay > log > pianos|deposit|movers"],
  note: { title: "outbox", rows: [["5512  order 8840", "sent"], ["5513  order 8841", "sent"], ["5514  order 8842", "waiting"]] },
});

const twice = scene({
  nodes: {
    ordersDb: { kind: "db", at: [0, 0], label: "Orders data", tag: "5513 not marked as sent" },
    relay: { kind: "worker", at: [1.1, 0], label: "Relay", tag: { text: "restarted, sends again", tone: "warn" } },
    log: { kind: "log", at: [2.3, 0], label: "Event log", fill: [6, 7] },
    deposit: { kind: "service", at: [2.3, 1.3], label: "Payments", tone: "green" },
    depositDb: { kind: "db", at: [1.1, 1.3], label: "Payments data", tone: "green", sub: "with a handled list" },
  },
  links: ["ordersDb > relay", "relay > log", "log > deposit", "deposit > depositDb"],
  flows: ["event 1: ordersDb > relay > log > deposit", "write 0.5: deposit > depositDb"],
  note: { title: "handled", rows: [["5512", "deposit taken"], ["5513", "deposit taken"], ["5513 again", "skip"]] },
});

const between = scene({
  nodes: {
    customer: { kind: "client", at: [0, -0.7], label: "Customer", sub: "order 8842" },
    other: { kind: "client", at: [0, 0.7], label: "Someone else", tag: { text: "“held, try in 10 min”", tone: "warn" } },
    orders: { kind: "service", at: [1.3, 0], label: "Orders", sub: "runs the saga" },
    pianos: { kind: "service", at: [2.5, 0], label: "Pianos", tone: "ochre", tag: { text: "212: held until 14:12", tone: "warn" } },
    timer: { kind: "scheduler", at: [2.5, 1.3], label: "Hold timer", sub: "frees expired holds" },
    desk: { kind: "users", at: [1.3, 1.5], count: 2, label: "Service desk", sub: "3 cases a month" },
  },
  links: ["customer <> orders", "other <> orders", "orders <> pianos", "timer > pianos", "orders ~> desk | undo failed"],
  flows: ["req+res 0.8: customer > orders > pianos", "req+res 0.8: other > orders > pianos", "event 0.2: timer > pianos", "event 0.15: orders > desk"],
  note: { title: "piano 212", rows: [["14:01", "free"], ["14:02", "held for 8842"], ["14:03", "rented"]] },
});

const finished = vary(outbox, {
  nodes: {
    orders: { sub: "runs the saga" },
    ordersDb: { tag: undefined, sub: "state + outbox" },
    pianos: { tag: { text: "reserve · release", tone: "plain" } },
    deposit: { tag: { text: "charge · refund", tone: "plain" } },
    movers: { tag: { text: "book · cancel", tone: "plain" } },
  },
  flows: ["req+res 0.8: customer > orders", "write 0.8: orders > ordersDb", "event 1.2: ordersDb > relay > log > pianos|deposit|movers"],
});

export const sagas: Lesson = {
  id: "sagas",
  title: "Sagas and the outbox",
  summary: "One order, three services, no shared transaction. How to finish the job, or undo it cleanly.",
  minutes: 11,
  level: "advanced",
  reads: ["systems-at-scale/09-selling-the-last-seat"],
  metrics: [
    { key: "stuck", label: "Half-done orders", unit: "/day", warn: 1, bad: 10 },
    { key: "confirm", label: "Time to confirm", unit: "ms", warn: 2000, bad: 5000 },
    { key: "lost", label: "Events lost", unit: "/day", warn: 1, bad: 5 },
  ],
  goals: [
    { text: "Say why a transaction across services is rarely the answer", step: 2 },
    { text: "Break a job into steps that can each be undone", step: 4 },
    { text: "Choose between an orchestrator and choreography", step: 6 },
    { text: "Never save something without telling the others, or the reverse", step: 8 },
  ],
  steps: [
    {
      title: "Paid for, and nothing is coming",
      short: "Half done",
      kind: "problem",
      body: [
        "A company rents out pianos, 3,000 orders a day at the start of term. An order reserves an instrument, takes a €90 deposit and books a van. Three services, each with its own database.",
        "For one order in a hundred there is no van that day. By then the piano is off the market and the money is gone. **Thirty customers a day** have paid for something nobody will deliver.",
      ],
      aside: { kind: "key", text: "Inside one database a transaction would undo everything for you. Here no single database can see the whole order." },
      metrics: { stuck: 30, confirm: 900, lost: "–" },
      scene: halfDone,
    },
    {
      title: "Couldn’t they all commit together?",
      short: "Two-phase",
      kind: "idea",
      body: [
        "They could, with [[two-phase commit]]. A coordinator asks everyone to get ready, everyone promises, and then it says “commit”. Between the promise and that word, each database keeps its rows locked.",
        "If the coordinator dies right there, everyone waits, locks held. The whole order is also as slow as its slowest member, and most payment providers won’t take part at all.",
      ],
      aside: { kind: "tip", text: "Two-phase commit does good work inside distributed databases, where one team runs every participant and coordinators are replicated. Between services, it is rare." },
      metrics: { stuck: 3, confirm: 2600, lost: "–" },
      scene: twoPhase,
    },
    {
      title: "A chain of small transactions",
      short: "The saga",
      kind: "build",
      body: [
        "Let go of the single big transaction. Do three small ones in a row, each committed in its own database, and no locks between them. For every step, write down the action that takes it back.",
        "That is a [[saga]]. When all goes well it only looks like three calls. The difference is the second column: **you have decided in advance how to retreat**.",
      ],
      changed: ["+ One small transaction per service, in a fixed order", "+ An undo action for every step"],
      metrics: { stuck: 30, confirm: 900, lost: "–" },
      scene: chain,
    },
    {
      title: "Going backwards",
      short: "Compensate",
      kind: "detail",
      body: [
        "There is no van. The saga walks back through what it did: refund the deposit, release the piano. These are [[compensating transaction]]s. They don’t erase history as a rollback does; they add to it. The customer sees a charge and a refund.",
        "Some things have no undo, like an email or a van on its way. Put those last, after every step that can still say no.",
      ],
      aside: { kind: "tip", text: "Order steps by how hard they are to take back. Asking for the van first would have cost nothing, and spared most of these refunds." },
      metrics: { stuck: 11, confirm: 900, lost: "–" },
      scene: backwards,
    },
    {
      title: "Somebody has to remember where we are",
      short: "Orchestrator",
      kind: "build",
      body: [
        "Eleven orders a day are still stuck: Orders itself restarted halfway and forgot them. So before each step it writes down what it is about to do, and afterwards what happened. On waking it reads the row and picks up from there. It is now a [[saga orchestrator]].",
        "It can’t tell whether its last request got through, so it asks again. Every step therefore has to be safe to repeat.",
      ],
      changed: ["+ A saved row with the progress of each order", "~ Steps carry the order’s ID, so a repeat does nothing new"],
      metrics: { stuck: 6, confirm: 950, lost: "–" },
      scene: conductor,
    },
    {
      title: "Or let the events lead",
      short: "Choreography",
      kind: "tradeoff",
      body: [
        "In [[saga choreography]] nobody is in charge. Each service listens for the event before its own, does its part and announces it. There is no central piece to build, and a new listener can join without asking.",
        "The price is that the process is written down nowhere. “What happens after the deposit?” means reading three codebases. It suits two or three steps; past that, most teams are glad of a conductor.",
      ],
      metrics: { stuck: 6, confirm: 1400, lost: "–" },
      scene: dance,
    },
    {
      title: "Two writes, one crash",
      short: "Dual write",
      kind: "problem",
      body: [
        "Either way, a service does two things: save to its database, and send a message. Orders saves number 8842, and the process dies before sending. The order exists and nobody will ever act on it.",
        "Sending first is no better: then the crash leaves a message about an order that was never saved. This is the [[dual write problem]]. Around **six orders a day** fall into the gap.",
      ],
      metrics: { stuck: 6, confirm: 950, lost: 6 },
      scene: dualWrite,
    },
    {
      title: "Put the message in the same transaction",
      short: "Outbox",
      kind: "build",
      body: [
        "Add a table named `outbox` to the orders database. The order and its message are written in **one local transaction**: both, or neither. A small relay reads new rows and sends them on. If it crashes, the rows are still there when it returns.",
        "This is the [[transactional outbox]]. The relay can poll the table, or follow the database’s own log, which is called [[change data capture]].",
      ],
      changed: ["+ An outbox table beside the orders", "+ A relay that sends what is in it", "- Sending messages directly from the request"],
      metrics: { stuck: 0, confirm: 1300, lost: 0 },
      scene: outbox,
    },
    {
      title: "Never lost, sometimes twice",
      short: "Duplicates",
      kind: "detail",
      body: [
        "The relay sends message 5513, then crashes before marking it as sent. When it returns it sends 5513 again. That is the bargain: [[at-least-once delivery]].",
        "So the receiver keeps a list of message IDs it has handled, and adds to it in the same transaction as the work itself. A second 5513 is recognised and skipped. The customer pays one deposit.",
      ],
      changed: ["+ Each service records the message IDs it has handled"],
      metrics: { stuck: 0, confirm: 1300, lost: 0 },
      scene: twice,
    },
    {
      title: "What others see in the middle",
      short: "In between",
      kind: "detail",
      body: [
        "For a second or two an order is half done, and everyone can see it. A saga has no isolation. So give the middle a name: piano 212 is not free and not rented, it is **held**, until a time after which it frees itself.",
        "And plan for an undo that fails. Retry it for hours if need be, then hand it to a person with the whole story attached. A few cases a month is normal.",
      ],
      metrics: { stuck: 0, confirm: 1300, lost: 0 },
      scene: between,
    },
    {
      title: "Sagas, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Split the job into local transactions, give each an undo, and save your progress so that a restart can carry on. Write every message next to the data it describes, and expect to receive it twice.",
        "First ask whether you need any of this. If two things must always change together, the simplest saga is keeping them in one database.",
      ],
      aside: { kind: "key", text: "A saga gives up “all at once” and keeps “all, or taken back”. Whoever sees the middle has to be told what it means." },
      metrics: { stuck: 0, confirm: 1300, lost: 0 },
      scene: finished,
    },
  ],
};
