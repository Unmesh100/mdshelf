import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const inline = scene({
  nodes: {
    runners: { kind: "users", at: [0, 0], count: 7, label: "Runners", tag: { text: "watching a spinner", tone: "bad" } },
    app: { kind: "server", at: [1, 0], label: "Entry site", sub: "draws the PDF, sends it", load: 74 },
    db: { kind: "db", at: [1, 1], label: "Entries" },
    mail: { kind: "external", at: [2, -1], label: "Mail provider", icon: "mail" },
  },
  links: ["runners <> app", "app <> db", "app > mail | 1.2 s"],
  flows: ["req+slow 0.7: runners > app", "write 0.7: app > db", "slow+res 0.7: app > mail"],
  note: { title: "One entry, 2.8 seconds", rows: [["save the entry", "0.1 s"], ["draw the start number", "1.5 s"], ["send the email", "1.2 s"]] },
});

const queued = scene({
  nodes: {
    runners: { kind: "users", at: [0, 0], count: 7, label: "Runners", tag: { text: "“You’re in.”", tone: "good" } },
    app: { kind: "server", at: [1, 0], label: "Entry site", load: 22 },
    db: { kind: "db", at: [1, 1], label: "Entries" },
    queue: { kind: "queue", at: [1, -1], label: "Email queue", fill: [3, 12] },
    worker: { kind: "worker", at: [2, -1], label: "Worker", sub: "draws and sends", load: 38 },
    mail: { kind: "external", at: [3, -1], label: "Mail provider", icon: "mail" },
  },
  links: ["runners <> app", "app <> db", "app > queue", "queue > worker", "worker > mail"],
  flows: ["req+res 1: runners > app", "write 0.8: app > db", "event 0.8: app > queue", "event 0.8: queue > worker", "slow 0.6: worker > mail"],
});

const outage = vary(queued, {
  nodes: {
    queue: { fill: [10, 12], tag: { text: "3,000 waiting, none lost", tone: "warn" } },
    worker: { load: 6, state: "off", sub: "tries every minute" },
    mail: { state: "down", tag: { text: "out since 14:10", tone: "bad" } },
  },
  links: ["worker x> mail"],
  flows: ["req+res 1: runners > app", "write 0.8: app > db", "event 0.8: app > queue"],
});

const crashed = vary(queued, {
  nodes: {
    queue: { fill: [5, 12], tag: { text: "job 418 back after 60 s", tone: "good" } },
    worker: { label: "Worker 1", sub: "died holding job 418", load: undefined, state: "down" },
    worker2: { kind: "worker", at: [2, 0], label: "Worker 2", sub: "picks it up", load: 41 },
    mail: { at: [3, 0] },
  },
  links: ["queue x> worker", "queue > worker2 @z", "worker2 > mail"],
  unlink: ["worker > mail"],
  flows: ["req+res 1: runners > app", "event 0.8: app > queue", "event+ping 0.8: queue > worker2", "slow 0.6: worker2 > mail"],
  note: { title: "Life of a job", rows: ["1  taken: hidden for 60 s", "2  done: worker confirms", "3  confirmed: deleted", "no word in 60 s: shown again"] },
});

const twice = vary(crashed, {
  nodes: {
    queue: { fill: [4, 12], tag: undefined },
    worker: { sub: "sent it, then died" },
    worker2: { sub: "418 was sent: skips it" },
  },
  links: ["worker2 <> db @y"],
  flows: ["req+res 1: runners > app", "event 0.8: app > queue", "event+ping 0.8: queue > worker2", "req+res 0.8: worker2 > db", "slow 0.4: worker2 > mail"],
});

const poison = vary(queued, {
  nodes: {
    queue: { fill: [5, 12], tag: { text: "job 733, attempt 40", tone: "bad" } },
    worker: { load: undefined, state: "hot", sub: "crashes on one name" },
  },
  flows: ["req+res 1: runners > app", "write 0.8: app > db", "event 0.6: app > queue", "event+bad 2: queue > worker", "slow 0.2: worker > mail"],
});

const dead = vary(queued, {
  nodes: {
    queue: { fill: [2, 12] },
    dlq: { kind: "queue", at: [2, 0.5], label: "Dead letters", tone: "red", fill: [1, 12], sub: "job 733, 5 attempts" },
    oncall: { kind: "users", at: [3, 0.5], count: 1, label: "Someone looks" },
  },
  links: ["worker ~> dlq", "dlq ~> oncall"],
  flows: ["req+res 1: runners > app", "write 0.8: app > db", "event 0.8: app > queue", "event 0.8: queue > worker", "slow 0.6: worker > mail", "bad 0.15: worker > dlq", "ping 0.3: dlq > oncall"],
});

