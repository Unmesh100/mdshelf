import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "Poster shop", sub: "3 new jobs a second" },
    queue: { kind: "queue", at: [1.2, 0], label: "Job queue", fill: [11, 12], tag: { text: "9,400 and growing", tone: "bad" } },
    w1: { kind: "worker", at: [2.5, -0.8], label: "6 workers", sub: "busy with panoramas", state: "hot", tag: { text: "attempt 48", tone: "bad" } },
    w2: { kind: "worker", at: [2.5, 0.8], label: "2 workers", sub: "all the other jobs", load: 100 },
    files: { kind: "store", at: [3.8, 0.8], label: "Finished jobs", sub: "2 a second" },
  },
  links: ["app > queue", "queue <> w1", "queue > w2", "w2 > files"],
  flows: ["event 1.5: app > queue", "slow+bad 1.6: queue > w1", "event 1: queue > w2 > files"],
});

const more = vary(start, {
  nodes: {
    queue: { fill: [1, 12], tag: { text: "empty after 22 minutes", tone: "good" } },
    w1: { tag: { text: "attempt 60", tone: "bad" } },
    w2: { label: "10 workers", load: 30 },
    files: { sub: "3 a second" },
  },
  flows: ["event 1.5: app > queue", "slow+bad 1.6: queue > w1", "event 1.5: queue > w2 > files"],
});

const patient = vary(start, {
  nodes: {
    queue: { fill: [12, 12], tag: { text: "20,200 and growing", tone: "bad" } },
    w1: { sub: "2 minutes per attempt", tag: { text: "no closer to finishing", tone: "bad" } },
    w2: { sub: "stuck on panoramas too", state: "hot", load: undefined },
    files: { sub: "nothing new", state: "off" },
  },
  links: ["queue <> w2", "w2 .. files"],
  flows: ["event 1.5: app > queue", "slow+bad 0.8: queue > w1", "slow+bad 0.8: queue > w2"],
});

const noSale = vary(start, {
  nodes: {
    app: { tag: { text: "no new panoramas", tone: "good" } },
    queue: { fill: [12, 12], tag: { text: "13,000 and growing", tone: "bad" } },
    w1: { tag: { text: "the same 60, attempt 60", tone: "bad" } },
  },
});

const lane = vary(start, {
  nodes: {
    queue: { fill: [1, 12], tag: { text: "empty after 52 minutes", tone: "good" } },
    pano: { kind: "queue", at: [1.2, -1.6], label: "Panorama queue", fill: [6, 12] },
    w1: { label: "2 workers", tag: { text: "attempt 52", tone: "bad" } },
    w2: { label: "6 workers", load: 50 },
    files: { sub: "3 a second" },
  },
  unlink: ["queue > w1"],
  links: ["app > pano @y", "pano <> w1"],
  flows: ["event 1.5: app > queue", "slow+bad 1: pano > w1", "event 1.5: queue > w2 > files"],
});

const aside = vary(start, {
  nodes: {
    queue: { fill: [1, 12], tag: { text: "empty after 31 minutes", tone: "good" } },
    w1: { state: undefined, sub: undefined, tag: undefined, load: 38 },
    w2: { sub: undefined, load: 38 },
    files: { sub: "3 a second" },
    dead: { kind: "queue", at: [2.5, -2.2], label: "Set aside", tone: "red", fill: [3, 12], sub: "60 jobs, none lost" },
    oncall: { kind: "users", at: [3.8, -2.2], count: 1, label: "Someone looks" },
  },
  links: ["queue > w1", "w1 > files @x", "w1 ~> dead", "dead ~> oncall"],
  flows: ["event 1.5: app > queue", "event 1.5: queue > w1|w2", "event 1.5: w1|w2 > files", "bad 0.2: w1 > dead", "ping 0.4: dead > oncall"],
});

