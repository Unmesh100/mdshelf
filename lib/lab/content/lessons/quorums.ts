import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

/** Writes come in from the left, reads from the right, the three copies stand in between. */
const one = scene({
  nodes: {
    save: { kind: "server", at: [0, 0], label: "Saving", sub: "for Ines" },
    n1: { kind: "db", at: [1.5, -1.2], label: "Copy 1", sub: "4 ms", tag: { text: "tent, stove", tone: "good" } },
    n2: { kind: "db", at: [1.5, 0], label: "Copy 2", sub: "7 ms", tag: { text: "tent", tone: "bad" } },
    n3: { kind: "db", at: [1.5, 1.2], label: "Copy 3", sub: "30 ms", tag: { text: "tent", tone: "bad" } },
    load: { kind: "server", at: [3, 0], label: "Loading", sub: "for Tomas" },
  },
  links: ["save > n1", "save ~> n2,n3", "load <> n2"],
  flows: ["write+res 0.8: save > n1", "event 0.35: save > n2|n3", "req+res 0.8: load > n2"],
});

const all = vary(one, {
  nodes: {
    n1: { tag: undefined },
    n2: { tag: undefined },
    n3: { state: "down", tag: { text: "getting a new disk", tone: "bad" } },
  },
  links: ["save > n1,n2", "save x> n3", "load <> n2"],
  flows: ["write+res 1.2: save > n1|n2", "bad 0.6: save > n3", "req+res 0.8: load > n2"],
  note: { title: "Wait for all three", rows: [["copy 1", "yes, 4 ms"], ["copy 2", "yes, 7 ms"], ["copy 3", "no answer"], "so the save fails"] },
});

const overlap = vary(one, {
  nodes: {
    n1: { tag: undefined },
    n2: { tag: { text: "in both groups", tone: "good" } },
    n3: { tag: undefined },
  },
  links: ["save > n1,n2", "save ~> n3", "load <> n2,n3"],
  flows: ["write+res 1.6: save > n1|n2", "event 0.25: save > n3", "req+res 1.6: load > n2|n3"],
  note: { title: "Three copies", rows: [["N = 3", "copies"], ["W = 2", "answers to save"], ["R = 2", "answers to load"], ["2 + 2 > 3", "they overlap"]] },
});

const newer = vary(overlap, {
  nodes: {
    save: { state: "off", sub: "done" },
    n1: { tag: "v8  tent, stove" },
    n2: { tag: { text: "v8  tent, stove", tone: "good" } },
    n3: { tag: { text: "v7  tent", tone: "warn" } },
  },
  unlink: ["save > n1", "save > n2", "save > n3"],
  links: ["load > n3 | repair"],
  flows: ["req+res 1: load > n2", "req+res 0.6: load > n3", "write 0.5: load > n3"],
  note: { title: "Reading with R = 2", rows: ["1  ask copies 2 and 3", "2  v8 beats v7", "3  answer with v8", "4  send v8 to copy 3"] },
});

const dials = vary(one, {
  nodes: {
    save: { sub: "W = 1" },
    n1: { tag: undefined },
    n2: { tag: undefined },
    n3: { tag: undefined },
    load: { sub: "R = 3" },
  },
  links: ["save > n1", "save ~> n2,n3", "load <> n1,n2,n3"],
  flows: ["write+res 1.4: save > n1", "event 0.4: save > n2|n3", "req+res 2.1: load > n1|n2|n3"],
  note: {
    title: "Waiting to save / to load",
    rows: [["W=3 R=1", "30 ms / 4 ms"], ["W=2 R=2", " 7 ms / 7 ms"], ["W=1 R=3", " 4 ms / 30 ms"], ["W=1 R=1", " 4 ms / 4 ms, stale"]],
  },
});

const cut = vary(overlap, {
  nodes: {
    save: { sub: "hall A" },
    n1: { at: [1.5, -2.8], sub: "hall A", tag: { text: "1 answer, needs 2", tone: "bad" } },
    spare: { kind: "db", at: [1.5, -1.6], label: "Node 4", tone: "ochre", state: "off", sub: "hall A, other lists" },
    n2: { sub: "hall B", tag: undefined },
    n3: { sub: "hall B" },
    load: { sub: "hall B, for Tomas" },
  },
  links: ["save > n1 @z", "save x> n2,n3"],
  flows: ["write+res 0.8: save > n1", "bad 1.2: save > n2|n3", "req+res 1.4: load > n2|n3"],
});

