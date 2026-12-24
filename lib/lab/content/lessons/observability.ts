import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const phoned = scene({
  nodes: {
    swimmers: { kind: "users", at: [0, 0], count: 11, label: "Swimmers", tag: { text: "“it just spins”", tone: "bad" } },
    app: { kind: "server", at: [1, 0], label: "Booking site" },
    pay: { kind: "service", at: [2, 0], label: "Payments", icon: "coin" },
    lanes: { kind: "db", at: [1, 1.2], label: "Lanes" },
    desk: { kind: "external", at: [0, 1.2], label: "Front desk", icon: "chat", sub: "forty calls by 07:40" },
    noor: { kind: "phone", at: [0, 2.3], label: "Noor, developer", sub: "looks for a laptop" },
  },
  links: ["swimmers <> app", "app <> lanes", "app <> pay", "swimmers ~> desk", "desk ~> noor"],
  flows: ["req+slow 1.4: swimmers > app", "slow 0.8: app > pay", "req+res 0.8: app > lanes", "event 0.8: swimmers > desk > noor"],
});

const measured = vary(phoned, {
  nodes: {
    swimmers: { tag: undefined },
    desk: null,
    noor: null,
    mon: { kind: "monitor", at: [2, 1.2], label: "Metrics", sub: "numbers, every 15 s" },
  },
  links: ["mon <> pay", "mon <> lanes", "mon <> app"],
  flows: ["req+res 1.4: swimmers > app", "req+res 1.4: app > lanes|pay", "ping+ping 1.5: mon > app|pay|lanes"],
});

const golden = vary(measured, {
  nodes: {
    app: { tag: { text: "slow", tone: "bad" } },
    pay: { tag: { text: "10 of 10 connections", tone: "bad" } },
  },
  flows: ["req+slow 1.4: swimmers > app", "slow 0.8: app > pay", "ping+ping 1.5: mon > app|pay|lanes"],
  note: {
    title: "Booking site, 07:05",
    rows: [
      { label: "latency", value: 88, text: "4.2 s", tone: "bad" },
      { label: "traffic", value: 60, text: "180/s", tone: "good" },
      { label: "errors", value: 12, text: "1.2%", tone: "warn" },
      { label: "saturation", value: 100, text: "100%", tone: "bad" },
    ],
  },
});

const percentiles = vary(measured, {
  nodes: {
    swimmers: { sub: "1 in 100 waits 6 s" },
    mon: { sub: "average: 240 ms, “fine”" },
  },
  note: {
    title: "An ordinary Tuesday",
    rows: [
      { label: "average", value: 4, text: "240 ms", tone: "good" },
      { label: "p50", value: 2, text: "90 ms", tone: "good" },
      { label: "p95", value: 15, text: "900 ms", tone: "warn" },
      { label: "p99", value: 100, text: "6 s", tone: "bad" },
    ],
  },
});

const logs = vary(measured, {
  nodes: {
    mon: null,
    logs: { kind: "search", at: [2, 1.2], label: "Logs", sub: "request 81c2: 9 lines", icon: "page", tone: "ochre" },
  },
  links: ["app ~> logs", "pay ~> logs", "lanes ~> logs"],
  flows: ["req+res 1.2: swimmers > app", "req+res 1.2: app > lanes|pay", "event 1.6: app|pay|lanes > logs"],
  note: { title: "One line, from Payments", rows: [["time", "07:04:31.208"], ["request", "81c2"], ["event", "waiting"], ["pool", "10 of 10"], ["waited_ms", "3900"]] },
});

const trace = vary(logs, {
  nodes: {
    logs: null,
    swimmers: { count: 1, label: "Request 81c2", sub: "one booking" },
    traces: { kind: "monitor", at: [2, 1.2], label: "Traces", sub: "who called whom, when", icon: "link" },
    pay: { tag: { text: "3.9 s of the 4.2", tone: "bad" } },
  },
  links: ["app ~> traces", "pay ~> traces", "lanes ~> traces"],
  flows: ["slow 0.7: swimmers > app > pay", "req+res 0.4: app > lanes", "event 0.9: app|pay|lanes > traces"],
  note: {
    title: "Request 81c2, 4.2 s",
    rows: [
      { label: "booking site", value: 100, text: "4.2 s", tone: "warn" },
      { label: "sign-in", value: 1, text: "40 ms", tone: "good" },
      { label: "find a lane", value: 3, text: "110 ms", tone: "good" },
      { label: "payments", value: 93, text: "3.9 s", tone: "bad" },
    ],
  },
});

