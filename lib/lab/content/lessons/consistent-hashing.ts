import { ringAt, scene, vary } from "../../scene";
import type { Lesson, SceneNode, Tone } from "../../types";

/** Everything turns around the app server, so the ring never moves. */
const C: [number, number] = [0, 0];
const R = 1.45;

const tone = { A: "blue", B: "orange", C: "green", D: "violet" } as const;
type Server = keyof typeof tone;

/** The eight tiles we follow, at the number their name hashes to (0–359). */
const tiles: Record<string, number> = { lima: 52, oslo: 78, cairo: 142, kyoto: 158, perth: 201, delhi: 218, quito: 291, milan: 320 };
type Mark = { deg: number; label?: string; tone?: Tone };
const marks = (owners?: string): Mark[] => Object.entries(tiles).map(([label, deg], i) => ({ deg, label, ...(owners ? { tone: tone[owners[i] as Server] } : {}) }));

/** Three points per server, placed so that every server owns close to a quarter. */
const points: [number, Server][] = [
  [2, "C"], [20, "A"], [39, "D"], [64, "B"], [88, "A"], [110, "B"], [126, "C"], [180, "D"], [250, "C"], [303, "A"], [338, "B"], [355, "D"],
];
const pointMarks = (without?: Server): Mark[] => points.filter(([, s]) => s !== without).map(([deg, s]) => ({ deg, label: s, tone: tone[s] }));

const cache = (name: Server, at: [number, number], more: Partial<SceneNode> = {}): SceneNode => ({ kind: "cache", at, label: `Cache ${name}`, tone: tone[name], ...more });

const modulo = scene({
  nodes: {
    walkers: { kind: "users", at: [-1, 0], count: 9, label: "Walkers", sub: "5,000 a second" },
    app: { kind: "server", at: C, load: 40 },
    A: cache("A", [1, -1], { load: 95 }),
    B: cache("B", [1, 0], { load: 95 }),
    C: cache("C", [1, 1], { load: 95 }),
    draw: { kind: "worker", at: [0, -1.5], label: "Tile renderers", load: 50 },
  },
  links: ["walkers <> app", "app <> A,B,C", "app > draw"],
  flows: ["req+res 1.4: walkers > app", "req+res 2: app > A|B|C", "slow+res 0.2: app > draw"],
  note: { title: "hash(name) % 3", rows: ["lima   52 % 3 = 1 → B", "oslo   78 % 3 = 0 → A", "kyoto 158 % 3 = 2 → C"] },
});

const reshuffle = vary(modulo, {
  nodes: {
    A: { load: undefined },
    B: { load: undefined },
    C: { load: undefined },
    D: cache("D", [1, 2], { tag: { text: "new", tone: "good" } }),
    draw: { load: 100, state: "hot", tag: { text: "3,800 a second", tone: "bad" } },
  },
  links: ["app <> D @z"],
  flows: ["req 1.6: walkers > app", "req+bad 1.6: app > A|B|C|D", "slow 2: app > draw"],
  note: { title: "% 3 becomes % 4", rows: [["lima", "B → A"], ["oslo", "A → C"], ["cairo", "B → C"], ["perth", "A → B"], ["quito", "A → D"], ["milan", "C → A"], ["kyoto, delhi", "stay on C"]] },
});

const circle = scene({
  nodes: {
    ring: { kind: "ring", at: C, radius: R, marks: marks() },
    app: { kind: "server", at: C },
    A: cache("A", ringAt(C, R, 20), { label: "A at 20" }),
    B: cache("B", ringAt(C, R, 110), { label: "B at 110" }),
    C: cache("C", ringAt(C, R, 250), { label: "C at 250" }),
  },
});

const clockwise = vary(circle, {
  nodes: {
    ring: { marks: marks("BBCCCCAA") },
    app: { tag: "kyoto → 158 → C" },
    A: { sub: "36% of tiles" },
    B: { sub: "25% of tiles" },
    C: { sub: "39% of tiles" },
  },
  links: ["app <> C"],
  flows: ["req+res 1.2: app > C"],
});