const sloppy = vary(cut, {
  nodes: {
    n1: { tag: { text: "v9", tone: "good" } },
    spare: { state: undefined, sub: "hall A, standing in", tag: { text: "v9, for copy 2", tone: "warn" } },
    n2: { sub: "hall B, still v8" },
  },
  links: ["save > spare", "spare ~> n2 | hand over"],
  flows: ["write+res 1.6: save > n1|spare", "bad 0.6: save > n2|n3", "event 0.4: spare > n2", "req+res 0.8: load > n2|n3"],
});

const conflict = scene({
  nodes: {
    ines: { kind: "phone", at: [0, 0], label: "Ines", sub: "adds “lamp”" },
    n1: { kind: "db", at: [1.3, -0.9], label: "Copy 1", tag: { text: "tent, stove, lamp", tone: "warn" } },
    n2: { kind: "db", at: [1.8, 0.9], label: "Copy 2", tag: { text: "tent, stove, map", tone: "warn" } },
    tomas: { kind: "phone", at: [0.5, 1.8], label: "Tomas", sub: "adds “map”" },
  },
  links: ["ines > n1", "tomas > n2", "n1 x> n2 | cut off"],
  flows: ["write 0.8: ines > n1", "write 0.8: tomas > n2"],
  note: { title: "By the clock", rows: [["10:04:01", "Ines, lamp"], ["10:04:02", "Tomas, map"], "keep the later one?", "the lamp is gone"] },
});

const clocks = vary(conflict, {
  nodes: {
    ines: { sub: undefined },
    tomas: { sub: undefined },
    n1: { tag: { text: "{1: 5, 2: 3}  lamp", tone: "warn" } },
    n2: { tag: { text: "{1: 4, 2: 4}  map", tone: "warn" } },
    app: { kind: "server", at: [3, -0.3], label: "Loading", sub: "merges the two", tag: { text: "{1: 6, 2: 4}  lamp, map", tone: "good" } },
  },
  unlink: ["n1 > n2"],
  links: ["app <> n1", "app <> n2"],
  flows: ["req+res 0.9: app > n1", "req+res 0.9: app > n2"],
});

const between = scene({
  nodes: {
    save: { kind: "server", at: [0, 0], label: "Saving", sub: "still running" },
    n1: { kind: "db", at: [1.5, -1.2], label: "Copy 1", tag: { text: "v9", tone: "good" } },
    n2: { kind: "db", at: [1.5, 0], label: "Copy 2", tag: "v8" },
    n3: { kind: "db", at: [1.5, 1.2], label: "Copy 3", tag: "v8" },
    first: { kind: "server", at: [3, -0.7], label: "First reader", sub: "sees v9" },
    second: { kind: "server", at: [3, 0.7], label: "Second reader", sub: "sees v8, a bit later" },
  },
  links: ["save > n1", "save ~> n2,n3", "first <> n1,n2", "second <> n2,n3"],
  flows: ["write+res 0.6: save > n1", "slow 0.4: save > n2|n3", "req+res 1.2: first > n1|n2", "req+res 1.2: second > n2|n3"],
});

const finished = vary(overlap, {
  nodes: {
    n2: { tag: { text: "in both groups", tone: "good" } },
    spare: { kind: "db", at: [1.5, 2.4], label: "Node 4", tone: "ochre", state: "off", sub: "steps in if needed" },
  },
  links: ["save .. spare @y"],
});