export const backlog: Incident = {
  kind: "incident",
  id: "backlog",
  title: "The backlog",
  blurb: "The morning rush ended an hour ago, eight workers are flat out, and the queue is still getting longer.",
  level: "intermediate",
  minutes: 5,
  lesson: "queues",
  brief: [
    "A shop prints posters from people’s own photos. This morning’s offer brought a rush of orders, and by noon it was over. At one o’clock the queue of jobs is **still growing**: 9,400 are waiting, with 60 more every minute. Somebody ordering now waits over an hour for a confirmation.",
    "Jobs arrive at three a second and take a second each, so eight workers should be plenty. But 60 `panorama` jobs fail every time. Each holds a worker for 30 seconds, is stopped, and is tried again every five minutes. Three quarters of all worker time goes into them.",
  ],
  ask: "What do you do first? Each choice shows the shop an hour later.",
  gauges: [
    { key: "waiting", label: "Jobs waiting", warn: 1000, bad: 5000 },
    { key: "wait", label: "Wait for a new job", unit: "min", warn: 5, bad: 30 },
    { key: "wasted", label: "Time on failures", unit: "%", warn: 10, bad: 40 },
  ],
  start: { scene: start, values: { waiting: 9400, wait: 78, wasted: 75 } },
  options: [
    {
      text: "Start eight more workers, so that sixteen of them share the pile",
      verdict: "ok",
      title: "The pile goes, the leak stays",
      why: [
        "Ten workers are now free for ordinary jobs. They finish ten a second against three coming in, and the queue is empty after 22 minutes. If customers are waiting, that is worth doing.",
        "The other six go on failing, and you’re paying for them. Every ten panoramas somebody orders **take one more worker out of service**, and the first 60 customers still have no poster.",
      ],
      scene: more,
      values: { waiting: 60, wait: 0, wasted: 38 },
    },
    {
      text: "Give each job two minutes instead of 30 seconds before it’s stopped",
      verdict: "bad",
      title: "Four times as long to fail",
      why: [
        "The panorama jobs aren’t slow. The image library gets stuck on very wide pictures and never finishes, however long you let it. Each attempt now holds a worker for two minutes instead of half a minute.",
        "Sixty jobs at two minutes each, every five minutes, is work for 24 workers. You have eight, so **all of them are stuck** and nothing else is done at all.",
      ],
      scene: patient,
      values: { waiting: 20200, wait: "no end", wasted: 100 },
    },
    {
      text: "Take panoramas off the site until someone has looked into it",
      verdict: "bad",
      title: "The trouble is already inside",
      why: [
        "No new panoramas come in, which is sensible. But the 60 that do the damage were ordered this morning. They stay in the queue, and nothing in it knows when to give up, so they come round every five minutes as before.",
        "Six workers stay busy failing, and two can’t keep up with three jobs a second. An hour later the queue is **3,600 longer**.",
      ],
      scene: noSale,
      values: { waiting: 13000, wait: 108, wasted: 75 },
    },
    {
      text: "Move panorama jobs to a queue of their own, with two of the workers",
      verdict: "ok",
      title: "The fire has a wall around it",
      why: [
        "Six workers are left for everything else, twice as many as three jobs a second need. The pile is gone in 52 minutes, and a stuck panorama can no longer hold up a confirmation. Separate lanes for different work are a good habit.",
        "Inside its lane the problem goes on. Two workers retry the same 60 jobs **for ever**, and nobody has been told.",
      ],
      scene: lane,
      values: { waiting: 60, wait: 0, wasted: 25 },
    },
    {
      text: "Allow five attempts, then put the job in a separate queue and alert someone",
      verdict: "best",
      title: "Sixty jobs step out of the way",
      why: [
        "All 60 have used up their five attempts, so within minutes they are out of the way and eight workers do useful work. They finish eight jobs a second against three coming in: the pile is gone in **half an hour**.",
        "The panoramas aren’t lost. Someone gets the alert, reads the error, finds that the library hangs on photos wider than 30,000 pixels, updates it, and puts the 60 jobs back. Tomorrow’s hopeless job will take the same way out by itself.",
      ],
      scene: aside,
      values: { waiting: 2, wait: 0, wasted: 1 },
    },
  ],
  takeaway: "A queue that grows after the rush is over means the workers are busy with something else. Look at what they are doing before you add more, and never let a job retry for ever.",
  see: "queues/7",
};
