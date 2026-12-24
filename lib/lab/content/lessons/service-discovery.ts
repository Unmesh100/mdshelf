import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const written = scene({
  nodes: {
    riders: { kind: "phone", at: [0, 0], label: "Rider’s app" },
    rides: { kind: "service", at: [1, 0], label: "Rides", tag: { text: "calls 10.0.4.17", tone: "warn" } },
    p1: { kind: "service", at: [2.2, -0.6], label: "Pricing", sub: "10.0.4.17", tone: "green", state: "down" },
    p2: { kind: "service", at: [2.2, 0.6], label: "Pricing", sub: "10.0.4.52", tone: "green", tag: { text: "new, and nobody knows", tone: "warn" } },
  },
  links: ["riders <> rides", "rides x> p1"],
  flows: ["req+bad 1.2: riders > rides", "bad 1.2: rides > p1 !"],
});

const registry = scene({
  nodes: {
    riders: { kind: "phone", at: [0, 0], label: "Rider’s app" },
    rides: { kind: "service", at: [1, 0], label: "Rides" },
    registry: { kind: "auth", at: [1.4, -1.3], label: "Registry", icon: "sign", tone: "ochre", tag: { text: "pricing → 10.0.4.52", tone: "good" } },
    p2: { kind: "service", at: [2.4, 0], label: "Pricing", sub: "10.0.4.52", tone: "green" },
  },
  links: ["riders <> rides", "rides <> registry | where?", "p2 ~> registry | I’m here @y", "rides <> p2"],
  flows: ["req+res 1.4: riders > rides", "req+res 1.4: rides > p2", "req+res 0.4: rides > registry", "ping 0.3: p2 > registry"],
});

const beats = vary(registry, {
  nodes: {
    registry: { tag: { text: "10.0.4.53 silent for 15 s", tone: "bad" } },
    p2: { at: [2.4, -0.4] },
    p3: { kind: "service", at: [2.4, 0.8], label: "Pricing", sub: "10.0.4.53", tone: "green", state: "down" },
  },
  links: ["p2 ~> registry @y", "rides .. p3", "rides <> registry"],
  flows: ["req+res 1.2: riders > rides", "req+res 1.2: rides > p2", "ping 1: p2 > registry"],
  note: { title: "pricing", rows: [["10.0.4.52", "2 s ago"], ["10.0.4.53", "removed"]] },
});

const clientSide = scene({
  nodes: {
    riders: { kind: "phone", at: [0, 0], label: "Rider’s app" },
    rides: { kind: "service", at: [1, 0], label: "Rides", tag: { text: "knows all three", tone: "good" } },
    registry: { kind: "auth", at: [1, -1.6], label: "Registry", icon: "sign", tone: "ochre" },
    p2: { kind: "service", at: [2.3, -1.1], label: "Pricing", sub: "10.0.4.52", tone: "green", load: 41 },
    p3: { kind: "service", at: [2.3, 0], label: "Pricing", sub: "10.0.4.60", tone: "green", load: 39 },
    p4: { kind: "service", at: [2.3, 1.1], label: "Pricing", sub: "10.0.4.71", tone: "green", load: 40 },
  },
  links: ["riders <> rides", "rides <~> registry | list", "rides <> p2", "rides <> p3", "rides <> p4"],
  flows: ["req+res 1.5: riders > rides", "req+res 1.8: rides > p2|p3|p4", "ping 0.2: rides > registry"],
});

const serverSide = vary(clientSide, {
  nodes: {
    rides: { tag: { text: "calls “pricing”", tone: "good" } },
    lb: { kind: "balancer", at: [2, 0], label: "Internal balancer", sub: "pricing" },
    registry: { at: [2, -1.6] },
    p2: { at: [3.2, -1.1] },
    p3: { at: [3.2, 0] },
    p4: { at: [3.2, 1.1] },
  },
  unlink: ["rides > registry", "rides > p2", "rides > p3", "rides > p4"],
  links: ["rides <> lb", "lb <~> registry | list", "lb <> p2", "lb <> p3", "lb <> p4"],
  flows: ["req+res 1.5: riders > rides", "req+res 1.8: rides > lb > p2|p3|p4", "ping 0.2: lb > registry"],
});

