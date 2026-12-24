import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const oneBox = scene({
  nodes: {
    cooks: { kind: "users", at: [0, 0], count: 12, label: "Home cooks", sub: "120 requests a second" },
    box: { kind: "zone", at: [2.25, -0.6], size: [2.7, 2.7], label: "One machine, 4 cores" },
    app: { kind: "server", at: [1.6, 0], label: "Recipe site", state: "hot" },
    db: { kind: "db", at: [2.95, 0], label: "Recipes", state: "hot" },
    photos: { kind: "store", at: [1.6, -1.3], label: "Dish photos", tag: { text: "all want the same memory", tone: "bad" } },
  },
  links: ["cooks <> app", "app <> db", "app <> photos"],
  flows: ["slow+res 2: cooks > app", "slow+res 1: app > db", "slow+res 0.6: app > photos"],
});

const split = scene({
  nodes: {
    cooks: { kind: "users", at: [0, 0], count: 12, label: "Home cooks", sub: "120 requests a second" },
    box: { kind: "zone", at: [1.65, -0.6], size: [1.4, 2.7], label: "Machine 1" },
    app: { kind: "server", at: [1.6, 0], label: "Recipe site", load: 62 },
    photos: { kind: "store", at: [1.6, -1.3], label: "Dish photos" },
    box2: { kind: "zone", at: [3.4, 0], size: [1.4, 1.5], label: "Machine 2" },
    db: { kind: "db", at: [3.3, 0], label: "Recipes", load: 40, tag: { text: "memory to itself", tone: "good" } },
  },
  links: ["cooks <> app", "app <> db | 0.5 ms", "app <> photos"],
  flows: ["req+res 2: cooks > app", "req+res 1.4: app > db", "req+res 0.6: app > photos"],
});

const bigger = vary(split, {
  nodes: {
    cooks: { sub: "300 requests a second" },
    box: { at: [1.55, -0.65], size: [2, 3.4], label: "Machine 1, 16 cores" },
    app: { load: 60, tag: { text: "same code, more room", tone: "good" } },
    db: { load: 55, tag: undefined },
  },
  links: ["app <> db"],
  note: { title: "One evening’s work", rows: [["cores", "4 → 16"], ["memory", "8 → 64 GB"], ["lines of code", "0"], ["site down for", "3 minutes"]] },
});

const ceiling = scene({
  nodes: {
    cooks: { kind: "users", at: [0, 0], count: 12, label: "Home cooks", sub: "900 requests a second" },
    app: { kind: "server", at: [1.5, 0], label: "Recipe site", sub: "64 cores", load: 92, state: "hot", tag: { text: "if this stops, all stops", tone: "bad" } },
    db: { kind: "db", at: [3, 0], label: "Recipes", load: 68 },
  },
  links: ["cooks <> app", "app <> db"],
  flows: ["slow+res 3: cooks > app", "req+res 2: app > db"],
  note: {
    title: "Requests a second it handles",
    rows: [
      { label: "4 cores", value: 20, text: "195" },
      { label: "16 cores", value: 51, text: "500", tone: "good" },
      { label: "64 cores", value: 100, text: "980", tone: "warn" },
    ],
  },
});

const out = scene({
  nodes: {
    cooks: { kind: "users", at: [0, 0], count: 12, label: "Home cooks", sub: "900 requests a second" },
    lb: { kind: "balancer", at: [1.2, 0] },
    app: { kind: "server", at: [2.6, -1.3], label: "Recipe site 1", load: 60 },
    app2: { kind: "server", at: [2.6, 0], label: "Recipe site 2", load: 60 },
    app3: { kind: "server", at: [2.6, 1.3], label: "Recipe site 3", load: 60 },
    db: { kind: "db", at: [4, 0], label: "Recipes", load: 68 },
  },
  links: ["cooks <> lb", "lb <> app,app2,app3", "app <> db", "app2 <> db", "app3 <> db"],
  flows: ["req+res 2.4: cooks > lb > app|app2|app3", "req+res 1.6: app|app2|app3 > db"],
});

const breaks = vary(out, {
  nodes: {
    cooks: { count: 4, sub: undefined, tag: { text: "“where did my list go?”", tone: "bad" } },
    app: { tag: "shopping list: 6 items", load: undefined },
    app2: { tag: { text: "shopping list: empty", tone: "bad" }, load: undefined },
    app3: { tag: { text: "newsletter sent, again", tone: "bad" }, load: undefined },
    db: null,
  },
  flows: ["write 0.6: cooks > lb > app", "bad 0.6: cooks > lb > app2"],
});

