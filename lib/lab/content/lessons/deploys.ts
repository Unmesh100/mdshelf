import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const before = scene({
  nodes: {
    buyers: { kind: "users", at: [0, 0], count: 9, label: "Filmgoers" },
    lb: { kind: "balancer", at: [1, 0] },
    s1: { kind: "server", at: [2, -1], label: "Server 1", sub: "version 41" },
    s2: { kind: "server", at: [2, 0], label: "Server 2", sub: "version 41" },
    s3: { kind: "server", at: [2, 1], label: "Server 3", sub: "version 41" },
  },
  links: ["buyers <> lb", "lb > s1,s2,s3"],
  flows: ["req+res 1.6: buyers > lb", "req+res 2.4: lb > s1|s2|s3"],
});

const allAtOnce = vary(before, {
  nodes: {
    buyers: { tag: { text: "“Site can’t be reached”", tone: "bad" } },
    s1: { state: "down", sub: "installing 42" },
    s2: { state: "down", sub: "installing 42" },
    s3: { state: "down", sub: "installing 42" },
  },
  links: ["lb x> s1,s2,s3"],
  flows: ["bad 2.4: buyers > lb !"],
});

const rolling = vary(before, {
  nodes: {
    s1: { sub: "version 42", tone: "green" },
    s2: { state: "off", sub: "updating" },
  },
  links: ["lb .. s2"],
  flows: ["req+res 1.6: buyers > lb", "req+res 2.4: lb > s1|s3"],
  note: { title: "For each server", rows: ["1  send it nobody new", "2  let it finish", "3  install and start 42", "4  answers its health check?", "5  send people again"] },
});

const everywhere = vary(before, {
  nodes: {
    buyers: { tag: { text: "discount code: error", tone: "bad" } },
    s1: { sub: "42, “healthy”", tone: "green" },
    s2: { sub: "42, “healthy”", tone: "green" },
    s3: { sub: "42, “healthy”", tone: "green" },
  },
  flows: ["req+bad 0.5: buyers > lb", "req+res 1.4: buyers > lb", "req+res 2.4: lb > s1|s2|s3"],
  note: { title: "Purchases, last 5 minutes", rows: [{ label: "worked", value: 92, text: "184", tone: "good" }, { label: "failed", value: 8, text: "16", tone: "bad" }] },
});

const blueGreen = scene({
  nodes: {
    buyers: { kind: "users", at: [0, 0], count: 9, label: "Filmgoers" },
    lb: { kind: "balancer", at: [1, 0], sub: "one switch" },
    blueZone: { kind: "zone", at: [2, -1], size: [1.25, 1.25], tone: "blue", label: "blue" },
    greenZone: { kind: "zone", at: [2, 1], size: [1.25, 1.25], tone: "green", label: "green" },
    s1: { kind: "server", at: [2, -1], label: "3 servers", sub: "41, standing by" },
    s3: { kind: "server", at: [2, 1], label: "3 servers", sub: "42, live", tone: "green" },
  },
  links: ["buyers <> lb", "lb .. s1", "lb > s3"],
  flows: ["req+res 2: buyers > lb", "req+res 2: lb > s3"],
});

const canary = vary(before, {
  nodes: {
    s3: { label: "The canary", sub: "version 42", tone: "ochre" },
    s1: { sub: "version 41" },
    lb: { sub: "95 to 5" },
  },
  links: ["lb > s1", "lb > s2", "lb > s3"],
  flows: ["req+res 1.8: buyers > lb", "req+res 3: lb > s1|s2", "req+bad 0.25: lb > s3"],
  note: { title: "Failed purchases", rows: [{ label: "version 41", value: 5, text: "0.4%", tone: "good" }, { label: "version 42", value: 83, text: "8.3%", tone: "bad" }] },
});

const compare = scene({
  nodes: {
    s2: { kind: "server", at: [1, 0], label: "Servers 1 and 2", sub: "version 41" },
    s3: { kind: "server", at: [1, 1], label: "The canary", sub: "version 42", tone: "ochre" },
    monitor: { kind: "monitor", at: [2, 0], label: "Comparison", tag: { text: "42 is worse: stop", tone: "bad" } },
    lb: { kind: "balancer", at: [2, -1], sub: "everyone to 41" },
  },
  links: ["s2 ~> monitor", "s3 ~> monitor @z", "monitor > lb"],
  flows: ["ping 1.6: s2 > monitor", "ping 0.4: s3 > monitor", "event 0.4: monitor > lb"],
  note: { title: "Is 5% enough to tell?", rows: [["sales a minute", "40"], ["on the canary", "2"], ["in half an hour", "60"], ["failures, normally", "0 or 1"], ["failures, this bug", "5"]] },
});

