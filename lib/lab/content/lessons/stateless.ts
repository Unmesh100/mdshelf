import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const stranger = scene({
  nodes: {
    leila: { kind: "phone", at: [0, 0], label: "Leila", tag: { text: "“sign in? I just did”", tone: "bad" } },
    lb: { kind: "balancer", at: [1.2, 0] },
    a: { kind: "server", at: [2.6, -1], label: "Server A", load: 46, tag: { text: "knows Leila", tone: "good" } },
    b: { kind: "server", at: [2.6, 1], label: "Server B", load: 46, tag: { text: "Leila who?", tone: "bad" } },
  },
  links: ["leila <> lb", "lb <> a,b"],
  flows: ["req+res 0.8: leila > lb > a", "req+bad 0.8: leila > lb > b"],
});

const inside = scene({
  nodes: {
    box: { kind: "zone", at: [0.75, 0], size: [3.1, 3.1], label: "Inside server A" },
    a: { kind: "server", at: [0, 0], label: "The program", sub: "same on every server" },
    sessions: { kind: "cache", at: [1.6, -0.85], label: "Who is signed in", sub: "in its memory", tag: { text: "only here", tone: "bad" } },
    files: { kind: "store", at: [1.6, 0.85], label: "Homework files", sub: "on its disk", tag: { text: "only here", tone: "bad" } },
  },
  links: ["a <> sessions", "a <> files"],
  flows: ["req+res 0.8: a > sessions", "write 0.5: a > files"],
  note: { title: "If this server vanished", rows: [["the program", "reinstall it"], ["settings", "reinstall them"], ["sessions", "gone"], ["homework", "gone"]] },
});

const pinned = scene({
  nodes: {
    pupils: { kind: "users", at: [0, 0], count: 12, label: "Pupils", tag: { text: "600 signed out at once", tone: "bad" } },
    lb: { kind: "balancer", at: [1.2, 0], tag: "remembers who goes where" },
    a: { kind: "server", at: [2.6, -1], label: "Server A", state: "down", sub: "restarting" },
    b: { kind: "server", at: [2.6, 1], label: "Server B", load: 92, state: "hot" },
  },
  links: ["pupils <> lb", "lb x> a", "lb <> b"],
  flows: ["req+bad 2.4: pupils > lb > b"],
});

const store = scene({
  nodes: {
    pupils: { kind: "users", at: [0, 0], count: 9, label: "Pupils", sub: "cookie: 7f3a…" },
    lb: { kind: "balancer", at: [1.1, 0] },
    a: { kind: "server", at: [2.3, -1], label: "Server A", load: 47 },
    b: { kind: "server", at: [2.3, 1], label: "Server B", load: 47 },
    sessions: { kind: "cache", at: [3.6, 0], label: "Session store", sub: "answers in 1 ms", tag: { text: "7f3a… → Leila", tone: "good" } },
  },
  links: ["pupils <> lb", "lb <> a,b", "a <> sessions", "b <> sessions"],
  flows: ["req+res 1.8: pupils > lb > a|b", "req+res 1.2: a|b > sessions"],
});

const token = scene({
  nodes: {
    leila: { kind: "phone", at: [0, 0], label: "Leila", sub: "carries her own pass", tag: "“Leila, pupil” + signature" },
    lb: { kind: "balancer", at: [1.2, 0] },
    a: { kind: "server", at: [2.6, -1], label: "Server A", tag: { text: "signature is ours", tone: "good" } },
    b: { kind: "server", at: [2.6, 1], label: "Server B", tag: { text: "signature is ours", tone: "good" } },
  },
  links: ["leila <> lb", "lb <> a,b"],
  flows: ["req+res 1.4: leila > lb > a|b"],
  note: { title: "Store, or pass?", rows: ["Session store", ["  each request", "one lookup"], ["  sign out", "at once"], "Signed token", ["  each request", "no lookup"], ["  sign out", "when it expires"]] },
});