const shared = scene({
  nodes: {
    lb: { kind: "balancer", at: [0, 0] },
    alike: { kind: "zone", at: [1.4, 0.1], size: [1.3, 4.2], label: "All the same" },
    app: { kind: "server", at: [1.4, -1.3], label: "Recipe site 1" },
    app2: { kind: "server", at: [1.4, 0], label: "Recipe site 2" },
    app3: { kind: "server", at: [1.4, 1.3], label: "Recipe site 3" },
    clock: { kind: "scheduler", at: [1.4, -2.75], label: "Newsletter timer", sub: "the only one" },
    lists: { kind: "cache", at: [2.9, -1.3], label: "Shopping lists", tag: { text: "shared", tone: "good" } },
    db: { kind: "db", at: [2.9, 0], label: "Recipes" },
    photos: { kind: "store", at: [2.9, 1.3], label: "Dish photos", tag: { text: "shared", tone: "good" } },
  },
  links: ["lb <> app,app2,app3", "app <> lists", "app2 <> db", "app3 <> photos", "clock > app"],
  flows: ["req+res 2: lb > app|app2|app3", "req+res 0.8: app > lists", "req+res 0.8: app2 > db", "req+res 0.8: app3 > photos", "event 0.2: clock > app"],
});

const nextWall = vary(out, {
  nodes: {
    cooks: { sub: "2,000 requests a second" },
    app: { load: 67, label: "Sites 1 and 2" },
    app2: { load: 67, label: "Sites 3 and 4" },
    app3: { load: 67, label: "Sites 5 and 6", tag: { text: "just added", tone: "warn" } },
    db: { load: 96, state: "hot", tag: { text: "one, for everybody", tone: "bad" } },
  },
  flows: ["req+res 2: cooks > lb > app|app2|app3", "slow+res 3: app|app2|app3 > db"],
  note: { title: "Ways out, easiest first", rows: [["cache", "ask less often"], ["replicas", "copies to read"], ["sharding", "split the writes"]] },
});

const upOrOut = scene({
  nodes: {
    up: { kind: "zone", at: [0.75, -1.6], size: [2.8, 1.7], label: "Up" },
    big: { kind: "server", at: [0, -1.6], label: "One big server", sub: "nothing to coordinate" },
    big2: { kind: "server", at: [1.45, -1.6], label: "And a spare", state: "off", sub: "for when it fails" },
    outz: { kind: "zone", at: [0.75, 0.6], size: [2.8, 1.7], label: "Out" },
    s1: { kind: "server", at: [-0.25, 0.6], label: "Small" },
    s2: { kind: "server", at: [0.75, 0.6], label: "Small" },
    s3: { kind: "server", at: [1.75, 0.6], label: "Small" },
  },
  links: ["big ~> big2"],
  note: { title: "Up, or out?", rows: [["databases", "up first"], ["app servers", "out"], ["odd jobs", "one small box"]] },
});

const finished = scene({
  nodes: {
    cooks: { kind: "users", at: [0, 0], count: 12, label: "Home cooks", sub: "900 requests a second" },
    lb: { kind: "balancer", at: [1.2, 0] },
    app: { kind: "server", at: [2.6, -1.3], label: "Recipe site 1", load: 60 },
    app2: { kind: "server", at: [2.6, 0], label: "Recipe site 2", load: 60 },
    app3: { kind: "server", at: [2.6, 1.3], label: "Recipe site 3", load: 60 },
    lists: { kind: "cache", at: [4, -1.3], label: "Shopping lists" },
    db: { kind: "db", at: [4, 0], label: "Recipes", load: 68 },
    photos: { kind: "store", at: [4, 1.3], label: "Dish photos" },
  },
  links: ["cooks <> lb", "lb <> app,app2,app3", "app <> lists", "app2 <> db", "app3 <> photos"],
  flows: ["req+res 2.4: cooks > lb > app|app2|app3", "req+res 0.8: app > lists", "req+res 0.8: app2 > db", "req+res 0.8: app3 > photos"],
});