const flags = scene({
  nodes: {
    buyers: { kind: "users", at: [0, 0], count: 9, label: "Filmgoers", tag: "see the old seat map" },
    staff: { kind: "users", at: [0, 1], count: 2, label: "Our own staff", tag: { text: "see the new one", tone: "good" } },
    s2: { kind: "server", at: [1, 0], label: "All servers", sub: "43: old and new inside" },
    flags: { kind: "service", at: [1, -1], label: "Feature flags", icon: "flag", tone: "violet" },
  },
  links: ["buyers <> s2", "staff <> s2 @z", "flags ~> s2"],
  flows: ["req+res 1.8: buyers > s2", "req+res 0.5: staff > s2", "ping 0.5: flags > s2"],
  note: { title: "new-seat-map", rows: [["staff", "on"], ["the Oslo cinema", "from Monday"], ["everybody else", "off"], ["the off switch", "2 seconds"]] },
});

const rename = scene({
  nodes: {
    lb: { kind: "balancer", at: [0, 0] },
    s1: { kind: "server", at: [1, -1], label: "Server 1", sub: "44 asks for seat_code", tone: "green" },
    s2: { kind: "server", at: [1, 0], label: "Server 2", sub: "43 asks for seat", state: "hot" },
    s3: { kind: "server", at: [1, 1], label: "Server 3", sub: "43 asks for seat", state: "hot" },
    db: { kind: "db", at: [2, 0], label: "Tickets", tag: { text: "column renamed", tone: "bad" } },
  },
  links: ["lb > s1,s2,s3", "s1 <> db @z", "s2 x> db", "s3 x> db @z"],
  flows: ["req 1: lb > s1", "req+bad 1.6: lb > s2|s3", "req+res 0.8: s1 > db"],
});

const expand = vary(rename, {
  nodes: {
    s1: { sub: "version 44" },
    s2: { sub: "version 43", state: undefined },
    s3: { sub: "version 43", state: undefined },
    db: { tag: undefined, sub: "seat and seat_code" },
  },
  links: ["s2 <> db", "s3 <> db @z"],
  flows: ["req+res 2.4: lb > s1|s2|s3", "write 1: s1 > db", "write 0.6: s2 > db", "write 0.6: s3 > db"],
  note: { title: "Five small releases", rows: ["1  add seat_code, empty", "2  write both", "3  copy the old rows over", "4  read seat_code", "5  weeks later: drop seat"] },
});

const back = vary(before, {
  nodes: {
    s1: { sub: "back on 43" },
    s2: { sub: "back on 43" },
    s3: { sub: "back on 43" },
    builds: { kind: "store", at: [1, 1], label: "Old builds", sub: "the last 20, ready" },
  },
  links: ["builds ~> s3"],
  flows: ["req+res 1.6: buyers > lb", "req+res 2.4: lb > s1|s2|s3", "write 0.4: builds > s3"],
  note: { title: "What goes back?", rows: [["the code", "yes, 40 s"], ["a flag", "yes, 2 s"], ["an added column", "leave it"], ["a dropped column", "no"], ["emails sent", "no"]] },
});

const pipeline = scene({
  nodes: {
    change: { kind: "client", at: [0, 0], label: "A small change", icon: "page" },
    tests: { kind: "worker", at: [1, 0], label: "Tests", sub: "8 minutes" },
    s3: { kind: "server", at: [1, -1], label: "The canary", sub: "5%, 30 minutes", tone: "ochre" },
    s2: { kind: "server", at: [2, -1], label: "All servers", sub: "one by one" },
    flags: { kind: "service", at: [3, -1], label: "Feature flags", sub: "staff, 10%, all", icon: "flag", tone: "violet" },
  },
  links: ["change > tests", "tests > s3", "s3 > s2", "s2 > flags"],
  flows: ["write 0.6: change > tests > s3 > s2 > flags"],
  note: { title: "What each one costs", rows: [["rolling", "little: the default"], ["blue-green", "twice the cost"], ["canary", "traffic, good graphs"], ["flags", "old branches to clear"]] },
});