const paged = vary(measured, {
  nodes: {
    lanes: null,
    app: { tag: { text: "1 in 20 over 2 s", tone: "bad" } },
    noor: { kind: "phone", at: [0.8, 1.2], label: "Noor’s phone", sub: "rings at 07:04", icon: "bell", tag: { text: "bookings are slow", tone: "warn" } },
    mon: { sub: "checks every minute" },
  },
  links: ["mon > noor"],
  flows: ["req+slow 1.4: swimmers > app", "req+slow 0.8: app > pay", "ping+ping 1: mon > app|pay", "event 0.6: mon > noor"],
  note: { title: "Wake someone up for", rows: ["yes  bookings slow, failing", "yes  disk full by tonight", "no   one server at 90% CPU", "no   a job that retried"] },
});

const hunt = scene({
  nodes: {
    noor: { kind: "phone", at: [0, 0], label: "Noor", icon: "bell", sub: "07:04, coffee in hand" },
    mon: { kind: "monitor", at: [1.1, 0], label: "Metrics", sub: "how bad, since when", tag: { text: "07:05  payments is slow", tone: "warn" } },
    traces: { kind: "monitor", at: [1.1, -1.2], label: "Traces", sub: "where the time went", icon: "link", tag: { text: "07:07  3.9 s in payments", tone: "warn" } },
    logs: { kind: "search", at: [2.3, -1.2], label: "Logs", sub: "what it said", icon: "page", tone: "ochre", tag: { text: "07:09  pool 10 of 10", tone: "bad" } },
    pay: { kind: "service", at: [2.3, -2.4], label: "Payments", icon: "coin", tag: { text: "07:12  pool set to 40", tone: "good" } },
  },
  links: ["noor > mon", "mon > traces", "traces > logs", "logs > pay"],
  flows: ["req 1.2: noor > mon > traces > logs > pay"],
});

const sampled = vary(trace, {
  nodes: {
    swimmers: { count: 11, label: "Swimmers", sub: "3M requests a day" },
    pay: { tag: undefined },
    pick: { kind: "gateway", at: [2, 1.2], label: "Collector", sub: "decides at the end" },
    traces: { at: [1, 2.4], sub: "115,000 kept a day" },
  },
  unlink: ["app > traces", "pay > traces", "lanes > traces"],
  links: ["app ~> pick", "pay ~> pick", "lanes ~> pick", "pick > traces | about 4% @y"],
  flows: ["req+res 1.4: swimmers > app", "req+res 1: app > lanes|pay", "event 1.8: app|pay|lanes > pick", "event 0.2: pick > traces"],
  note: {
    title: "Which traces to keep",
    rows: [
      { label: "failed", value: 100, text: "all", tone: "bad" },
      { label: "over 2 s", value: 100, text: "all", tone: "warn" },
      { label: "the rest", value: 2, text: "1 in 100", tone: "good" },
    ],
  },
});

const labels = vary(measured, {
  nodes: {
    mon: { state: "hot", load: 97, sub: "1.2M separate series" },
    app: { tag: { text: "label: member id", tone: "bad" } },
  },
  note: {
    title: "One metric, many series",
    rows: [["5 pages", "5"], ["× 4 outcomes", "20"], ["× 3 servers", "60"], ["× 20,000 members", "1,200,000"]],
  },
});

const whole = scene({
  nodes: {
    swimmers: { kind: "users", at: [0, 0], count: 11, label: "Swimmers" },
    app: { kind: "server", at: [1, 0], label: "Booking site" },
    pay: { kind: "service", at: [2, 0], label: "Payments", icon: "coin" },
    pick: { kind: "gateway", at: [1, 1.2], label: "Collector", sub: "keeps the odd ones" },
    mon: { kind: "monitor", at: [-0.1, 1.2], label: "Metrics", sub: "something is wrong" },
    traces: { kind: "monitor", at: [1, 2.4], label: "Traces", icon: "link", sub: "where" },
    logs: { kind: "search", at: [2.2, 1.2], label: "Logs", icon: "page", tone: "ochre", sub: "what" },
    noor: { kind: "phone", at: [-0.1, 2.3], label: "Noor’s phone", sub: "quiet, most nights", icon: "bell" },
  },
  links: ["swimmers <> app", "app <> pay", "app ~> pick", "pay ~> pick @s", "pick > mon", "pick > traces", "pick > logs", "mon > noor"],
  flows: ["req+res 1.4: swimmers > app > pay", "event 1.2: app|pay > pick", "event 1.2: pick > mon|traces|logs", "event 0.2: mon > noor"],
});

