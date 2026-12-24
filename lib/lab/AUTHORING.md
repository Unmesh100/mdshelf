# Writing for the Lab

Everything the Lab shows is plain data under `content/`. The types are in `types.ts`, the diagram language in `scene.ts`, and `content/lessons/caching.ts` is the lesson to copy from.

## What a lesson is

One idea, told as a story about one small system, in 7–13 steps. Each step is a diagram plus a few sentences, and the diagram changes between steps so the reader sees what the words describe.

1. Open with a **problem** someone would really have, with numbers.
2. Fix it. The fix causes, or uncovers, the next problem.
3. Include at least one honest **tradeoff**: what it costs, when not to do it.
4. End with a **recap** whose scene shows the finished system.

Step kinds: `problem` something hurts · `idea` a concept, before building it · `build` the system changes · `detail` how it works inside, an edge case · `tradeoff` costs and choices · `recap`.

### Voice

Plain, warm and exact, like a good colleague at a whiteboard. Short sentences. Concrete things (a magazine, a ticket sale) instead of "a system" or "a user". Say what happens, then why.

- 40–85 words of body per step, in one to three short paragraphs. Never more than 110.
- `**bold**` for the one thing to notice, `code` for identifiers, `[[term]]` the first time a concept is named. Each `[[term]]` becomes a search result, so use the name people look up: `[[read replica]]`.
- No hype ("powerful", "seamless", "blazing"), no "simply" or "just", no rhetorical questions in a row, no "It's not X, it's Y", no exclamation marks. Few em dashes. Curly apostrophes and quotes (’ “ ”) in prose. British or American spelling, but one of them per lesson.
- Numbers must be plausible and consistent from step to step. If load drops because of a cache, say from what to what.
- Get the engineering right. Where practice varies, say so.

### Limits (the reader's screen is small)

title of a lesson 34 characters, summary 120, step title 52, `short` 16, goal 64, `changed` item 70, node label 20, node sub 24, tag 28, link label 18, note title 28, note row 28. At most 12 nodes in a scene, 7 rows in a note, 4 metrics. An `aside` is at most 45 words, and not every step needs one.

### Metrics

2–4 per lesson, the ones the story is about, the same keys at every step. `warn` and `bad` set the colour: if `bad > warn` high values are bad, otherwise low ones are. A value may be a string (`"–"` when it doesn't apply yet). Units: `"ms"`, `"%"`, `"/s"`, `"$"`, `"×"`, `"min"`, `"GB"`…

## Scenes

```ts
const start = scene({
  nodes: {
    readers: { kind: "users", at: [0, 0], count: 9, label: "Readers" },
    app: { kind: "server", at: [1, 0], load: 35 },
    db: { kind: "db", at: [2, 0], load: 94, state: "hot", tag: { text: "same 200 rows", tone: "bad" } },
  },
  links: ["readers <> app", "app <> db | 45 ms"],
  flows: ["req+res 1.4: readers > app", "slow+res 1.6: app > db"],
});
const next = vary(start, { nodes: { cache: { kind: "cache", at: [1, -1] }, db: { load: 22, state: undefined, tag: undefined } }, links: ["app <> cache | 1 ms"], flows: [...] });
```

`vary` merges node changes, adds or replaces links, and drops links whose nodes are gone. `null` removes a node. Flows are inherited unless given. Notes are never inherited. Keep the same id for the same thing in every step: that is what makes it glide instead of blink.

### The grid

`at: [x, y]`. **x runs down and to the right, y runs down and to the left.** So `[1, 0]` is to the lower right of `[0, 0]`, `[0, 1]` to the lower left, `[1, 1]` straight below, and `[1, -1]` directly to the right.

- One step is the normal distance. Use whole or half numbers and never put two nodes closer than 1 on the axis they share.
- Traffic reads best left to right: people at `[0, 0]`, then x increasing. Fan replicas out along y: `[2, -1]`, `[2, 0]`, `[2, 1]`.
- Long rows get small. Prefer 3–4 columns and 2–3 lanes. Keep x and y within a span of about 4 each.
- A node at `[x+1, y+1]` sits straight below `[x, y]`: a tag on the lower one is near the label of the upper one. If both have a lot of text, spread them by 1.5 or drop some.
- Move a node only when the story moves it.

### Nodes

| kind | default label | use for |
|---|---|---|
| `users` (`count` 1–12) | Users | people |
| `client`, `phone` | Browser, Phone | devices |
| `dns`, `cdn`, `balancer`, `gateway` | | the way in |
| `server`, `service`, `worker`, `scheduler` | App server … | code that runs |
| `monitor`, `auth`, `search`, `model`, `external` | | supporting parts, third parties |
| `cache`, `lock` | | fast shared state |
| `db`, `store` | Database, Object store | durable state |
| `queue`, `log` (`fill: [waiting, slots]`) | Queue, Event log | work in transit |
| `zone` (`size: [w, h]`, centred on `at`) | | a dashed area on the floor: region, network, tenant |
| `ring` (`radius`, `marks`) | | a hash ring; place nodes on it with `ringAt(center, radius, degrees)` |

Also on any node: `label`, `sub` (small second line), `icon` and `tone` (override glyph and colour: ink blue plum green orange violet ochre red), `load` 0–100 (a gauge), `tag` (a pill above: string, or `{ text, tone: "good" | "warn" | "bad" }`), `state` (`"down"` failed, `"hot"` overloaded, `"ghost"` planned or removed, `"off"` idle).

Colours mean something: compute is blue, durable data plum, fast memory green, traffic orange, asynchronous and identity violet, files and operations ochre. Override `tone` only to tell peers apart (shard A, B, C).

### Links and flows

Links: `"a > b"` arrow · `"a <> b"` both ways · `"a ~> b"` dashed (copies, occasional) · `"a -- b"` no heads · `"a .. b"` inactive · `"a x> b"` blocked · `"a > b,c,d"` fan-out · `"a > b | label"`. Links route themselves; add `@x` or `@y` to leave along that axis and turn once, `@z` / `@s` to turn twice. The marker goes last, after any label: `"a > b | 20 ms @y"`. One link per pair of nodes.

Flows are the moving packets: `"kind[+back] [per second]: a > b|c > d"`. Kinds: `req` request, `res` response, `write`, `event`, `slow` (moves slowly), `bad` failing, `ping` health check. `b|c` alternates between them. A trailing ` !` means refused at the last hop. Every hop needs a link in either direction. Total rate under about 6 per second.

### Notes

A small card docked in a free corner: lines of text, `["key", "value"]` pairs, or bars `{ label, value: 0–100, text, tone }`. Use one when the thing worth seeing isn't a box: rows of a table, steps of a protocol, a comparison.

## Exercises, blueprints, cheatsheets

- **Incident**: a system in trouble and 4–5 plausible fixes. Every option gets the scene and numbers it would lead to. One `best`; `ok` helps but leaves something; `bad` doesn't help or hurts. No joke answers: each wrong option is something a sensible engineer has tried.
- **Spot**: a system that looks fine; the reader clicks the parts that would hurt. `targets` covers every node worth clicking, right and wrong, with a reason for each.
- **Drill**: arithmetic with fresh numbers each round. `within` is the accepted factor.
- **Quiz**: 6 questions, 3–4 options of similar length, the reason, and where to read about it.
- **Blueprint**: one product at six sizes. Each size adds only what that size needs and says what to leave out for now. Keep node ids and positions stable across stages.
- **Cheatsheet**: the short version for someone who has done the lessons. Every card links back with `see: ["lesson/step"]`.