const recap = scene({
  nodes: {
    buyers: { kind: "users", at: [0, 0], count: 9, label: "Filmgoers" },
    lb: { kind: "balancer", at: [1, 0] },
    s2: { kind: "server", at: [2, 0], label: "Most servers", sub: "today’s version" },
    s3: { kind: "server", at: [2, 1], label: "The canary", sub: "the next one", tone: "ochre" },
    flags: { kind: "service", at: [2, -1], label: "Feature flags", icon: "flag", tone: "violet" },
    monitor: { kind: "monitor", at: [1, 1], label: "Comparison" },
    db: { kind: "db", at: [3, 0], label: "Tickets", sub: "fits both versions" },
  },
  links: ["buyers <> lb", "lb > s2", "lb > s3", "flags ~> s2", "s3 ~> monitor", "monitor > lb", "s2 <> db", "s3 <> db @z"],
  flows: ["req+res 1.4: buyers > lb", "req+res 1.6: lb > s2", "req+res 0.2: lb > s3", "ping 0.4: s3 > monitor", "ping 0.3: flags > s2", "req+res 0.8: s2 > db"],
});

export const deploys: Lesson = {
  id: "deploys",
  title: "Shipping without fear",
  summary: "New versions on a Friday afternoon: a few people first, a comparison, and a quick way back.",
  minutes: 11,
  level: "beginner",
  metrics: [
    { key: "hit", label: "Buyers on the bug", unit: "%", warn: 10, bad: 50 },
    { key: "undo", label: "Time to undo", unit: "min", warn: 5, bad: 10 },
    { key: "servers", label: "Servers running" },
  ],
  goals: [
    { text: "Replace every server without closing the site", step: 2 },
    { text: "Try a version on a few people first", step: 5 },
    { text: "Separate installing code from switching it on", step: 7 },
    { text: "Change a database column with both versions running", step: 9 },
    { text: "Know what can’t be rolled back", step: 10 },
  ],
  reads: ["pocket-apps/08-shipping-without-regret"],
  steps: [
    {
      title: "Closed for installation",
      short: "All at once",
      kind: "problem",
      body: [
        "A cinema chain sells tickets online. On Friday at five a new version is ready, so somebody stops all three servers, installs version 42 and starts them again. For 90 seconds nobody can buy a ticket for the evening.",
        "If version 42 has a fault, everyone meets it at once, and going back means closing the site a second time. No wonder the team ships once a month and dreads it.",
      ],
      metrics: { hit: 100, undo: 15, servers: 0 },
      scene: allAtOnce,
    },
    {
      title: "One server at a time",
      short: "Rolling",
      kind: "build",
      body: [
        "Take one server out of the balancer’s list, let it finish the requests it has, install the new version, and wait until it answers its health check. Then the next. This is a [[rolling deployment]], and nobody notices it.",
        "For about ten minutes versions 41 and 42 run **side by side**, sharing one database. Remember that. It decides which changes are safe, and we’ll come back to it.",
      ],
      changed: ["~ All at once → one by one", "~ Downtime: 90 seconds → none"],
      metrics: { hit: 0, undo: 12, servers: 2 },
      scene: rolling,
    },
    {
      title: "Healthy, and wrong",
      short: "A bad version",
      kind: "problem",
      body: [
        "Version 42 starts, answers its health checks, and rolls out everywhere. It also fails whenever someone uses a discount code, which is one purchase in twelve.",
        "A health check asks “are you running?”, never “are you right?”. By the time the complaints arrive all three servers have the fault, and rolling back is another round of one at a time: **twelve minutes** on a Friday evening.",
      ],
      metrics: { hit: 100, undo: 12, servers: 3 },
      scene: everywhere,
    },
    {
      title: "Two sets and a switch",
      short: "Blue-green",
      kind: "build",
      body: [
        "Keep a second set of servers. Blue serves everyone while you install the new version on green and try it out in private. Then the balancer sends all traffic to green. If something is wrong, switch back. This is a [[blue-green deployment]].",
        "Undoing takes ten seconds, because blue is still running. You pay for twice the servers while both exist, and everybody still meets the new version in the same moment.",
      ],
      changed: ["+ A second, identical set of servers", "~ Time to undo: 12 minutes → 10 seconds"],
      metrics: { hit: 100, undo: 0.2, servers: 6 },
      scene: blueGreen,
    },
    {
      title: "Five people in a hundred go first",
      short: "Canary",
      kind: "build",
      body: [
        "Give version 42 to one server and send it 5% of the traffic. Watch it for a while. If it does as well as the old one, raise the share to 25, 50, 100. If it doesn’t, send its people back. That is a [[canary release]].",
        "The discount fault now reaches one buyer in twenty, for half an hour. The graph shows 8.3% failed purchases beside the usual 0.4%, and nobody had to phone in.",
      ],
      changed: ["~ Everyone → 5% first, then in stages", "~ Buyers who meet a bug: 100% → 5%"],
      metrics: { hit: 5, undo: 0.5, servers: 3 },
      scene: canary,
    },
    {
      title: "Give it long enough to fail",
      short: "Comparing",
      kind: "detail",
      body: [
        "The cinema sells forty tickets a minute, so the canary sees two. After five minutes that is ten sales, and a fault that hits one in twelve may not have shown up at all. After half an hour there are about five failures where you’d expect none.",
        "Decide beforehand what to compare, against the old version **at the same hour**: errors, response times, completed sales. Then let a program watch and pull the canary by itself.",
      ],
      aside: { kind: "tip", text: "Keep each buyer on one version for the whole visit. Someone bounced between two layouts will see faults that belong to neither." },
      metrics: { hit: 5, undo: 0.5, servers: 3 },
      scene: compare,
    },
    {
      title: "Installed, but switched off",
      short: "Feature flags",
      kind: "build",
      body: [
        "The new seat map goes out in version 43 behind a [[feature flag]]: a setting the code reads to choose between the old map and the new. First only staff see it, then one cinema, then everybody.",
        "Installing code and releasing a feature are now two separate events, and the second can be undone in seconds without touching a server. The price is clutter. Each flag is two versions of the truth in one codebase, so delete it once the decision is made.",
      ],
      changed: ["+ A flag around the new seat map", "~ Time to undo a feature: 2 seconds"],
      metrics: { hit: 0, undo: 0.1, servers: 3 },
      scene: flags,
    },
    {
      title: "The database has only one version",
      short: "Renamed column",
      kind: "problem",
      body: [
        "Version 44 needs the column `seat` to be called `seat_code`. The rename runs, server 1 gets the new code, and servers 2 and 3 fall over at once. They still ask for `seat`.",
        "You can have two sets of servers. You have one database, and during every gradual release **both versions use it**. Rolling back doesn’t help either: the old code can’t find its column any more.",
      ],
      metrics: { hit: 67, undo: 30, servers: 3 },
      scene: rename,
    },
    {
      title: "Widen, move over, then narrow",
      short: "Expand, contract",
      kind: "build",
      body: [
        "Do it in steps, each safe with the version before and after it. Add the new column. Write to both. Copy the old rows. Read from the new one. Weeks later, when nothing uses the old column, drop it. This is [[expand and contract]], also called parallel change.",
        "It takes five small releases instead of one, and at every point you can stop or go back a step. The same recipe works for APIs and message formats.",
      ],
      changed: ["~ One rename → five compatible steps"],
      aside: { kind: "careful", text: "On a big table, copy in batches and check how your database locks. Adding a column is usually instant; rewriting every row in one go can block sales for an hour." },
      metrics: { hit: 0, undo: 0.5, servers: 3 },
      scene: expand,
    },
    {
      title: "Go back first, ask why later",
      short: "Rollback",
      kind: "detail",
      body: [
        "When a release misbehaves, return to the last good version and look for the cause in peace. Keep old builds ready to start, make the [[rollback]] one command, and practise it on a quiet day.",
        "Some things don’t go back: a dropped column, 3,000 emails, rows the new version wrote in a shape the old one can’t read. Find these before you ship and give them their own small release.",
      ],
      metrics: { hit: 0, undo: 0.7, servers: 3 },
      scene: back,
    },
    {
      title: "How much of this do you need?",
      short: "Choosing",
      kind: "tradeoff",
      body: [
        "Rolling updates with a health check cost almost nothing and suit most teams. Add flags when features take weeks, and a canary when there is enough traffic to learn from. With a hundred visitors a day a canary tells you nothing.",
        "The size of a release matters more than any of it. When one change goes out and something breaks, you know the culprit. When sixty go out together, you have an evening of detective work.",
      ],
      metrics: { hit: 5, undo: 0.5, servers: 3 },
      scene: pipeline,
    },
    {
      title: "Deploys, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Replace servers gradually, show new versions to a few people first, and compare them with the old one before going on. Put features behind flags, and take the flags out again.",
        "Keep the database usable for both versions, and keep the way back short. Then ship small and often, on any day you like.",
      ],
      aside: { kind: "key", text: "You can’t test your way to never being wrong. You can arrange to be wrong for few people and for a short time." },
      metrics: { hit: 5, undo: 0.5, servers: 3 },
      scene: recap,
    },
  ],
};