const rush = vary(queued, {
  nodes: {
    runners: { count: 12, sub: "20 entries a second" },
    app: { load: 58 },
    queue: { fill: [12, 12], tag: { text: "13,500 and growing", tone: "bad" } },
    worker: { load: 100, state: "hot", sub: "5 a second at most" },
  },
  flows: ["req+res 2.4: runners > app", "write 1.4: app > db", "event 2.4: app > queue", "event 0.7: queue > worker", "slow 0.7: worker > mail"],
  note: { title: "15 minutes in", rows: [["arrived", "20 × 900 = 18,000"], ["handled", "5 × 900 = 4,500"], ["waiting", "13,500"], ["the last one waits", "45 min"]] },
});

const scaled = vary(queued, {
  nodes: {
    runners: { count: 12, sub: "20 entries a second" },
    app: { load: 58 },
    queue: { fill: [6, 12], tag: { text: "shrinking by 20 a second", tone: "good" } },
    worker: { label: "Workers 1–3", sub: "15 a second", load: undefined },
    worker2: { kind: "worker", at: [2, 0], label: "Workers 4–8", sub: "25 a second" },
    scaler: { kind: "monitor", at: [2, -2], label: "Autoscaler", sub: "watches the oldest job" },
    mail: { at: [3, -1] },
  },
  links: ["queue > worker2 @z", "worker2 > mail @z", "queue ~> scaler @s"],
  flows: ["req+res 2: runners > app", "write 0.7: app > db", "event 1.8: app > queue", "event 2.4: queue > worker|worker2", "slow 1.2: worker|worker2 > mail", "ping 0.5: queue > scaler"],
});

const limits = vary(queued, {
  nodes: {
    runners: { tag: undefined },
    bank: { kind: "external", at: [2, 0], label: "Card payment", icon: "coin", sub: "answer needed now" },
  },
  links: ["app <> bank"],
  flows: ["req+res 0.8: runners > app", "req+res 0.6: app > bank", "event 0.8: app > queue > worker", "slow 0.6: worker > mail"],
  note: { title: "Now, or later?", rows: [["is the card good?", "now"], ["is there a place left?", "now"], ["start number by email", "later"], ["tell the timing firm", "later"], ["update the statistics", "later"]] },
});

const recap = vary(dead, {
  nodes: { worker: { label: "Workers", sub: "as many as needed" }, dlq: { sub: undefined, fill: [0, 12] }, runners: { tag: undefined } },
});