const joined = vary(clockwise, {
  nodes: {
    ring: { marks: marks("BBDDCCAA") },
    app: { tag: "kyoto → 158 → D" },
    A: { sub: undefined },
    C: { sub: "19% of tiles", tag: { text: "39% → 19%", tone: "good" } },
    D: cache("D", ringAt(C, R, 180), { label: "D at 180", sub: "19% of tiles", tag: { text: "new, still filling", tone: "warn" } }),
  },
  links: ["app <> D @x"],
  flows: ["req+res 0.8: app > C", "req+bad 0.8: app > D"],
});

const neighbour = vary(joined, {
  nodes: {
    ring: { marks: marks("DDDDCCAA") },
    app: { tag: "lima → 52 → D" },
    B: { state: "down", sub: undefined, tag: { text: "power supply failed", tone: "bad" } },
    C: { tag: undefined },
    D: { sub: "44% of tiles", load: 96, state: "hot", tag: { text: "its own share and B’s", tone: "bad" } },
  },
  links: ["app x> B"],
  flows: ["req+res 0.6: app > C", "req+res 2.6: app > D"],
});

const spread = scene({
  nodes: {
    ring: { kind: "ring", at: C, radius: R, marks: pointMarks() },
    app: { kind: "server", at: C },
    A: cache("A", [0, -0.9], { sub: "26% of tiles" }),
    B: cache("B", [0.9, 0], { sub: "23% of tiles" }),
    D: cache("D", [0, 0.9], { sub: "25% of tiles" }),
    C: cache("C", [-0.9, 0], { sub: "26% of tiles" }),
  },
  links: ["app <> A,B,C,D"],
  flows: ["req+res 2.4: app > A|B|C|D"],
});

const shared = vary(spread, {
  nodes: {
    ring: { marks: pointMarks("B") },
    A: { sub: "33% of tiles" },
    B: { state: "down", sub: "power supply failed" },
    C: { sub: "32% of tiles" },
    D: { sub: "35% of tiles" },
  },
  links: ["app x> B"],
  flows: ["req+res 2.4: app > A|C|D"],
});

const howMany = vary(spread, {
  note: {
    title: "Typical error by points",
    rows: [
      { label: "1", value: 100, text: "±100%", tone: "bad" },
      { label: "10", value: 32, text: "±32%", tone: "warn" },
      { label: "100", value: 10, text: "±10%", tone: "good" },
      { label: "200", value: 7, text: "±7%", tone: "good" },
      { label: "1,000", value: 3, text: "±3%", tone: "good" },
    ],
  },
});

const copies = vary(spread, {
  nodes: {
    ring: { marks: [...pointMarks(), { deg: 52, label: "r71", tone: "red" }] },
    A: { kind: "db", label: "Server A", sub: "copy 2" },
    B: { kind: "db", label: "Server B", sub: "copy 1" },
    C: { kind: "db", label: "Server C", sub: "copy 3" },
    D: { kind: "db", label: "Server D", sub: "no copy", state: "off" },
  },
  links: ["app > A,B,C", "app .. D"],
  flows: ["write 0.7: app > A", "write 0.7: app > B", "write 0.7: app > C"],
  note: { title: "Clockwise from r71", rows: [["64  B", "copy 1"], ["88  A", "copy 2"], ["110 B", "again, skip"], ["126 C", "copy 3"]] },
});

const popular = vary(spread, {
  nodes: {
    ring: { marks: [...pointMarks(), { deg: 158, label: "kyoto", tone: "violet" }] },
    A: { sub: "calm" },
    B: { sub: "calm" },
    C: { sub: "calm" },
    D: { sub: "kyoto: 2,000 a second", load: 97, state: "hot" },
  },
  flows: ["req+res 0.9: app > A|B|C", "req+res 2.8: app > D"],
});

const finished = vary(spread, {
  nodes: { ring: { marks: [...pointMarks(), { deg: 158, label: "kyoto", tone: "violet" }] } },
  note: { title: "To find a tile", rows: ["1  hash its name", "2  walk on to the next point", "3  ask the server it names"] },
});