const homework = scene({
  nodes: {
    leila: { kind: "phone", at: [0, -1.1], label: "Leila", sub: "hands in an essay" },
    teacher: { kind: "client", at: [0, 1.1], label: "Mr Okafor", tag: { text: "“file not found”", tone: "bad" } },
    a: { kind: "server", at: [1.6, -1.1], label: "Server A" },
    b: { kind: "server", at: [1.6, 1.1], label: "Server B" },
    diskA: { kind: "store", at: [3, -1.1], label: "Disk of A", tag: { text: "essay.pdf", tone: "good" } },
    diskB: { kind: "store", at: [3, 1.1], label: "Disk of B", tag: { text: "no essay.pdf", tone: "bad" } },
  },
  links: ["leila > a", "a > diskA", "teacher <> b", "b <> diskB"],
  flows: ["write 0.7: leila > a > diskA", "req 0.7: teacher > b > diskB !"],
});

const shared = vary(homework, {
  nodes: {
    teacher: { tag: { text: "essay.pdf", tone: "good" } },
    diskA: null,
    diskB: null,
    files: { kind: "store", at: [3, 0], label: "Object store", sub: "every file, one place", tag: { text: "essay.pdf", tone: "good" } },
  },
  links: ["a > files", "b <> files"],
  flows: ["write 0.7: leila > a > files", "req+res 0.8: teacher > b", "req+res 0.8: b > files"],
});

const many = scene({
  nodes: {
    pupils: { kind: "users", at: [0, 0], count: 12, label: "Pupils", sub: "results are out" },
    lb: { kind: "balancer", at: [1.2, 0] },
    group: { kind: "zone", at: [2.6, 0.15], size: [1.3, 4.5], label: "All the same" },
    a: { kind: "server", at: [2.6, -1.5], label: "Server A", load: 58 },
    b: { kind: "server", at: [2.6, -0.5], label: "Server B", load: 58 },
    c: { kind: "server", at: [2.6, 0.5], label: "C, D and E", load: 58, tag: { text: "new today", tone: "good" } },
    d: { kind: "server", at: [2.6, 1.5], label: "F, G and H", load: 58, tag: { text: "new today", tone: "good" } },
    scaler: { kind: "scheduler", at: [4.1, 1], label: "Autoscaler", sub: "aims for 60% busy" },
  },
  links: ["pupils <> lb", "lb <> a,b,c,d", "scaler ~> c,d"],
  flows: ["req+res 3: pupils > lb > a|b|c|d", "event 0.5: scaler > c|d"],
});

const slowStart = scene({
  nodes: {
    pupils: { kind: "users", at: [0, 0], count: 12, label: "Pupils", sub: "all at 08:00" },
    lb: { kind: "balancer", at: [1.2, 0] },
    a: { kind: "server", at: [2.6, -1.2], label: "Server A", load: 100, state: "hot" },
    b: { kind: "server", at: [2.6, 0], label: "Server B", load: 100, state: "hot" },
    c: { kind: "server", at: [2.6, 1.2], label: "Six more", state: "ghost", tag: { text: "still starting up", tone: "warn" } },
  },
  links: ["pupils <> lb", "lb <> a,b", "lb .. c"],
  flows: ["slow 3: pupils > lb > a|b", "bad 0.6: pupils > lb !"],
  note: { title: "The slow minutes", rows: [["08:00", "results are out"], ["08:02", "still over 60%"], ["08:03", "order six more"], ["08:05", "programs running"], ["08:06", "taking pupils"]] },
});

const leftovers = scene({
  nodes: {
    care: { kind: "zone", at: [1.25, -2.2], size: [4, 1.5], label: "Must not be lost" },
    sessions: { kind: "cache", at: [-0.1, -2.35], label: "Session store", tag: { text: "two of them", tone: "good" } },
    db: { kind: "db", at: [1.25, -2.35], label: "Grades", tag: { text: "backed up", tone: "good" } },
    files: { kind: "store", at: [2.6, -2.35], label: "Homework files", tag: { text: "several copies", tone: "good" } },
    fleet: { kind: "zone", at: [1.95, 0.1], size: [2.8, 1.5], label: "Free to lose" },
    a: { kind: "server", at: [1.25, 0], label: "Any server", sub: "2 to 8 of them" },
    local: { kind: "cache", at: [2.65, 0], label: "Its own cache", sub: "can be rebuilt" },
  },
  links: ["a <> local", "a <> db", "a <> sessions @s", "a <> files @s"],
  flows: ["req+res 1: a > local", "req+res 0.8: a > sessions", "req+res 0.8: a > db", "write 0.4: a > files"],
});

