import { scene, vary } from "../scene";
import type { Scene } from "../types";

/** The landing page's diagram: one product growing up, five frames, on a loop. */

const one = scene({
  nodes: {
    readers: { kind: "users", at: [0, 0], count: 3, label: "10 readers" },
    app: { kind: "server", at: [1, 0], label: "One server", load: 12 },
  },
  links: ["readers <> app"],
  flows: ["req+res 0.8: readers > app"],
});
const two = vary(one, {
  nodes: { readers: { count: 6, label: "1,000 readers" }, app: { label: "App server", load: 48 }, db: { kind: "db", at: [2, 0], load: 40 } },
  links: ["app <> db"],
  flows: ["req+res 1.2: readers > app > db"],
});
const three = vary(two, {
  nodes: {
    readers: { count: 9, label: "50,000 readers" },
    lb: { kind: "balancer", at: [1, 0] },
    app: { at: [2, -1], load: 44 },
    app2: { kind: "server", at: [2, 0], load: 46 },
    app3: { kind: "server", at: [2, 1], load: 43 },
    db: { at: [3, 0], load: 82 },
  },
  unlink: ["readers > app", "app > db"],
  links: ["readers <> lb", "lb > app,app2,app3", "app > db", "app2 > db", "app3 > db"],
  flows: ["req+res 2.6: readers > lb > app|app2|app3 > db"],
});
const four = vary(three, {
  nodes: { readers: { count: 12, label: "A million readers" }, cache: { kind: "cache", at: [3, -1], load: 30 }, db: { load: 31 } },
  links: ["app <> cache"],
  flows: ["req+res 2.4: readers > lb > app|app2|app3", "req+res 1.8: app > cache", "req+res 0.8: app2|app3 > db"],
});
const five = vary(four, {
  nodes: {
    readers: { label: "Ten million" },
    cdn: { kind: "cdn", at: [1, -1] },
    queue: { kind: "queue", at: [3, 1], fill: [3, 7] },
    worker: { kind: "worker", at: [4, 1] },
    replica: { kind: "db", at: [4, 0], label: "Replica", tone: "violet" },
  },
  links: ["readers > cdn @y", "app3 > queue", "queue > worker", "db ~> replica"],
  flows: ["req+res 1.8: readers > cdn", "req+res 2: readers > lb > app|app2|app3", "req+res 1.4: app > cache", "write 0.7: app3 > queue > worker", "event 0.8: db > replica"],
});

export const HERO: { caption: string; scene: Scene }[] = [
  { caption: "One server does everything.", scene: one },
  { caption: "The data moves out.", scene: two },
  { caption: "One becomes three.", scene: three },
  { caption: "Popular answers stay in memory.", scene: four },
  { caption: "Slow work waits its turn.", scene: five },
];