export const queues: Lesson = {
  id: "queues",
  title: "Message queues",
  summary: "Answer now, do the slow part later, and make sure later really comes.",
  minutes: 10,
  level: "beginner",
  reads: ["systems-at-scale/05-work-that-can-wait"],
  metrics: [
    { key: "answer", label: "Answer time", unit: "ms", warn: 500, bad: 2000 },
    { key: "waiting", label: "Jobs waiting", warn: 1000, bad: 5000 },
    { key: "oldest", label: "Oldest job", unit: "min", warn: 5, bad: 30 },
  ],
  goals: [
    { text: "Move slow work out of the request", step: 2 },
    { text: "Survive a worker dying in the middle of a job", step: 4 },
    { text: "Keep one bad message from blocking the rest", step: 7 },
    { text: "Add workers from the right signal", step: 9 },
    { text: "Decide what must not go in a queue", step: 10 },
  ],
  steps: [
    {
      title: "The runner waits for the post",
      short: "Slow sign-up",
      kind: "problem",
      body: [
        "A city marathon takes entries on its website. After the form is sent, the server saves the entry, draws a start number as a PDF, and emails it. Only then does it say “You’re in.”",
        "The saving takes a tenth of a second. The rest takes **2.7 seconds**, and the runner sits through all of it. When the mail provider has a bad day, the whole form fails, although the entry itself was fine.",
      ],
      metrics: { answer: 2800, waiting: 0, oldest: 0 },
      scene: inline,
    },
    {
      title: "Write it down, answer now",
      short: "A queue",
      kind: "build",
      body: [
        "The site now saves the entry, puts a short note in a [[message queue]] (“email the number for entry 418”), and answers. That takes 120 ms. A separate program, a [[worker]], takes notes from the other end and does the slow part.",
        "The side that adds notes is the producer, the side that takes them is the consumer. Neither needs the other to be awake.",
      ],
      changed: ["+ A queue of email jobs", "+ A worker that draws and sends", "~ Answer time: 2,800 ms → 120 ms"],
      aside: { kind: "tip", text: "Put an id in the message and let the worker look up the rest. Messages stay small, and the worker sees the entry as it is now." },
      metrics: { answer: 120, waiting: 3, oldest: 0 },
      scene: queued,
    },
    {
      title: "The mail provider goes down",
      short: "Outage",
      kind: "detail",
      body: [
        "At 14:10 the mail provider stops answering. Runners don’t notice. Entries keep coming in, and the notes pile up in the queue, which keeps them safely on disk.",
        "Fifty minutes later there are 3,000 waiting. When the provider returns, the worker works through the pile and everybody gets their number a little late. The queue has turned **a failure into a delay**.",
      ],
      metrics: { answer: 120, waiting: 3000, oldest: 50 },
      scene: outage,
    },
    {
      title: "A worker dies holding a job",
      short: "Acknowledge",
      kind: "detail",
      body: [
        "If the queue deleted a note the moment it was handed out, a crash would lose it. So a note that is taken is only hidden. The worker sends an [[acknowledgement]] when the work is done, and that is what deletes it.",
        "When worker 1 crashes, no acknowledgement comes. After 60 seconds, the [[visibility timeout]], job 418 appears again and worker 2 takes it.",
      ],
      aside: { kind: "careful", text: "Set the timeout well above your slowest job. If a job takes 70 seconds and the timeout is 60, two workers will be doing it at once. Some brokers hand a job out again as soon as the worker’s connection drops." },
      metrics: { answer: 120, waiting: 5, oldest: 1 },
      scene: crashed,
    },
    {
      title: "So a job can run twice",
      short: "Twice",
      kind: "detail",
      body: [
        "Suppose worker 1 sent the email and died right before confirming. The queue can’t know that, so it hands the job out again. This promise is called [[at-least-once delivery]], and it is what nearly every queue gives you.",
        "The worker has to be ready for repeats. Here it records each number it has sent and looks there first. A rare second email may still slip through; for a card charge you would need a stricter check.",
      ],
      changed: ["+ Workers check whether a job was already done"],
      metrics: { answer: 120, waiting: 4, oldest: 1 },
      scene: twice,
    },
    {
      title: "One job that always fails",
      short: "Poison",
      kind: "problem",
      body: [
        "Entry 733 has a name with a character the PDF library can’t draw. The worker crashes, the note comes back, the worker takes it again, and crashes again. It is on attempt 40.",
        "This is a [[poison message]]. Retrying cures a network hiccup, but this job will fail the same way forever. Every crash also costs ten seconds of restarting, so the jobs behind it wait too.",
      ],
      metrics: { answer: 120, waiting: 45, oldest: 40 },
      scene: poison,
    },
    {
      title: "A place for the hopeless ones",
      short: "Dead letters",
      kind: "build",
      body: [
        "Count the attempts, and wait longer between them. After the fifth, move the note to a second queue, the [[dead-letter queue]], and carry on with the rest.",
        "Nothing is thrown away. A person gets an alert, reads the note and its error, fixes the font, and sends the job back to the main queue.",
      ],
      changed: ["+ At most 5 attempts, with growing pauses", "+ A dead-letter queue, with an alert on it"],
      aside: { kind: "careful", text: "A dead-letter queue nobody looks at is a slow way of losing messages. The alert matters as much as the queue." },
      metrics: { answer: 120, waiting: 2, oldest: 0 },
      scene: dead,
    },
    {
      title: "Entry day",
      short: "Backlog",
      kind: "problem",
      body: [
        "Entries for the spring race open, and twenty arrive every second. One worker, juggling a dozen jobs at a time, manages five. The other fifteen join the [[backlog]].",
        "The site is still quick, so nothing looks wrong. But after a quarter of an hour 13,500 notes are waiting, and the newest runner in line will hear nothing for **45 minutes**. A queue hides this trouble unless you measure it.",
      ],
      metrics: { answer: 140, waiting: 13500, oldest: 11 },
      scene: rush,
    },
    {
      title: "Add workers until it shrinks",
      short: "Scale out",
      kind: "build",
      body: [
        "Workers share a queue without any arrangement: each takes the next note. Eight of them handle 40 a second. Twenty of those keep up with new entries, and the other twenty eat the backlog, which is gone in about eleven minutes.",
        "Let an [[autoscaler]] do this. Processor load is a poor signal, since workers spend their time waiting on the mail provider. The **age of the oldest job** says what runners feel.",
      ],
      changed: ["~ 1 worker → 8", "+ Scaling on the age of the oldest job"],
      aside: { kind: "tip", text: "Check what is behind the workers. If the mail provider allows 30 emails a second, more workers only collect more refusals." },
      metrics: { answer: 140, waiting: 3600, oldest: 3 },
      scene: scaled,
    },
    {
      title: "What should not wait",
      short: "Limits",
      kind: "tradeoff",
      body: [
        "Whether the card was accepted, whether a place is left: the runner needs these before leaving the page, so they stay in the request. A queue suits work whose result can arrive later.",
        "It also adds things to run and to watch. “Done” now means “written down”. And with several workers, jobs may finish in a different order than they started, so don’t queue two steps that must follow each other.",
      ],
      metrics: { answer: 420, waiting: 3, oldest: 0 },
      scene: limits,
    },
    {
      title: "Queues, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Save what matters, leave a note for the slow part, answer. Workers confirm a job only when it is finished, so a crash means a repeat and never a loss. Make repeats harmless.",
        "Cap the attempts and keep the failures where someone will see them. Keep an eye on how long the oldest job has waited, and add workers when that number climbs.",
      ],
      aside: { kind: "key", text: "A queue doesn’t make work faster. It lets the work happen at its own pace while people carry on at theirs." },
      metrics: { answer: 120, waiting: 2, oldest: 0 },
      scene: recap,
    },
  ],
};