const staleEntry = vary(serverSide, {
  nodes: {
    rides: { tag: undefined },
    p3: { state: "down", load: undefined, tag: { text: "died 4 s ago", tone: "bad" } },
    lb: { tag: { text: "still on the list", tone: "warn" } },
    p2: { load: 58 },
    p4: { load: 60 },
  },
  links: ["lb x> p3"],
  flows: ["req+res 1.5: riders > rides", "req+res 1.4: rides > lb > p2|p4", "bad 0.6: lb > p3 !"],
  note: { title: "One lost call", rows: ["1  try 10.0.4.60", "2  no answer in 200 ms", "3  try 10.0.4.71", "4  answer"] },
});

const manyDoors = scene({
  nodes: {
    riders: { kind: "phone", at: [0, 0], label: "Rider’s app", tag: { text: "4 calls for one screen", tone: "bad" } },
    rides: { kind: "service", at: [2, -1.5], label: "Rides", tag: { text: "checks the login", tone: "warn" } },
    pricing: { kind: "service", at: [2, -0.5], label: "Pricing", tone: "green", tag: { text: "checks the login", tone: "warn" } },
    bikes: { kind: "service", at: [2, 0.5], label: "Bikes", tone: "ochre", tag: { text: "checks it wrongly", tone: "bad" } },
    account: { kind: "service", at: [2, 1.5], label: "Account", tone: "violet", tag: { text: "checks the login", tone: "warn" } },
  },
  links: ["riders <> rides", "riders <> pricing", "riders <> bikes", "riders <> account"],
  flows: ["slow+res 2: riders > rides|pricing|bikes|account"],
});

const gateway = vary(manyDoors, {
  nodes: {
    riders: { tag: undefined },
    gw: { kind: "gateway", at: [1, 0], label: "API gateway", sub: "api.velo.example" },
    rides: { at: [2.3, -1.5], tag: undefined },
    pricing: { at: [2.3, -0.5], tag: undefined },
    bikes: { at: [2.3, 0.5], tag: undefined },
    account: { at: [2.3, 1.5], tag: undefined },
  },
  unlink: ["riders > rides", "riders > pricing", "riders > bikes", "riders > account"],
  links: ["riders <> gw", "gw <> rides", "gw <> pricing", "gw <> bikes", "gw <> account"],
  flows: ["req+res 1.2: riders > gw", "req+res 2: gw > rides|pricing|bikes|account"],
  note: { title: "At the gateway", rows: ["1  end TLS", "2  check the login", "3  check the rate limit", "4  /rides/* → Rides"] },
});

const thin = vary(gateway, {
  nodes: {
    front: { kind: "balancer", at: [1, 0], label: "Load balancer" },
    gw: { at: [2, -0.6], label: "Gateway 1", sub: "routes and checks", tag: { text: "no business rules", tone: "good" } },
    gw2: { kind: "gateway", at: [2, 0.6], label: "Gateway 2", sub: "routes and checks" },
    rides: { at: [3.3, -1.5] },
    pricing: { at: [3.3, -0.5], sub: "price rules" },
    bikes: { at: [3.3, 0.5] },
    account: { at: [3.3, 1.5] },
  },
  unlink: ["riders > gw", "gw > bikes", "gw > account", "gw > rides", "gw > pricing"],
  links: ["riders <> front", "front <> gw", "front <> gw2", "gw <> rides", "gw <> pricing", "gw2 <> bikes", "gw2 <> account"],
  flows: ["req+res 1.4: riders > front", "req+res 1: front > gw > rides|pricing", "req+res 1: front > gw2 > bikes|account"],
});

const inside = scene({
  nodes: {
    zone: { kind: "zone", at: [2.75, 0.1], size: [2.4, 3.5], label: "Private network", tone: "blue" },
    riders: { kind: "phone", at: [-0.1, 0], label: "Rider’s app" },
    gw: { kind: "gateway", at: [1, 0], label: "API gateway", sub: "the only way in" },
    rides: { kind: "service", at: [2.2, 0], label: "Rides" },
    pricing: { kind: "service", at: [3.4, 0.9], label: "Pricing", tone: "green" },
    bikes: { kind: "service", at: [2.2, 1], label: "Bikes", tone: "ochre" },
    registry: { kind: "auth", at: [3.4, -0.9], label: "Registry", icon: "sign", tone: "ochre", tag: { text: "down: old list still used", tone: "warn" }, state: "down" },
  },
  links: ["riders <> gw", "gw <> rides", "gw <> bikes", "rides <> pricing | mutual TLS", "rides x> registry"],
  flows: ["req+res 1.4: riders > gw > rides|bikes", "req+res 1.4: rides > pricing"],
});