export const quorums: Lesson = {
  id: "quorums",
  title: "Quorums",
  summary: "Keep several copies without waiting for all of them, and still find the newest one.",
  minutes: 12,
  level: "advanced",
  reads: ["systems-at-scale/06-splitting-and-copying"],
  metrics: [
    { key: "save", label: "Wait to save", unit: "ms", warn: 15, bad: 25 },
    { key: "load", label: "Wait to load", unit: "ms", warn: 15, bad: 25 },
    { key: "stale", label: "Stale reads", unit: "%", warn: 1, bad: 2 },
    { key: "spare", label: "Copies it can lose", warn: 0.5, bad: 0 },
  ],
  goals: [
    { text: "Choose W and R so that reads meet writes", step: 3 },
    { text: "Tell a new copy from an old one, and repair it", step: 4 },
    { text: "Decide what happens when copies can’t be reached", step: 7 },
    { text: "Merge two edits that never saw each other", step: 9 },
    { text: "Know what a quorum does not promise", step: 10 },
  ],
  steps: [
    {
      title: "The stove that was there a second ago",
      short: "A stale copy",
      kind: "problem",
      body: [
        "Ines and Tomas share a packing list for a camping trip. The app keeps every list on three machines, so that no disk failure can lose one. To save, it waits for **one** copy to answer and sends the change to the other two in its own time.",
        "Ines adds a stove. A moment later Tomas opens the list, his request goes to copy 2, and there is no stove. About 3% of reads are like this, so he buys a second one.",
      ],
      metrics: { save: 4, load: 4, stale: 3, spare: 2 },
      scene: one,
    },
    {
      title: "Wait for all of them?",
      short: "Wait for all",
      kind: "tradeoff",
      body: [
        "The obvious cure is to call a save finished only when all three copies have it. After that any copy will do for reading, and nothing is ever stale.",
        "But every save is now as slow as the slowest copy, 30 ms instead of 4. Worse, when copy 3 is down for a new disk, **no list can be saved at all**. Three machines were meant to survive the loss of one. For writes, this arrangement survives the loss of none.",
      ],
      metrics: { save: 30, load: 4, stale: 0, spare: 0 },
      scene: all,
    },
    {
      title: "Two of three is enough",
      short: "Overlap",
      kind: "idea",
      body: [
        "Wait for two copies when saving, and ask two when loading. Any two groups of two, picked from three, share at least one member. So every read reaches **at least one copy that has the latest save**.",
        "Such a group is a [[quorum]]. With `N` copies, `W` answers to a write and `R` to a read, the rule is `W + R > N`. One copy may now be slow, or gone, without anybody noticing.",
      ],
      changed: ["~ A save waits for 2 answers", "~ A load compares 2 answers"],
      metrics: { save: 7, load: 7, stale: 0, spare: 1 },
      scene: overlap,
    },
    {
      title: "Which answer is the new one?",
      short: "Versions",
      kind: "detail",
      body: [
        "Tomas’s read reaches copy 2, which has the stove, and copy 3, which doesn’t. They disagree, so something must say who is right. Every save carries a **version number**, and the higher one wins.",
        "The reader has also learned that copy 3 is behind, so it sends it the newer version on the way out. That is [[read repair]].",
      ],
      aside: { kind: "tip", text: "Lists nobody opens are never repaired this way. A background job compares copies and fixes them, often with hash trees (Merkle trees), so that it only sends the parts that differ." },
      changed: ["+ A version on every save", "+ Readers bring old copies up to date"],
      metrics: { save: 7, load: 7, stale: 0, spare: 1 },
      scene: newer,
    },
    {
      title: "Three numbers to tune",
      short: "Tuning",
      kind: "tradeoff",
      body: [
        "You wait for the slowest answer you ask for. Moving `W` and `R` moves that wait between saving and loading. A step counter that writes all day and is read once an evening might choose `W = 1`, `R = 3`. A settings page would choose the opposite.",
        "Keep `W + R` above `N` and reads overlap writes. Go below it on purpose, with `W = 1`, `R = 1`, when speed matters and an old answer does no harm, like a view count.",
      ],
      aside: { kind: "careful", text: "W = 1 is fast because only one disk has the change when you say “saved”. If that disk dies in the next few milliseconds, the change goes with it." },
      metrics: { save: 4, load: 30, stale: 0, spare: 0 },
      scene: dials,
    },
    {
      title: "The cable between two halls",
      short: "Cut off",
      kind: "problem",
      body: [
        "A digger cuts the cable between two data halls. Ines’s app server can reach copy 1 only. One answer, and it needs two. All the machines are healthy; they can’t talk to each other. This is a [[network partition]].",
        "There are two honest choices. Refuse her save, and the list stays **consistent**. Accept it on one copy, and the app stays **available** but Tomas won’t see it. While the cable is cut you can’t have both, which is what the [[CAP theorem]] says.",
      ],
      metrics: { save: "fails", load: 7, stale: 0, spare: "–" },
      scene: cut,
    },
    {
      title: "Leave it with a neighbour",
      short: "Hints",
      kind: "build",
      body: [
        "For a packing list, refusing is the worse choice. So the app takes its second answer from a machine in the same hall that normally has nothing to do with this list. Node 4 stores the change with a note: “this belongs to copy 2”.",
        "When the cable is mended, node 4 hands the change over and forgets it. Counting stand-ins makes this a [[sloppy quorum]], and the note is a [[hinted handoff]].",
      ],
      aside: { kind: "careful", text: "The overlap is gone while stand-ins are in use. A reader asking copies 2 and 3 meets nobody who has the new version, however large W + R is." },
      changed: ["+ Any healthy node may stand in for a missing copy", "~ Saves keep working, reads may be stale"],
      metrics: { save: 7, load: 7, stale: 2, spare: 2 },
      scene: sloppy,
    },
    {
      title: "Two edits, and neither is newer",
      short: "Conflict",
      kind: "problem",
      body: [
        "While the halls are cut off, Ines adds a lamp on one side and Tomas adds a map on the other. Both start from the same list, and both saves succeed. When the cable is mended there are two lists, and neither includes the other’s change.",
        "The easy rule is [[last write wins]]: compare the clock times, keep the later one. Tomas was a second later, so **the lamp disappears** without an error anywhere. And clocks on two machines rarely agree to the millisecond.",
      ],
      aside: { kind: "tip", text: "Last write wins is still the default in several databases, often field by field. It is fine wherever losing one of two simultaneous edits does no harm." },
      metrics: { save: 7, load: 7, stale: 2, spare: 2 },
      scene: conflict,
    },
    {
      title: "Count changes, not seconds",
      short: "Vector clocks",
      kind: "detail",
      body: [
        "A [[vector clock]] stores one counter per copy. A save handled by copy 1 raises counter 1. If every counter in one version is at least as high as in the other, it is newer. Here `{1: 5, 2: 3}` and `{1: 4, 2: 4}` each lead somewhere, so they are a **conflict**.",
        "The database keeps both and gives both to the next reader. The app knows what a packing list is: it takes everything from both, and saves the result with counters that cover both.",
      ],
      aside: { kind: "careful", text: "Taking everything from both brings back items that one side had deleted. Record a deletion as a change of its own, called a tombstone." },
      metrics: { save: 7, load: 7, stale: 0, spare: 1 },
      scene: clocks,
    },
    {
      title: "What overlap does not promise",
      short: "Fine print",
      kind: "detail",
      body: [
        "Look closely at a save in progress. Version 9 has reached copy 1 and is on its way to the others. The first reader asks copies 1 and 2 and sees v9. The second, **slightly later**, asks 2 and 3 and sees v8. Time appears to run backwards.",
        "A save that fails halfway is no better: it reported an error, yet one copy has it. For claiming a user name or holding a lock, where there must be one agreed order, you need [[consensus]].",
      ],
      metrics: { save: 7, load: 7, stale: 0.1, spare: 1 },
      scene: between,
    },
    {
      title: "Quorums, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Write to `W` copies, read from `R`, and keep `W + R > N` so that the two groups meet. Two of three is the usual start: quick, and it can lose a machine.",
        "Versions tell the reader which answer is new. When copies can’t be reached, choose between refusing and accepting, and if you accept, have a way to merge what comes back.",
      ],
      aside: { kind: "key", text: "Decide per kind of data. A packing list can be merged. A bank balance can’t, so it should refuse." },
      metrics: { save: 7, load: 7, stale: 0, spare: 1 },
      scene: finished,
    },
  ],
};