export const consistentHashing: Lesson = {
  id: "consistent-hashing",
  title: "Consistent hashing",
  summary: "Spread keys over servers so that adding or losing one disturbs only a small slice of them.",
  minutes: 11,
  level: "intermediate",
  reads: ["systems-at-scale/06-splitting-and-copying"],
  metrics: [
    { key: "moved", label: "Tiles that moved", unit: "%", warn: 30, bad: 60 },
    { key: "hit", label: "Cache hits", unit: "%", warn: 80, bad: 50 },
    { key: "top", label: "Largest share", unit: "%", warn: 36, bad: 42 },
  ],
  goals: [
    { text: "See why “hash modulo N” falls apart when N changes", step: 2 },
    { text: "Find a key’s server by walking a ring", step: 4 },
    { text: "Add or lose a server and move only a slice", step: 5 },
    { text: "Even out the load with virtual nodes", step: 9 },
    { text: "Place copies on the ring, and know its limits", step: 11 },
  ],
  steps: [
    {
      title: "Three full servers and a simple rule",
      short: "Modulo",
      kind: "problem",
      body: [
        "A hiking app keeps twelve million map tiles in memory, because drawing one takes 300 ms. No single machine can hold them, so three cache servers have four million each. All three are nearly full, and summer is coming.",
        "The app finds a tile with a rule instead of a list: hash its name to a number, divide by three, and let the remainder pick the server. Every app server gets the same answer without asking anyone.",
      ],
      aside: { kind: "key", text: "Real hashes are enormous numbers. Ours run from 0 to 359 so that you can follow the arithmetic." },
      metrics: { moved: "–", hit: 94, top: 34 },
      scene: modulo,
    },
    {
      title: "The fourth server moves everything",
      short: "Reshuffle",
      kind: "problem",
      body: [
        "A fourth server arrives, so the rule becomes “divide by four”. Now most names give a different remainder. The tiles are still in memory, on servers where nobody looks for them any more.",
        "**Three tiles in four** have a new home. Hits fall from 94% to about 24%, and the renderers, built for 600 tiles a second, are asked for 3,800. Losing a server does the same thing, without the warning.",
      ],
      changed: ["+ Cache D", "~ hash % 3 → hash % 4", "~ 75% of tiles are looked for in a new place"],
      metrics: { moved: 75, hit: 24, top: 25 },
      scene: reshuffle,
    },
    {
      title: "Bend the numbers into a circle",
      short: "The ring",
      kind: "idea",
      body: [
        "The trouble is the division: it ties every tile to the number of servers. So stop dividing. Lay the hash numbers around a circle, where 359 is followed by 0 again. This is a [[hash ring]].",
        "Tiles sit on it at the number their name gives. The **servers go on the same circle**, by hashing their names with the same function. Neither position changes when servers come or go.",
      ],
      changed: ["- The division", "+ A ring of hash numbers, with servers on it"],
      metrics: { moved: "–", hit: 94, top: 39 },
      scene: circle,
    },
    {
      title: "Walk clockwise to the first server",
      short: "Clockwise",
      kind: "idea",
      body: [
        "To find a tile, start at its number and go clockwise until you meet a server. `kyoto` is at 158, the next server is C at 250, so C has it. That is the whole of [[consistent hashing]].",
        "Each server owns the arc behind it, back to the previous server. In code there is no circle: the app keeps a sorted list of server positions and runs a binary search on it.",
      ],
      aside: { kind: "careful", text: "Switching a live cache from division to a ring reshuffles everything one last time. Do it at a quiet hour, and try the old location on a miss while the new one fills." },
      metrics: { moved: "–", hit: 94, top: 39 },
      scene: clockwise,
    },
    {
      title: "Now add the fourth server",
      short: "Add one",
      kind: "build",
      body: [
        "Server D hashes to 180, in the middle of C’s arc. The tiles between B and D used to walk on to C; now they stop at D. `cairo` and `kyoto` change owner.",
        "Everything else walks to the same server as before. **Only 19% of the tiles move**, all of them from one server to one other. Hits dip to 76% while D fills up, and the renderers can cope with that for a few minutes.",
      ],
      changed: ["+ Cache D at 180", "~ Tiles that move: 75% → 19%"],
      metrics: { moved: 19, hit: 76, top: 36 },
      scene: joined,
    },
    {
      title: "One neighbour inherits it all",
      short: "Bad neighbour",
      kind: "problem",
      body: [
        "Then B’s power supply fails. By the rule, its tiles belong to the next server along, and that is D. Only 25% of the tiles move, which is good. All of them land on **one machine**, which isn’t.",
        "D now has 44% of the tiles and the traffic to match, while C has 19%. If D gives way under the load, the next server inherits both shares. The arcs were never even in the first place: a few random points on a circle rarely are.",
      ],
      metrics: { moved: 25, hit: 70, top: 44 },
      scene: neighbour,
    },
    {
      title: "Give each server many points",
      short: "Virtual nodes",
      kind: "build",
      body: [
        "Let every server stand on the ring in several places. Hash “A 1”, “A 2”, “A 3”, and put a point at each. These points are called [[virtual nodes]]: all of A’s points lead to the same machine.",
        "A server’s share is now the sum of several arcs, some long and some short, and the lengths average out. With only three points each, the largest share here is 26%.",
      ],
      changed: ["~ Servers leave the ring, their points stay on it", "+ Three virtual nodes per server", "~ Largest share of the four: 36% → 26%"],
      aside: { kind: "tip", text: "Machines needn’t be equal. Give one with twice the memory twice as many points and it takes twice the tiles." },
      metrics: { moved: "–", hit: 94, top: 26 },
      scene: spread,
    },
    {
      title: "The same failure, shared out",
      short: "Fail again",
      kind: "detail",
      body: [
        "B fails again. Its three points disappear, and each of its arcs passes to whichever point comes next. After one that is A, after another C, after the last D.",
        "The amount that moves hasn’t changed, still about a quarter. What changed is **who takes it**: three servers take on 6 to 10% of the tiles each, and none of them doubles. When B returns it takes back exactly those arcs.",
      ],
      metrics: { moved: 23, hit: 72, top: 35 },
      scene: shared,
    },
    {
      title: "How many points are enough?",
      short: "How many",
      kind: "tradeoff",
      body: [
        "More points, smoother shares. The error shrinks with the square root: to halve it you need four times as many. Between 100 and 200 per server is a common choice, which keeps most servers within about 10% of their fair share.",
        "The price is bookkeeping. Four servers with 200 points make a list of 800, which is nothing. A thousand servers make 200,000, and every client needs that list, up to date. A joining server also has to copy from many others instead of one.",
      ],
      metrics: { moved: "–", hit: 94, top: 26 },
      scene: howMany,
    },
    {
      title: "Copies go to the next servers along",
      short: "Copies",
      kind: "detail",
      body: [
        "A lost tile can be drawn again. A walker’s saved route can’t, so the app’s database, built on the same kind of ring, keeps every route three times. The first copy of route `r71` goes where the key leads. For the others you **keep walking**.",
        "Skip any point whose machine already has a copy, or two copies may sit on one disk. Most systems also skip servers in a rack or zone that is already used. That list of servers is the key’s [[preference list]].",
      ],
      metrics: { moved: "–", hit: 94, top: 26 },
      scene: copies,
    },
    {
      title: "What the ring doesn’t fix",
      short: "Limits",
      kind: "tradeoff",
      body: [
        "In maple season, 40% of all requests are for `kyoto`. The ring spreads tile **names** evenly, but one name still lives in one place, so D is swamped. A [[hot key]] needs its own remedy: a copy inside each app server, or on several caches.",
        "The app servers must also agree on who is on the ring. If two of them see different members, they look for the same tile in different places.",
      ],
      aside: { kind: "tip", text: "A popular alternative: cut the keys into a fixed number of slots, say 16,384, and keep a table of which server has which slot. Someone has to look after that table, and in return you control every move." },
      metrics: { moved: "–", hit: 92, top: 26 },
      scene: popular,
    },
    {
      title: "Consistent hashing, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Put keys and servers on one circle, and give each key to the first server clockwise. A server that joins or leaves then disturbs only the arcs next to its own points.",
        "Use a hundred or more points per server to keep the shares even and to spread a failure over everyone. Walk on to place copies, and watch for the key that is too popular for any one machine.",
      ],
      aside: { kind: "key", text: "Dividing by N asks every key to move when N changes. The ring asks about one in N." },
      metrics: { moved: "–", hit: 94, top: 26 },
      scene: finished,
    },
  ],
};
