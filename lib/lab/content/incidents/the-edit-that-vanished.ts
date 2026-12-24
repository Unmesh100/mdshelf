import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    owners: { kind: "users", at: [0, 0], count: 6, label: "Cat owners", tag: { text: "“but I changed that”", tone: "bad" } },
    sitters: { kind: "users", at: [0, 1.4], count: 4, label: "Sitters", sub: "evening check-ins" },
    app: { kind: "server", at: [1.2, 0], label: "Sitter site" },
    r1: { kind: "db", at: [2.5, -1.2], label: "Replica 1", sub: "0.7 s behind", load: 45 },
    primary: { kind: "db", at: [2.5, 0], label: "Primary", load: 31 },
    r2: { kind: "db", at: [2.5, 1.2], label: "Replica 2", sub: "0.9 s behind", load: 45 },
  },
  links: ["owners <> app", "sitters > app @x", "app > primary | saves", "app <> r1", "app <> r2", "primary ~> r1", "primary ~> r2"],
  flows: ["write 0.6: owners > app > primary", "write 0.8: sitters > app", "req+bad 0.5: app > r2", "req+res 1: app > r1", "event 0.6: primary > r1", "slow 0.6: primary > r2"],
});

const noStore = vary(start, {
  nodes: {
    owners: { sub: "fetch every page afresh" },
    primary: { tag: { text: "new note", tone: "good" } },
    r1: { tag: { text: "old note", tone: "bad" } },
    r2: { tag: { text: "old note", tone: "bad" } },
  },
  flows: ["write 0.6: owners > app > primary", "req+res 1.4: owners > app", "write 0.6: sitters > app", "req+bad 1.4: app > r1|r2", "slow 0.6: primary > r1", "slow 0.6: primary > r2"],
});

const own = vary(start, {
  nodes: {
    owners: { tag: { text: "see their own change", tone: "good" } },
    primary: { load: 34, tag: { text: "+ whoever just saved", tone: "good" } },
  },
  links: ["app <> primary"],
  flows: ["req+res 0.8: owners > app > primary", "write 0.6: sitters > app", "req+res 1.6: app > r1|r2", "event 0.6: primary > r1", "slow 0.6: primary > r2"],
  note: { title: "Who reads where", rows: [["saved in last 10 s", "primary"], ["everyone else", "a replica"]] },
});

const wait = vary(start, {
  nodes: {
    owners: { tag: { text: "watching a spinner", tone: "warn" } },
    primary: { load: 33, tag: { text: "waits for both copies", tone: "warn" } },
  },
  links: ["app <> primary", "primary <> r1", "primary <> r2"],
  flows: ["write+slow 0.6: owners > app", "write+slow 0.6: app > primary", "write 0.6: sitters > app", "req+res 1: app > r1|r2", "write+res 0.6: primary > r1", "slow+res 0.6: primary > r2"],
  note: { title: "One save, 0.95 seconds", rows: [["on the primary", "0.05 s"], ["on replica 1", "0.75 s"], ["on replica 2", "0.95 s"], "then: “saved”"] },
});

const allPrimary = vary(start, {
  nodes: {
    owners: { tag: { text: "right, but slow", tone: "warn" } },
    r1: { load: 12, state: "off" },
    primary: { load: 97, state: "hot", tag: { text: "back where you were", tone: "bad" } },
    r2: { load: 12, state: "off" },
  },
  links: ["app <> primary", "app .. r1", "app .. r2"],
  flows: ["write+slow 0.6: owners > app", "write 0.6: sitters > app", "slow+res 2.6: app > primary", "event 0.5: primary > r1", "event 0.5: primary > r2"],
});

const third = vary(start, {
  nodes: {
    r1: { load: 34 },
    r2: { label: "Replicas 2 and 3", load: 34, tag: { text: "each repeats every write", tone: "warn" } },
  },
  flows: ["write 0.6: owners > app > primary", "write 0.6: sitters > app", "req+bad 1.4: app > r2|r1|r2", "event 0.6: primary > r1", "slow 1: primary > r2"],
});

