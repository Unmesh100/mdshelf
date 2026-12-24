import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const crowded = scene({
  nodes: {
    fans: { kind: "users", at: [0, 0], count: 12, label: "Fans", sub: "tickets go on sale" },
    dns: { kind: "dns", at: [0, -1.5], label: "DNS", tag: { text: "tickets → server A", tone: "bad" } },
    a: { kind: "server", at: [2.4, -1.5], label: "Server A", load: 100, state: "hot" },
    b: { kind: "server", at: [2.4, 0], label: "Server B", load: 1, state: "off", tag: "waiting for something to do" },
    c: { kind: "server", at: [2.4, 1.5], label: "Server C", load: 1, state: "off" },
  },
  links: ["fans <> dns", "fans > a"],
  flows: ["req+res 0.6: fans > dns", "slow 3: fans > a", "bad 0.6: fans > a !"],
});

const turns = scene({
  nodes: {
    fans: { kind: "users", at: [0, 0], count: 12, label: "Fans", sub: "one address for all" },
    lb: { kind: "balancer", at: [1.3, 0], tag: "A, B, C, A, B, C…" },
    a: { kind: "server", at: [2.8, -1.5], label: "Server A", load: 48 },
    b: { kind: "server", at: [2.8, 0], label: "Server B", load: 48 },
    c: { kind: "server", at: [2.8, 1.5], label: "Server C", load: 48 },
  },
  links: ["fans <> lb", "lb <> a,b,c"],
  flows: ["req+res 3: fans > lb > a|b|c"],
});

const deadOne = vary(turns, {
  nodes: {
    fans: { sub: undefined, tag: { text: "one in three gets an error", tone: "bad" } },
    b: { state: "down", load: undefined },
  },
  links: ["lb x> b"],
  flows: ["req+res 2: fans > lb > a|c", "bad 1: fans > lb > b !"],
});

const checks = vary(turns, {
  nodes: {
    fans: { sub: undefined },
    lb: { tag: "A, C, A, C…" },
    a: { load: 72, tag: { text: "200 OK", tone: "good" } },
    b: { state: "down", load: undefined, tag: { text: "3 misses, out", tone: "bad" } },
    c: { load: 72, tag: { text: "200 OK", tone: "good" } },
  },
  links: ["lb .. b"],
  flows: ["req+res 2.4: fans > lb > a|c", "ping+ping 0.6: lb > a|c", "ping 0.3: lb > b !"],
  note: { title: "Every 5 seconds", rows: ["GET /health", ["3 misses", "take it out"], ["2 passes", "put it back"]] },
});

const unfair = scene({
  nodes: {
    lb: { kind: "balancer", at: [0, 0], tag: "one each, in order" },
    openA: { kind: "queue", at: [1.6, -1.4], label: "Open at A", fill: [8, 8] },
    openB: { kind: "queue", at: [1.6, 0], label: "Open at B", fill: [2, 8] },
    openC: { kind: "queue", at: [1.6, 1.4], label: "Open at C", fill: [1, 8] },
    a: { kind: "server", at: [3, -1.4], label: "Server A", load: 94, state: "hot", tag: { text: "every seat map", tone: "bad" } },
    b: { kind: "server", at: [3, 0], label: "Server B", load: 28, tag: "every page" },
    c: { kind: "server", at: [3, 1.4], label: "Server C", load: 22, tag: "every price list" },
  },
  links: ["lb > openA,openB,openC", "openA > a", "openB > b", "openC > c"],
  flows: ["slow 0.9: lb > openA > a", "req 0.9: lb > openB > b", "req 0.9: lb > openC > c"],
  note: { title: "Same count, unequal work", rows: [["page", "90 ms"], ["price list", "70 ms"], ["seat map", "300 ms"]] },
});