const finished = vary(inside, {
  nodes: {
    registry: { state: undefined, tag: { text: "heartbeat every 5 s", tone: "good" } },
  },
  links: ["rides <~> registry | list", "rides <> pricing"],
  flows: ["req+res 1.4: riders > gw > rides|bikes", "req+res 1.4: rides > pricing", "ping 0.4: rides > registry"],
});

export const serviceDiscovery: Lesson = {
  id: "service-discovery",
  title: "Gateways and discovery",
  summary: "How services find each other when addresses keep changing, and how the outside world finds one door.",
  minutes: 10,
  level: "intermediate",
  metrics: [
    { key: "failed", label: "Calls failing", unit: "%", warn: 1, bad: 5 },
    { key: "notice", label: "Finds a change in", unit: "s", warn: 60, bad: 600 },
    { key: "doors", label: "Public addresses", warn: 2, bad: 4 },
  ],
  goals: [
    { text: "Let services find each other without fixed addresses", step: 2 },
    { text: "Choose between client-side and server-side discovery", step: 5 },
    { text: "Live with a list that is a few seconds out of date", step: 6 },
    { text: "Know what belongs in a gateway, and what doesn’t", step: 9 },
  ],
  steps: [
    {
      title: "The address was written down",
      short: "Fixed address",
      kind: "problem",
      body: [
        "A bike-hire company runs a dozen services. When a ride ends, Rides asks Pricing what it costs, at `10.0.4.17`, an address someone typed into a config file last year.",
        "At three in the morning that machine is replaced. Pricing is healthy again within a minute, at `10.0.4.52`. **Nobody told Rides.** Riders can’t end a trip until an engineer wakes up, edits the file and deploys: forty minutes.",
      ],
      aside: { kind: "key", text: "With autoscaling and containers, addresses change many times a day. Names are what stay the same." },
      metrics: { failed: 100, notice: 2400, doors: 4 },
      scene: written,
    },
    {
      title: "Keep a phone book",
      short: "Registry",
      kind: "build",
      body: [
        "Add a [[service registry]]: a small store that maps the name `pricing` to the addresses where it runs right now. Each copy of Pricing writes itself in when it starts. Rides asks for the name instead of remembering a number.",
        "This is [[service discovery]]. Replacing a machine is no longer anybody’s business but the machine’s.",
      ],
      changed: ["+ A registry of names and current addresses", "- The address in the config file"],
      metrics: { failed: 0.1, notice: 5, doors: 4 },
      scene: registry,
    },
    {
      title: "Still there?",
      short: "Heartbeats",
      kind: "detail",
      body: [
        "A machine that is shut down politely can remove its own entry. One that loses power can’t. So each copy sends a [[heartbeat]] every 5 seconds, and an entry that has been silent for 15 is taken out.",
        "Those numbers are a choice. Shorter, and one slow network moment throws out healthy machines. Longer, and callers keep being sent to a dead one.",
      ],
      aside: { kind: "tip", text: "Have the heartbeat say “I can do my job”, not only “I am running”. A copy that lost its database should drop off the list." },
      metrics: { failed: 0.4, notice: 15, doors: 4 },
      scene: beats,
    },
    {
      title: "Let the caller choose",
      short: "Client-side",
      kind: "idea",
      body: [
        "In [[client-side discovery]], Rides fetches the list, keeps a copy in memory, and picks an address itself for every call. There is nothing extra on the path, so it is as fast as it can be.",
        "The cost is that every caller now contains a small load balancer. If you write services in four languages, that is four libraries to build, and to keep behaving the same.",
      ],
      metrics: { failed: 0.4, notice: 15, doors: 4 },
      scene: clientSide,
    },
    {
      title: "Or let something in the middle choose",
      short: "Server-side",
      kind: "idea",
      body: [
        "In [[server-side discovery]], Rides calls one steady name, and an internal balancer that watches the registry passes the call on. The callers stay ignorant, in any language. You pay one more hop, usually under a millisecond, and one more thing that must stay up.",
        "Kubernetes gives you a version of this out of the box. A [[service mesh]] sits in between: a small proxy beside each service does the choosing.",
      ],
      aside: { kind: "tip", text: "Unless you have a reason, take what your platform already offers. Running your own registry well is a job." },
      metrics: { failed: 0.4, notice: 15, doors: 4 },
      scene: serverSide,
    },
    {
      title: "The list is always a little out of date",
      short: "Stale entries",
      kind: "detail",
      body: [
        "Between a crash and the third missed heartbeat, the list contains a machine that isn’t there. No registry closes that gap, so whoever picked the address has to cope: a short connection timeout, then **one retry on a different address**.",
        "Planned shutdowns can close it. The machine takes itself off the list first, waits until callers have noticed, finishes the work it has, and only then stops.",
      ],
      changed: ["+ One retry, always on another address", "+ Leave the list before stopping"],
      aside: { kind: "careful", text: "If the connection was never made, trying again is safe. If only the answer went missing, the work may already be done, and repeating it needs more care." },
      metrics: { failed: 0.05, notice: 15, doors: 4 },
      scene: staleEntry,
    },
    {
      title: "Four doors onto the street",
      short: "Many doors",
      kind: "problem",
      body: [
        "Inside is tidy now. Outside, the phone app calls each service directly. One screen takes four round trips over a mobile network, and each service checks logins with its own code. The one in Bikes has a mistake in it.",
        "It is hard to change, too. Splitting Rides in two would break every phone that hasn’t updated the app, and some never will.",
      ],
      metrics: { failed: 0.05, notice: 15, doors: 4 },
      scene: manyDoors,
    },
    {
      title: "One front door",
      short: "API gateway",
      kind: "build",
      body: [
        "An [[API gateway]] is the single public address. It does what every service was doing for itself: ends the encryption, checks the login, applies rate limits, then sends `/rides/*` to Rides, found through the same discovery as everybody else.",
        "Now you can move, split or rename services behind it and phones never notice. It can also gather four answers into one, so the screen needs one trip.",
      ],
      changed: ["+ A gateway on one public address", "- Login checks written four times", "~ Public addresses: 4 → 1"],
      metrics: { failed: 0.05, notice: 15, doors: 1 },
      scene: gateway,
    },
    {
      title: "Keep the door thin",
      short: "A thin door",
      kind: "tradeoff",
      body: [
        "Everything passes through the gateway, so it is tempting to put things there: a discount rule, a fix for one old phone. After a year it is a second monolith that every team waits for.",
        "Leave it routing and checking, and keep business rules in the services. Run at least two behind a balancer, since when the door is stuck the whole building is closed. It adds a few milliseconds to each request.",
      ],
      aside: { kind: "tip", text: "If phones and the web need very different answers, give each its own small gateway. That is called a backend for frontend." },
      metrics: { failed: 0.05, notice: 15, doors: 1 },
      scene: thin,
    },
    {
      title: "Inside traffic stays inside",
      short: "Inside",
      kind: "detail",
      body: [
        "Rides calls Pricing directly. Sending it out through the gateway and back would be slower, and would load the front door with calls that never left the house. Services still have to prove who they are to each other, often with [[mutual TLS]].",
        "What if the registry itself goes down? Run it as a small cluster, and have callers **keep the last list they saw**. An old list is mostly right. An empty one is no use at all.",
      ],
      metrics: { failed: 0.3, notice: "–", doors: 1 },
      scene: inside,
    },
    {
      title: "Finding and being found, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Inside, services register by name, prove they are alive with heartbeats, and are called through a list that is nearly right. A timeout and one retry elsewhere cover the rest.",
        "Outside, there is one door that knows who you are and where to send you, and very little else.",
      ],
      aside: { kind: "key", text: "Discovery answers “where is it now?” for your own services. A gateway means nobody outside ever has to ask." },
      metrics: { failed: 0.05, notice: 15, doors: 1 },
      scene: finished,
    },
  ],
};