const finished = scene({
  nodes: {
    pupils: { kind: "users", at: [0, 0], count: 9, label: "Pupils and staff" },
    lb: { kind: "balancer", at: [1.2, 0] },
    group: { kind: "zone", at: [2.6, 0.1], size: [1.2, 3.9], label: "2 to 8, all alike" },
    a: { kind: "server", at: [2.6, -1.2], label: "Server A", load: 58 },
    b: { kind: "server", at: [2.6, 0], label: "Server B", load: 58 },
    c: { kind: "server", at: [2.6, 1.2], label: "and more", load: 58 },
    sessions: { kind: "cache", at: [4, -1.2], label: "Session store" },
    db: { kind: "db", at: [4, 0], label: "Grades" },
    files: { kind: "store", at: [4, 1.2], label: "Homework files" },
  },
  links: ["pupils <> lb", "lb <> a,b,c", "a <> sessions", "b <> db", "c <> files"],
  flows: ["req+res 2.4: pupils > lb > a|b|c", "req+res 0.7: a > sessions", "req+res 0.7: b > db", "req+res 0.7: c > files"],
});

export const stateless: Lesson = {
  id: "stateless",
  title: "Stateless servers",
  summary: "Move what a server remembers out of it, and any server can do any job, or disappear without harm.",
  minutes: 9,
  level: "beginner",
  metrics: [
    { key: "kicked", label: "Asked to sign in", unit: "%", warn: 1, bad: 10 },
    { key: "lost", label: "Files not found", unit: "%", warn: 1, bad: 10 },
    { key: "busy", label: "Servers busy", unit: "%", warn: 75, bad: 90 },
    { key: "count", label: "Servers" },
  ],
  goals: [
    { text: "Find what a server is quietly remembering", step: 2 },
    { text: "Choose between a session store and a signed token", step: 5 },
    { text: "Keep uploads where every server can find them", step: 7 },
    { text: "Let the number of servers follow the traffic", step: 9 },
  ],
  steps: [
    {
      title: "Sign in. Now sign in again.",
      short: "Signed out",
      kind: "problem",
      body: [
        "A school portal has moved from one server to two. On Monday Leila signs in, opens her timetable, and is asked to sign in. She does, clicks on homework, and is asked **again**.",
        "Server A remembers her in its memory. Her next click went to server B, which has never heard of her. It gives her a new cookie, and now server A doesn’t recognise her either.",
      ],
      metrics: { kicked: 50, lost: 50, busy: 46, count: 2 },
      scene: stranger,
    },
    {
      title: "What a server remembers",
      short: "State",
      kind: "idea",
      body: [
        "Look inside a server and sort what you find. The program and its settings are the same everywhere. But the list of signed-in pupils and the files they uploaded exist **only on this one**. That is its [[state]].",
        "A server is [[stateless]] when it keeps nothing between two requests that another server would miss. The state doesn’t go away. It lives somewhere all of them can reach.",
      ],
      aside: { kind: "tip", text: "A quick test: could you switch this server off right now, in the middle of the day, without telling anybody? Whatever makes you hesitate is state." },
      metrics: { kicked: 50, lost: 50, busy: 46, count: 2 },
      scene: inside,
    },
    {
      title: "Send everyone back to the same server",
      short: "Pin them",
      kind: "tradeoff",
      body: [
        "The quick repair is in the load balancer: [[sticky sessions]] send each pupil to the server that knows them. Leila is happy, and it took one checkbox.",
        "On Tuesday server A restarts for an update. All **600 pupils** it was looking after are signed out in the same second, and they crowd onto server B to sign in again. The state is still in the wrong place. It has only become harder to notice.",
      ],
      metrics: { kicked: 4, lost: 50, busy: 92, count: 2 },
      scene: pinned,
    },
    {
      title: "One list that everybody reads",
      short: "Session store",
      kind: "build",
      body: [
        "Move the list of signed-in pupils to a small, fast [[session store]] beside the servers. The cookie holds a long random number and nothing else. Whichever server gets the click looks the number up and finds Leila.",
        "That costs about a millisecond per request. In return either server can restart whenever it likes, and **signing somebody out is one deletion**.",
      ],
      changed: ["+ A session store both servers use", "- Sticky sessions", "~ Asked to sign in: 4% → 0"],
      metrics: { kicked: 0, lost: 50, busy: 47, count: 2 },
      scene: store,
    },
    {
      title: "Or let her carry her own pass",
      short: "Signed token",
      kind: "tradeoff",
      body: [
        "There’s a way without a lookup. After sign-in the server writes “Leila, pupil, until 15:00” and signs it. Every server can check the signature, so nobody has to remember anything. This is a [[signed token]].",
        "The catch is that a pass can’t easily be taken back. If a phone is stolen, its token works until it expires, so keep the lives short. Our portal keeps the store, because when a teacher loses a laptop, **it has to be locked out at once**.",
      ],
      aside: { kind: "careful", text: "Signed doesn’t mean secret. Anyone holding the token can read what is in it, so leave out anything private." },
      metrics: { kicked: 0, lost: 50, busy: 46, count: 2 },
      scene: token,
    },
    {
      title: "The other number hasn’t moved",
      short: "Lost homework",
      kind: "problem",
      body: [
        "Look at the files not found: still **half**. Leila’s essay was saved on the disk of the server that received it. When Mr Okafor opens it, the balancer sends him to whichever server is next, and half the time that’s the wrong disk.",
        "A disk is state just as memory is. It fools people more often, because it survives a restart and so feels like a safe place.",
      ],
      metrics: { kicked: 0, lost: 50, busy: 47, count: 2 },
      scene: homework,
    },
    {
      title: "Files go to a shared shelf",
      short: "Shared files",
      kind: "build",
      body: [
        "Servers now pass every upload to an [[object store]], a service whose only job is keeping files, and note its name in the database. Any server can fetch any essay.",
        "Look for the smaller leftovers too: exports waiting in a temporary folder, log files, a counter in a variable. If somebody could ask for it again **later**, it can’t stay on the server.",
      ],
      changed: ["+ An object store for homework", "~ Files not found: 50% → 0"],
      metrics: { kicked: 0, lost: 0, busy: 47, count: 2 },
      scene: shared,
    },
    {
      title: "Now the number can change by itself",
      short: "Autoscaling",
      kind: "build",
      body: [
        "On Thursday the exam results come out, and five times the usual crowd turns up. Since every server is the same, meeting them is a matter of starting more. [[Autoscaling]] does it for you: it watches how busy the servers are and aims for 60%.",
        "Eight servers in the morning, two by evening. **This is what all the moving was for.** A new server is useful as soon as it has started, and an old one leaves nothing behind.",
      ],
      changed: ["+ Servers start and stop with the load", "~ Servers: 2 → 8, for one day"],
      metrics: { kicked: 0, lost: 0, busy: 58, count: 8 },
      scene: many,
    },
    {
      title: "Six minutes too late",
      short: "Slow start",
      kind: "detail",
      body: [
        "Results came out at 08:00 sharp. The autoscaler waited two minutes to be sure, then the new servers needed three to start. Until 08:06 two servers faced everybody alone.",
        "Automatic scaling follows the load, so it is **always a little behind**. When you know the hour, schedule the extra servers for 07:45. For surprises, keep some slack, and make servers start quickly. Set a maximum too, or a runaway script will spend your money.",
      ],
      metrics: { kicked: 0, lost: 0, busy: 100, count: 2 },
      scene: slowStart,
    },
    {
      title: "The state is still somewhere",
      short: "Where it went",
      kind: "tradeoff",
      body: [
        "Servers can now come and go because three other things can’t. If the session store fails, every pupil is signed out, so it runs as a pair. The database holds the grades and has backups. More servers also mean more connections to it.",
        "That is a good trade: **few places to guard** instead of all of them. And a server may still keep a private cache, as long as losing it costs only a little time.",
      ],
      metrics: { kicked: 0, lost: 0, busy: 58, count: 8 },
      scene: leftovers,
    },
    {
      title: "Stateless servers, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Ask what would be lost if a server vanished. Move sessions to a shared store or into a signed token, files to an object store, everything else to the database.",
        "What remains is a program that any machine can run. You can add one, remove one, update one or lose one in the middle of the day, and nobody at the school finds out.",
      ],
      metrics: { kicked: 0, lost: 0, busy: 58, count: 8 },
      scene: finished,
    },
  ],
};