const least = vary(unfair, {
  nodes: {
    lb: { tag: { text: "next: C, the fewest", tone: "good" } },
    openA: { fill: [4, 8] },
    openB: { fill: [4, 8] },
    openC: { fill: [3, 8] },
    a: { load: 49, state: undefined, tag: undefined },
    b: { load: 49, tag: undefined },
    c: { load: 46, tag: undefined },
  },
  flows: ["req 0.7: lb > openA > a", "req 0.7: lb > openB > b", "req 1.4: lb > openC > c"],
});

const layers = scene({
  nodes: {
    fans: { kind: "users", at: [0, 0], count: 9, label: "Fans" },
    lb: { kind: "balancer", at: [1.3, 0], label: "Layer 7 balancer", sub: "opens the envelope" },
    browse: { kind: "zone", at: [3.55, -0.85], size: [2.6, 1.3], label: "Looking" },
    a: { kind: "server", at: [2.9, -0.9], label: "Server A", load: 50 },
    b: { kind: "server", at: [4.2, -0.9], label: "Server B", load: 50 },
    buying: { kind: "zone", at: [3.55, 0.95], size: [2.6, 1.3], label: "Buying" },
    c: { kind: "server", at: [2.9, 0.9], label: "Server C", load: 30 },
    d: { kind: "server", at: [4.2, 0.9], label: "Server D", load: 30 },
  },
  links: ["fans <> lb", "lb > a | /seats", "a -- b", "lb > c | /checkout", "c -- d"],
  flows: ["req 1: fans > lb > a", "req 1: fans > lb > a > b", "write 0.4: fans > lb > c", "write 0.4: fans > lb > c > d"],
});

const sticky = scene({
  nodes: {
    ana: { kind: "client", at: [0, -0.8], label: "Ana", sub: "cookie: server A" },
    raj: { kind: "client", at: [0, 0.8], label: "Raj", sub: "cookie: server C" },
    lb: { kind: "balancer", at: [1.4, 0], sub: "does as the cookie says" },
    a: { kind: "server", at: [2.9, -1.5], label: "Server A", load: 81, tag: { text: "412 baskets in memory", tone: "warn" } },
    b: { kind: "server", at: [2.9, 0], label: "Server B", load: 34, tag: "96 baskets" },
    c: { kind: "server", at: [2.9, 1.5], label: "Server C", load: 29, tag: "80 baskets" },
  },
  links: ["ana <> lb", "raj <> lb", "lb <> a,b,c"],
  flows: ["req+res 1.2: ana > lb > a", "write+res 0.8: raj > lb > c"],
});

const draining = vary(turns, {
  nodes: {
    fans: { sub: undefined },
    lb: { tag: "nothing new for B" },
    a: { load: 72 },
    b: { load: 9, tag: { text: "finishing 12 requests", tone: "warn" } },
    c: { load: 72 },
  },
  links: ["lb <~> b"],
  flows: ["req+res 2.6: fans > lb > a|c", "res 0.6: b > lb > fans"],
  note: { title: "Update B, nobody notices", rows: ["1  send it nothing new", "2  wait, up to 30 s", "3  install the new version", "4  pass the health check", "5  on to the next one"] },
});

const doors = scene({
  nodes: {
    fans: { kind: "users", at: [0, 0], count: 12, label: "Fans", tag: "still one address" },
    lb: { kind: "balancer", at: [1.5, -0.8], label: "Balancer 1", state: "down", tag: { text: "power cut", tone: "bad" } },
    lb2: { kind: "balancer", at: [1.5, 0.8], label: "Balancer 2", tag: { text: "has the address now", tone: "good" } },
    a: { kind: "server", at: [3.1, -1.5], label: "Server A", load: 48 },
    b: { kind: "server", at: [3.1, 0], label: "Server B", load: 48 },
    c: { kind: "server", at: [3.1, 1.5], label: "Server C", load: 48 },
  },
  links: ["fans .. lb", "fans <> lb2", "lb2 <> a,b,c"],
  flows: ["req+res 3: fans > lb2 > a|b|c"],
});