export const observability: Lesson = {
  id: "observability",
  title: "Seeing inside",
  summary: "Learn that something is wrong before the phone rings, and find out where without guessing.",
  minutes: 10,
  level: "beginner",
  metrics: [
    { key: "notice", label: "Time to notice", unit: "min", warn: 10, bad: 30 },
    { key: "cause", label: "Time to find why", unit: "min", warn: 20, bad: 60 },
    { key: "cost", label: "Monthly cost", unit: "$", warn: 800, bad: 1500 },
  ],
  goals: [
    { text: "Pick the four numbers worth watching first", step: 3 },
    { text: "Read a percentile, and distrust an average", step: 4 },
    { text: "Write alerts people don’t learn to ignore", step: 7 },
    { text: "Use metrics, traces and logs for what each does best", step: 8 },
    { text: "Keep the bill from growing faster than the site", step: 10 },
  ],
  steps: [
    {
      title: "The front desk found out first",
      short: "A phone call",
      kind: "problem",
      body: [
        "A city’s swimming pools open next week’s lanes for booking every Monday at 07:00. This Monday the site is so slow that people give up and call the front desk. At **07:40** the desk calls Noor, who built it.",
        "She opens her laptop and has nothing to look at. Is it the site, the database, payments? She restarts things, reads files on three servers, and finds the cause two and a half hours later.",
      ],
      metrics: { notice: 40, cause: 150, cost: 0 },
      scene: phoned,
    },
    {
      title: "Have every part report numbers",
      short: "Metrics",
      kind: "build",
      body: [
        "Each part of the site keeps a few counters: requests handled, errors, time spent. Every 15 seconds a collector reads them and stores the values with the time. These are [[metrics]], and the place they live is a [[time series database]].",
        "A number every 15 seconds takes very little space, however busy the site is. So you can keep a year of them, and compare this Monday with last Monday.",
      ],
      changed: ["+ Counters in every part of the site", "+ A store for them, and a page of graphs"],
      metrics: { notice: 40, cause: 90, cost: 60 },
      scene: measured,
    },
    {
      title: "Four numbers to watch first",
      short: "Golden signals",
      kind: "idea",
      body: [
        "You could graph hundreds of things. Start with the four [[golden signals]]. **Latency**: how long requests take. **Traffic**: how many there are. **Errors**: how many fail. **Saturation**: how full the scarcest part is.",
        "The first three describe what swimmers feel. The fourth hints at why. Here traffic is normal for a Monday, but every payment connection is in use, and that is worth a look.",
      ],
      aside: { kind: "tip", text: "Measure these for each service, in the same way. A new colleague can then read any graph in the building after learning one." },
      metrics: { notice: 40, cause: 60, cost: 60 },
      scene: golden,
    },
    {
      title: "The average says everything is fine",
      short: "Percentiles",
      kind: "detail",
      body: [
        "On an ordinary day the average is 240 ms. Sort the requests by time instead. Half finish within 90 ms: that is the [[median]], or p50. But the slowest one in a hundred takes **6 seconds**. That is p99, the 99th [[percentile]], and no graph of averages shows it.",
        "One in a hundred sounds rare. A swimmer who loads twenty pages has nearly a one in five chance of meeting it.",
      ],
      aside: { kind: "careful", text: "You can’t average percentiles. The p99 of three servers isn’t the mean of their three p99s. Store counts per time range, a histogram, and add those up." },
      metrics: { notice: 40, cause: 60, cost: 60 },
      scene: percentiles,
    },
    {
      title: "Write down what happened, as data",
      short: "Logs",
      kind: "build",
      body: [
        "Metrics say how many payments were slow. A line in the [[logs]] says what happened to **one** of them. Send the lines from every part to one place, and write them as named fields, not sentences. This is [[structured logging]], and it means you can search for `pool = 10 of 10`.",
        "Give each request an id at the front door and put it in every line. Nine lines from three machines then read as one story.",
      ],
      changed: ["+ All log lines in one searchable place", "+ A request id in every line"],
      aside: { kind: "careful", text: "Logs live a long time and many people read them. Keep out passwords, card numbers and anything about a swimmer you don’t need." },
      metrics: { notice: 40, cause: 35, cost: 240 },
      scene: logs,
    },
    {
      title: "Follow one request all the way",
      short: "Traces",
      kind: "build",
      body: [
        "Request 81c2 took 4.2 seconds. Where did they go? Each part records when it started and finished its piece, called a [[span]], and passes the request id along when it calls the next. Put together, the spans form a trace. This is [[distributed tracing]].",
        "Drawn as bars, the answer is plain: finding a lane took 110 ms, payments **3.9 seconds**. Nobody has to argue about whose service it is.",
      ],
      changed: ["+ Timed spans from every service, joined by request id"],
      aside: { kind: "tip", text: "OpenTelemetry is a common format for all three kinds of data. Using it means that you can change where you send them later without touching the code again." },
      metrics: { notice: 40, cause: 10, cost: 1900 },
      scene: trace,
    },
    {
      title: "Wake someone for what swimmers feel",
      short: "Alerts",
      kind: "build",
      body: [
        "So far nobody finds out unless they are looking. Add an alert: if more than one request in twenty takes over 2 seconds, for three minutes in a row, call Noor. At 07:04 her phone rings.",
        "Alert on **symptoms**. A busy processor that nobody notices can wait until morning. Every call that turns out to be nothing teaches people to ignore the next one. That is [[alert fatigue]], and it is how real alarms get missed.",
      ],
      changed: ["+ One alert, on slow or failing bookings"],
      aside: { kind: "tip", text: "Put a link to the right graph and the first three things to check in the alert itself. People are not at their best at 4 a.m." },
      metrics: { notice: 4, cause: 10, cost: 1900 },
      scene: paged,
    },
    {
      title: "The same Monday, eight minutes",
      short: "In use",
      kind: "detail",
      body: [
        "The alert goes off at 07:04. **Metrics** show that the payments step is slow and has been since 07:00. A **trace** of one slow booking puts 3.9 seconds of it in payments. The **log** for that request says why: it was waiting, because all ten database connections were in use.",
        "Noor raises the limit to 40 at 07:12. Each tool narrowed the question for the next one, and the request id carried her across.",
      ],
      metrics: { notice: 4, cause: 5, cost: 1900 },
      scene: hunt,
    },
    {
      title: "Keep the interesting ones",
      short: "Sampling",
      kind: "tradeoff",
      body: [
        "The site handles three million requests a day, bots included, and a trace of every one costs more than the servers it watches. Almost all of them say “that went fine”.",
        "So keep a sample. The collector waits until a request is over, then keeps every failed and every slow one, and **one in a hundred** of the rest. This is [[tail sampling]]. The choice comes at the end because only then do you know which ones were interesting.",
      ],
      changed: ["+ A collector that decides which traces to keep", "~ Monthly cost: $1,900 → $310"],
      metrics: { notice: 4, cause: 6, cost: 310 },
      scene: sampled,
    },
    {
      title: "One label too many",
      short: "Cardinality",
      kind: "tradeoff",
      body: [
        "Someone adds the member id to the request counter, to see who books most. Each combination of labels is stored as its own series. Sixty series become **1.2 million**, and the metrics store falls over on the day you need it.",
        "The number of different values is a label’s [[cardinality]]. Metrics suit labels with a handful of values: page, outcome, server. Anything that names one person or one request belongs in logs and traces.",
      ],
      metrics: { notice: 25, cause: 40, cost: 2600 },
      scene: labels,
    },
    {
      title: "Seeing inside, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Metrics tell you that something is wrong and since when. Traces tell you where. Logs tell you what. One request id ties the last two together.",
        "Start with the four signals per service, look at p99 as well as the middle, and wake people only for what users feel. Then keep everything unusual, and a little of the ordinary.",
      ],
      aside: { kind: "key", text: "The test is a problem nobody expected. If you can find its cause without adding new code first, you can see inside." },
      metrics: { notice: 4, cause: 6, cost: 310 },
      scene: whole,
    },
  ],
};