export const vanishedEdit: Incident = {
  kind: "incident",
  id: "vanished-edit",
  title: "The edit that vanished",
  blurb: "People press save, and the next page shows what they had before. A minute later their change is there after all.",
  level: "intermediate",
  minutes: 5,
  lesson: "replication",
  brief: [
    "On a cat-sitting site, owners leave a note for the sitter: where the food is, which door sticks. For two weeks they have been writing in to say that changes don’t stay. They press save, and the next page shows the **old note**. A minute later it’s right.",
    "Every change is safe in the primary database. But after **18% of saves** the owner sees the old text, mostly from six to eight, when sitters log their visits. Two weeks ago, with the single database at 97%, the team added two read replicas. In those hours they run up to 0.9 seconds behind.",
  ],
  ask: "How do you make sure people see what they have saved?",
  gauges: [
    { key: "stale", label: "Edits that vanish", unit: "%", warn: 1, bad: 5 },
    { key: "primary", label: "Primary load", unit: "%", warn: 65, bad: 85 },
    { key: "save", label: "Time to save", unit: "ms", warn: 200, bad: 1000 },
    { key: "lag", label: "Slowest replica", unit: "s", warn: 0.5, bad: 1 },
  ],
  start: { scene: start, values: { stale: 18, primary: 31, save: 45, lag: 0.9 } },
  options: [
    {
      text: "Tell browsers never to keep a copy of these pages, so each one is fresh",
      verdict: "bad",
      title: "A fresh page with old text",
      why: [
        "The browser does ask again, every time. The site then builds a new page from a replica that hasn’t received the change yet, so the old note arrives freshly made.",
        "It’s a good first suspicion, and quick to rule out. When a page is out of date, find out **which copy** it was read from. There were three here, and the browser had none of them.",
      ],
      scene: noStore,
      values: { stale: 18, primary: 31, save: 45, lag: 0.9 },
    },
    {
      text: "For ten seconds after someone saves, answer their reads from the primary",
      verdict: "best",
      title: "They see their own change",
      why: [
        "The site keeps the time of your last save in a cookie. While it is recent, your pages come from the one database that certainly has your change. Everybody else goes on reading from the replicas, so the primary gains only three points of load.",
        "The replicas are **as late as before**. A sitter may see a note 0.9 seconds after it was written, and nobody minds. The only person who can notice is the one who wrote it.",
      ],
      scene: own,
      values: { stale: 0, primary: 34, save: 45, lag: 0.9 },
    },
    {
      text: "Make each save wait until both replicas have the change as well",
      verdict: "ok",
      title: "Correct, and everyone waits",
      why: [
        "Nothing vanishes any more, because “saved” now means saved everywhere. The price is on the button: on a busy evening a save takes **950 ms instead of 45**, as slow as the slowest copy.",
        "There’s a sharper edge too. If either replica restarts, no save can finish until it’s back. The replicas were meant to take load off the site, and now it can’t save without them.",
      ],
      scene: wait,
      values: { stale: 0, primary: 33, save: 950, lag: 0.9 },
    },
    {
      text: "Send all reads to the primary, and keep the replicas as spares",
      verdict: "bad",
      title: "Back to where you were in spring",
      why: [
        "One copy can’t disagree with itself, so the old notes are gone. So is the reason for having replicas. All the evening’s reading lands on one machine again, which goes to **97%**, and now every page is slow for everyone.",
        "The idea is right for a few reads: the ones by people who have only now saved something. It’s much too much for all of them.",
      ],
      scene: allPrimary,
      values: { stale: 0, primary: 97, save: 640, lag: 0.9 },
    },
    {
      text: "Add a third replica, so that each has less reading to do and keeps up",
      verdict: "bad",
      title: "One more copy that is late",
      why: [
        "Reading is spread thinner: each replica falls from 45% to 34%. But they aren’t behind because of the reading. They fall behind while they repeat the evening’s check-ins one after another, and the third has to **repeat all of them too**.",
        "Replicas add room for reads. They don’t shorten the time a change needs to arrive.",
      ],
      scene: third,
      values: { stale: 18, primary: 32, save: 45, lag: 0.9 },
    },
  ],
  takeaway: "A replica is always a little late. You don’t have to make it faster for everybody, only to keep the person who just wrote something from reading there.",
  see: "replication/5",
};