const finished = vary(doors, {
  nodes: {
    lb: { state: undefined, tag: undefined, sub: "working" },
    lb2: { state: "off", tag: undefined, sub: "ready to take over" },
    fans: { tag: undefined },
  },
  links: ["fans <> lb", "fans .. lb2", "lb <> a,b,c", "lb2 <~> lb"],
  unlink: ["lb2 > a", "lb2 > b", "lb2 > c"],
  flows: ["req+res 3: fans > lb > a|b|c", "ping 0.5: lb2 > lb"],
});

export const loadBalancing: Lesson = {
  id: "load-balancing",
  title: "Load balancing",
  summary: "A single address in front of many servers: who gets the next request, and what to do when one goes quiet.",
  minutes: 9,
  level: "beginner",
  metrics: [
    { key: "top", label: "Busiest server", unit: "%", warn: 75, bad: 90 },
    { key: "p95", label: "p95 latency", unit: "ms", warn: 400, bad: 1000 },
    { key: "err", label: "Failed requests", unit: "%", warn: 0.5, bad: 2 },
  ],
  goals: [
    { text: "Put several servers behind one address", step: 2 },
    { text: "Notice a dead server before customers do", step: 4 },
    { text: "Pick a way of choosing the next server", step: 6 },
    { text: "Tell layer 4 from layer 7", step: 7 },
    { text: "Update servers without dropping anybody", step: 9 },
  ],
  steps: [
    {
      title: "Three servers, one of them working",
      short: "Only one works",
      kind: "problem",
      body: [
        "A ticket shop expects a rush when a stadium tour goes on sale, so it rents two extra servers. At ten o’clock the first one is buried and **the other two are idle**.",
        "Nobody told the fans. The shop’s name points at the address of server A, and that is where every browser goes. You could list all three addresses, but browsers hold on to the one they were given, even after that server has died.",
      ],
      metrics: { top: 100, p95: 3800, err: 12 },
      scene: crowded,
    },
    {
      title: "One entrance, three counters",
      short: "One entrance",
      kind: "build",
      body: [
        "Put a [[load balancer]] at the shop’s address. It accepts every request and passes it to one of the servers, and the fans never learn how many there are.",
        "The simplest way to choose is by turns: A, B, C, and round again. This is [[round robin]]. Each server gets a third, and adding a fourth is a change in one list instead of in everyone’s browser.",
      ],
      changed: ["+ A load balancer at the public address", "~ Busiest server: 100% → 48%", "~ p95 latency: 3,800 ms → 330 ms"],
      metrics: { top: 48, p95: 330, err: 0 },
      scene: turns,
    },
    {
      title: "It keeps sending people to a dead server",
      short: "A dead server",
      kind: "problem",
      body: [
        "Server B runs out of memory and stops answering. The balancer doesn’t know, and keeps giving it every third request. **One fan in three** sees an error page.",
        "Reloading helps, since the next turn goes to somebody else, and that makes it harder to pin down. The complaints say the site is broken, and to whoever tests it, it looks fine.",
      ],
      metrics: { top: 48, p95: 330, err: 33 },
      scene: deadOne,
    },
    {
      title: "Ask each server how it is",
      short: "Health checks",
      kind: "build",
      body: [
        "Every five seconds the balancer requests a small page from each server. This is a [[health check]]. Three failures in a row and the server is taken out; two good answers and it’s back in.",
        "So a crash hurts for about fifteen seconds instead of all morning. The other two now carry **72% each**, which is why you leave some room to begin with.",
      ],
      changed: ["+ A health check every 5 seconds", "~ Failed requests: 33% → 0"],
      aside: { kind: "careful", text: "Don’t let the check fail because a shared database is slow. Every server would fail it at the same moment, and the balancer would have nobody left." },
      metrics: { top: 72, p95: 390, err: 0 },
      scene: checks,
    },
    {
      title: "Equal turns, unequal work",
      short: "Unfair turns",
      kind: "problem",
      body: [
        "B is repaired, all three are healthy, and A is at 94%. Each fan’s visit loads three things in the same order: the page, the prices, and the seat map. With three servers taking turns, **A happens to get every seat map**.",
        "Drawing a stadium takes three or four times as long as the other two. Round robin counts requests. It has no idea how heavy they are.",
      ],
      metrics: { top: 94, p95: 1900, err: 0 },
      scene: unfair,
    },
    {
      title: "Give it to whoever has the least",
      short: "Least busy",
      kind: "build",
      body: [
        "Count what each server is still working on, and send the next request to the one with the fewest. This is [[least connections]]. A server stuck with slow seat maps has more open, so it’s passed over until it catches up.",
        "Round robin is fine when requests are alike. If some are much heavier than others, **count open work instead of turns**.",
      ],
      changed: ["~ Next server: by turns → by open requests", "~ Busiest server: 94% → 49%"],
      aside: { kind: "careful", text: "A server that has just joined has nothing open, so it gets everything at once. Let its share grow over the first half minute, a setting usually called slow start." },
      metrics: { top: 49, p95: 350, err: 0 },
      scene: least,
    },
    {
      title: "Reading the envelope, or the letter",
      short: "Layer 4 or 7",
      kind: "idea",
      body: [
        "A [[layer 4]] balancer sees addresses and ports. It passes a connection on without looking inside, which is quick and works for any protocol. A [[layer 7]] balancer reads the request itself, so it can decide by path, header or cookie.",
        "Ours is layer 7, so it could give `/checkout` a pair of servers of its own, and people browsing seat maps **couldn’t slow down people who are paying**. The price is work: to read requests, it has to decrypt them.",
      ],
      metrics: { top: 50, p95: 350, err: 0 },
      scene: layers,
    },
    {
      title: "Should a fan stay with one server?",
      short: "Sticky sessions",
      kind: "tradeoff",
      body: [
        "Suppose the basket lives in a server’s memory. Then a fan has to return to the same server, and the balancer can arrange that with a cookie. These are [[sticky sessions]], and they take five minutes to switch on.",
        "You pay later. Heavy visitors pile up on one server and can’t be moved, and when it restarts, **412 baskets are gone**. Use it to buy time. Keeping baskets where every server can reach them is the real repair.",
      ],
      metrics: { top: 81, p95: 520, err: 0 },
      scene: sticky,
    },
    {
      title: "Let them finish first",
      short: "Draining",
      kind: "detail",
      body: [
        "With baskets in a shared store, any server can leave. But switching one off mid-request still cuts off whoever it’s serving, perhaps in the middle of paying.",
        "So the balancer stops sending it new work and waits for the current requests to end, for up to thirty seconds. This is [[connection draining]]. Then update, check its health, and move on. **The whole shop gets a new version during opening hours.**",
      ],
      metrics: { top: 72, p95: 390, err: 0 },
      scene: draining,
    },
    {
      title: "Who balances the balancer?",
      short: "A second one",
      kind: "build",
      body: [
        "Everything now depends on one machine at the door. Give it a twin that watches it. When the first goes silent, the second takes over the shop’s address within a few seconds, and fans carry on without changing anything.",
        "Connections that were open at that moment are lost, and browsers mostly retry them. If you rent a balancer from a cloud provider, **this pairing is already part of it**. Still, ask how it’s done.",
      ],
      changed: ["+ A second balancer, ready to take the address"],
      metrics: { top: 48, p95: 350, err: 0 },
      scene: doors,
    },
    {
      title: "Load balancing, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "One address, many servers. Take turns if the work is even, count open requests if it isn’t. Check every server’s health, and let it finish before you take it away.",
        "Avoid tying people to a server, because that gives back most of what you gained. And don’t forget the balancer when you go looking for parts that exist only once.",
      ],
      metrics: { top: 48, p95: 350, err: 0 },
      scene: finished,
    },
  ],
};