export const scaling: Lesson = {
  id: "scaling",
  title: "One server, then many",
  summary: "Split the work, buy a bigger machine, then several, and deal with what stops working when there are two.",
  minutes: 9,
  level: "beginner",
  metrics: [
    { key: "rps", label: "Requests", unit: "/s" },
    { key: "busy", label: "Busiest machine", unit: "%", warn: 75, bad: 90 },
    { key: "p95", label: "p95 latency", unit: "ms", warn: 300, bad: 700 },
    { key: "cost", label: "Cost per month", unit: "$" },
  ],
  goals: [
    { text: "Know what to split off first, and why", step: 2 },
    { text: "Tell scaling up from scaling out", step: 5 },
    { text: "Spot code that assumes it is alone", step: 6 },
    { text: "Choose a direction for each part of a system", step: 9 },
  ],
  steps: [
    {
      title: "A recipe on television",
      short: "On TV",
      kind: "problem",
      body: [
        "A small recipe site lives on one rented machine: the website, the database and the photos, side by side. That was fine at twenty requests a second. Then a TV cook praises the lemon tart, and it’s **a hundred and twenty**.",
        "The machine is at 96%. The database wants memory to keep recipes in, the website wants it for visitors, and each slows the other down.",
      ],
      metrics: { rps: 120, busy: 96, p95: 1900, cost: 70 },
      scene: oneBox,
    },
    {
      title: "Give the database its own machine",
      short: "Split it",
      kind: "build",
      body: [
        "Move the database to a second machine. The two no longer fight over memory, and you can now see which of them is short of what. The website needs processor time. The database mostly needs memory and a fast disk.",
        "Each question to the database now crosses a network, about half a millisecond there and back. That matters only if a page asks hundreds of small questions, so check that yours doesn’t.",
      ],
      changed: ["+ A second machine, for the database", "~ Busiest machine: 96% → 62%"],
      metrics: { rps: 120, busy: 62, p95: 210, cost: 140 },
      scene: split,
    },
    {
      title: "Buy a bigger one",
      short: "Scale up",
      kind: "build",
      body: [
        "Autumn comes, people bake, and traffic reaches 300 a second. The easiest answer is [[vertical scaling]], or scaling up: stop the website’s machine, choose a larger size, start it again.",
        "No code changes and nothing new to understand. For a small team **this is often the right move**, and it can be done in an evening. The site is off for the few minutes it takes.",
      ],
      changed: ["~ Website machine: 4 cores → 16 cores", "~ Cost per month: $140 → $640"],
      metrics: { rps: 300, busy: 60, p95: 180, cost: 640 },
      scene: bigger,
    },
    {
      title: "The ceiling",
      short: "The ceiling",
      kind: "problem",
      body: [
        "By December it’s 900 a second on a machine with 64 cores. Four times the cores brought only **twice the work**, because the threads spend their time waiting for each other’s locks.",
        "The next size up costs a lot more, and after that there isn’t one. Meanwhile everything rests on a single machine: each update means a few dead minutes, and a hardware fault means a dead site.",
      ],
      metrics: { rps: 900, busy: 92, p95: 820, cost: 2300 },
      scene: ceiling,
    },
    {
      title: "Several modest ones",
      short: "Scale out",
      kind: "build",
      body: [
        "Go back to the 16-core size and rent three, with a load balancer in front to hand out the requests. This is [[horizontal scaling]], or scaling out. Each server takes a third: 300 a second, the load we know it handles at 60%.",
        "It’s cheaper than the giant, and it changes what growth means. Need more? Add a fourth. One breaks? **Two are left**, at 90% and sweating, but the site is up.",
      ],
      changed: ["- The 64-core machine", "+ Three 16-core servers and a load balancer", "~ Cost per month: $2,300 → $1,800"],
      metrics: { rps: 900, busy: 68, p95: 170, cost: 1800 },
      scene: out,
    },
    {
      title: "The code thought it was alone",
      short: "What breaks",
      kind: "problem",
      body: [
        "Complaints arrive within the hour. Shopping lists come and go, because each list sits in the memory of whichever server the cook happened to reach. New photos show up on one page load in three. And everybody received the newsletter **three times**, once per server.",
        "None of this is a bug you’d have noticed before. The code assumed one memory, one disk and one clock, and until today it was right.",
      ],
      aside: { kind: "tip", text: "Run two copies on your own machine during development. Nearly everything that breaks with three servers already breaks with two." },
      metrics: { rps: 900, busy: 68, p95: 170, cost: 1800 },
      scene: breaks,
    },
    {
      title: "Keep the shared things in shared places",
      short: "Share it",
      kind: "build",
      body: [
        "Whatever must be the same for everyone moves out of the servers. Shopping lists go to a small shared store, photos to an object store, and the newsletter to a single timer outside the group.",
        "Now the three servers hold nothing of their own and **any of them can answer any request**. A server like that is called [[stateless]], and there’s a whole lesson on getting there.",
      ],
      changed: ["+ A shared store for shopping lists", "+ An object store for photos", "+ One timer, outside the servers"],
      metrics: { rps: 900, busy: 68, p95: 175, cost: 1850 },
      scene: shared,
    },
    {
      title: "The queue moves to the next counter",
      short: "Next limit",
      kind: "problem",
      body: [
        "Next year brings 2,000 requests a second. Doubling the servers should cover it, but the site gets slower. They all put their questions to **the same database**, and it has reached 96%.",
        "Widening one part of a system shows you the next narrow one, the [[bottleneck]]. Copies of the website are easy because they hold nothing. Copies of a database have to agree with each other, so the ways out here take more care.",
      ],
      metrics: { rps: 2000, busy: 96, p95: 1100, cost: 3400 },
      scene: nextWall,
    },
    {
      title: "When one machine is enough",
      short: "Up or out",
      kind: "tradeoff",
      body: [
        "Scaling out isn’t a reward for being serious. It brings a balancer, shared stores, more to watch and more ways to fail. One large server carries more traffic than most companies ever see, and it’s far easier to reason about.",
        "A sensible order: scale databases **up** for as long as you can, since they are hard to split. Scale app servers **out** early, even to just two, because then one can fail.",
      ],
      metrics: { rps: 900, busy: 68, p95: 175, cost: 1850 },
      scene: upOrOut,
    },
    {
      title: "Growing, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Separate the website from the database so you can see what each one needs. Make machines bigger while that is cheap and simple. When it stops being either, run several that hold nothing of their own.",
        "After every step, find what is full now. It will be a different part from last time, and more of the old part won’t help.",
      ],
      metrics: { rps: 900, busy: 68, p95: 175, cost: 1850 },
      scene: finished,
    },
  ],
};
