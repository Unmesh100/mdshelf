import { scene, vary } from "../../scene";
import type { Lesson, Scene, SceneNode, SceneNote } from "../../types";

const two = scene({
  nodes: {
    west: { kind: "users", at: [0, 0], count: 5, label: "Bidders, west" },
    ash: { kind: "server", at: [1, 0], label: "Ash", sub: "“I run lot 312”", icon: "flag", tone: "orange", tag: { text: "Ines, €4,100", tone: "bad" } },
    birch: { kind: "server", at: [2.1, -1.1], label: "Birch", sub: "“I run lot 312”", icon: "flag", tone: "orange", tag: { text: "Omar, €3,900", tone: "bad" } },
    east: { kind: "users", at: [2.1, -2.1], count: 5, label: "Bidders, east" },
  },
  links: ["west <> ash", "east <> birch", "ash .. birch"],
  flows: ["write+res 1: west > ash", "write+res 1: east > birch"],
});

const silence = vary(two, {
  nodes: {
    west: { count: 9, label: "Bidders" },
    east: null,
    ash: { sub: "says nothing", tone: undefined, icon: undefined, state: "off", tag: { text: "last heard 40 s ago", tone: "warn" } },
    birch: { sub: "the spare", tone: undefined, icon: undefined, tag: { text: "should I take over?", tone: "warn" } },
  },
  links: ["birch x> ash"],
  flows: ["bad 0.8: west > ash !", "ping 0.7: birch > ash !"],
  note: { title: "Silence could mean", rows: ["Ash has crashed", "Ash is busy for a while", "Ash’s cable is cut", "my own cable is cut"] },
});

/** Five peers in a circle, with links from whoever leads. */
const SEATS: Record<string, SceneNode> = {
  ash: { kind: "server", at: [0, 0], label: "Ash" },
  birch: { kind: "server", at: [1.7, -0.5], label: "Birch" },
  cedar: { kind: "server", at: [2, 1], label: "Cedar" },
  elm: { kind: "server", at: [0.8, 2], label: "Elm" },
  fir: { kind: "server", at: [-0.5, 1.5], label: "Fir" },
};
const leads = (term: number): Partial<SceneNode> => ({ icon: "flag", tone: "orange", sub: `leader, term ${term}` });

function council(changes: Record<string, Partial<SceneNode>>, links: string[], flows: string[], note?: SceneNote): Scene {
  return vary(scene({ nodes: SEATS }), { nodes: changes, links, flows, note });
}

const overlap = council(
  {
    ash: { tone: "green", tag: { text: "vote for me?", tone: "plain" } },
    birch: { tone: "green", sub: "votes Ash" },
    cedar: { tone: "green", sub: "votes Ash", tag: { text: "one vote, already given", tone: "good" } },
    elm: { tone: "violet", sub: "votes Fir" },
    fir: { tone: "violet", tag: { text: "vote for me?", tone: "plain" } },
  },
  ["ash <> birch", "ash <> cedar", "fir <> elm", "fir x> cedar @x"],
  ["req+res 0.8: ash > birch|cedar", "req+res 0.5: fir > elm", "bad 0.5: fir > cedar !"],
  { title: "Votes, five servers", rows: [{ label: "Ash", value: 60, text: "3", tone: "good" }, { label: "Fir", value: 40, text: "2", tone: "bad" }, ["needed", "3"]] },
);

const reign = council(
  { ash: leads(7), birch: { sub: "follower" }, cedar: { sub: "follower" }, elm: { sub: "follower" }, fir: { sub: "follower" } },
  ["ash > birch,cedar,elm,fir"],
  ["ping 2.4: ash > birch|cedar|elm|fir"],
);

const election = council(
  {
    ash: { state: "down", sub: "was leader, term 7" },
    birch: { sub: "term 8, has 3 votes", tone: "orange" },
    cedar: { sub: "votes Birch" },
    elm: { sub: "votes Birch" },
    fir: { sub: "hasn’t heard yet" },
  },
  ["birch <> cedar", "birch <> elm", "birch > fir"],
  ["req+res 1: birch > cedar|elm", "req 0.4: birch > fir"],
  {
    title: "Patience, picked at random",
    rows: [
      { label: "Birch", value: 53, text: "160 ms", tone: "good" },
      { label: "Fir", value: 70, text: "210 ms" },
      { label: "Elm, Cedar", value: 92, text: "later" },
    ],
  },
);

const written = council(
  {
    bids: { kind: "users", at: [1.7, -1.7], count: 7, label: "Bidders" },
    ash: { sub: "back, catching up" },
    birch: leads(8),
    cedar: { sub: "has bid 44" },
    elm: { sub: "has bid 44" },
    fir: { sub: "one behind" },
  },
  ["bids <> birch", "birch > ash,cedar,elm,fir"],
  ["write+res 0.9: bids > birch", "event+res 1.8: birch > cedar|elm|fir|ash"],
  {
    title: "Bids each server has",
    rows: [["Birch", "41 42 43 44"], ["Cedar", "41 42 43 44"], ["Elm", "41 42 43 44"], ["Fir", "41 42 43"], ["Ash", "41 42"]],
  },
);

const refuse = council(
  {
    birch: { state: "down", sub: "crashed" },
    ash: { sub: "candidate, term 9", tone: "orange", tag: { text: "my log ends at 42", tone: "bad" } },
    cedar: { sub: "refuses", tag: { text: "mine ends at 44", tone: "good" } },
    elm: { sub: "refuses", tag: { text: "mine ends at 44", tone: "good" } },
    fir: { sub: "refuses", tag: { text: "mine ends at 43", tone: "good" } },
  },
  ["ash x> cedar,elm,fir"],
  ["bad 1.4: ash > cedar|elm|fir !"],
  { title: "I vote for you if", rows: ["your term is newer than mine", "I haven’t voted this term", "your log is as new as mine"] },
);

const cut = council(
  {
    small: { kind: "zone", at: [1.9, 0.25], size: [1.15, 2.5], label: "2 of 5", tone: "red" },
    large: { kind: "zone", at: [0.17, 1], size: [2.1, 2.9], label: "3 of 5", tone: "green" },
    cedar: { ...leads(10), tag: { text: "can’t save anything", tone: "bad" } },
    birch: { sub: "follows Cedar" },
    elm: { ...leads(11), tag: { text: "3 copies: saved", tone: "good" } },
    ash: {},
    fir: {},
  },
  ["cedar > birch", "elm > fir", "elm > ash", "cedar x> elm"],
  ["event+res 0.6: cedar > birch", "event+res 1.2: elm > fir|ash", "bad 0.4: cedar > elm !"],
);

const token = council(
  {
    books: { kind: "db", at: [2, 2.25], label: "Invoices", sub: "highest term seen: 11" },
    cedar: { sub: "still thinks term 10", icon: "flag", tone: "orange", tag: { text: "awake after 12 s", tone: "warn" } },
    birch: { sub: "follows Elm" },
    elm: { ...leads(11) },
    ash: { sub: "follows Elm" },
    fir: { sub: "follows Elm" },
  },
  ["cedar x> books | sold, term 10", "elm > books", "elm > ash,fir", "elm > birch @z"],
  ["bad 0.6: cedar > books !", "write 0.6: elm > books", "ping 1.2: elm > ash|birch|fir"],
);

const spread = council(
  {
    za: { kind: "zone", at: [-0.25, 0.77], size: [1.25, 2.35], label: "Zone A", tone: "blue" },
    zb: { kind: "zone", at: [1.88, 0.25], size: [1.1, 2.4], label: "Zone B", tone: "violet" },
    zc: { kind: "zone", at: [0.84, 2.05], size: [0.8, 0.95], label: "C", tone: "ochre" },
    elm: leads(11),
  },
  ["elm > ash,cedar,fir", "elm > birch @z"],
  ["event+res 1.8: elm > ash|birch|cedar|fir"],
  {
    title: "How many can you lose?",
    rows: [
      { label: "3 servers", value: 33, text: "1", tone: "warn" },
      { label: "4 servers", value: 33, text: "1", tone: "warn" },
      { label: "5 servers", value: 67, text: "2", tone: "good" },
      { label: "7 servers", value: 100, text: "3", tone: "good" },
    ],
  },
);

const borrowed = scene({
  nodes: {
    bids: { kind: "users", at: [0, 0], count: 9, label: "Bidders" },
    a1: { kind: "server", at: [1, -1], label: "Auction 1", tag: { text: "holds lot 312", tone: "good" } },
    a2: { kind: "server", at: [1, 0], label: "Auction 2", tag: { text: "holds lot 313", tone: "good" } },
    a3: { kind: "server", at: [1, 1], label: "Auction 3", sub: "ready to take over", state: "off" },
    keeper: { kind: "lock", at: [2.4, -0.4], label: "Coordinator", sub: "five servers inside" },
  },
  links: ["bids <> a1,a2", "a1 <> keeper", "a2 <> keeper", "a3 ~> keeper | anything free?"],
  flows: ["write+res 2: bids > a1|a2", "ping+ping 0.7: a1|a2|a3 > keeper"],
  note: { title: "What the coordinator holds", rows: [["lot 312", "Auction 1, 8 s"], ["lot 313", "Auction 2, 5 s"], "and nothing about bids"] },
});

const settled = council(
  {
    bids: { kind: "users", at: [1.7, -1.7], count: 7, label: "Bidders" },
    birch: leads(12),
    ash: { sub: "follower" },
    cedar: { sub: "follower" },
    elm: { sub: "follower" },
    fir: { sub: "follower" },
  },
  ["bids <> birch", "birch > ash,cedar,elm,fir"],
  ["write+res 0.9: bids > birch", "event+res 1.8: birch > cedar|elm|fir|ash"],
);

export const consensus: Lesson = {
  id: "consensus",
  title: "Agreeing on a leader",
  summary: "How a handful of servers choose one to be in charge, and keep their promises when some of them vanish.",
  minutes: 13,
  level: "advanced",
  metrics: [
    { key: "leaders", label: "Can close a sale", warn: 1.5, bad: 2 },
    { key: "term", label: "Term" },
    { key: "save", label: "To save a bid", unit: "ms" },
    { key: "spare", label: "Servers to spare", warn: 1, bad: 0 },
  ],
  goals: [
    { text: "See why two machines can’t settle who is in charge", step: 2 },
    { text: "Use a majority so that there is never a second winner", step: 3 },
    { text: "Follow an election, and a write, from start to finish", step: 6 },
    { text: "Work out what each side of a network split may do", step: 8 },
    { text: "Decide how many servers to run, and whether to run any", step: 11 },
  ],
  steps: [
    {
      title: "One painting, sold twice",
      short: "Two leaders",
      kind: "problem",
      body: [
        "An auction house takes bids online. Every bid for a lot goes through one server, because someone has to decide which came first. Tonight that server is Ash, with Birch as its spare.",
        "At 21:04 Ash goes quiet, so Birch takes over. But Ash had only paused. Now there are **two auctioneers**, each with half the room, and lot 312 is sold to Ines and to Omar.",
      ],
      metrics: { leaders: 2, term: "–", save: 1, spare: 0 },
      scene: two,
    },
    {
      title: "Silence doesn’t say why",
      short: "Silence",
      kind: "idea",
      body: [
        "Put yourself in Birch’s place. Ash has not answered for 40 seconds. Has it crashed, is it busy, or is a cable cut? From here they look **exactly the same**.",
        "If Birch always takes over, there will sometimes be two auctioneers. If it never does, there will sometimes be none. Waiting longer makes the mistake rarer. It can’t rule it out, and neither can a cleverer check: two machines have nobody to settle the argument.",
      ],
      metrics: { leaders: "none", term: "–", save: "–", spare: 0 },
      scene: silence,
    },
    {
      title: "More than half can only happen once",
      short: "Majority",
      kind: "idea",
      body: [
        "Use five servers and require **three votes** to be in charge. Each server has one vote per round. Two different groups of three, out of five, always have at least one member in common, and that member votes only once.",
        "So a second winner is impossible. Nobody has to know whether the missing ones are dead or merely unreachable. This rule, a [[majority quorum]], is what every step from here on leans on.",
      ],
      changed: ["+ Three more servers", "~ Being in charge now takes 3 votes out of 5"],
      metrics: { leaders: 1, term: "–", save: "–", spare: 2 },
      scene: overlap,
    },
    {
      title: "One leads, and keeps saying so",
      short: "Heartbeats",
      kind: "build",
      body: [
        "The winner becomes the leader and the others follow. Every 50 ms it sends each of them a short [[heartbeat]]: I am still here.",
        "Each reign has a number, its [[term]], which only goes up. Every message carries it. A server that hears a **higher** term than its own accepts that times have changed; one that hears a lower term ignores the message. It is a clock that counts elections instead of seconds.",
      ],
      changed: ["+ A leader, for term 7", "+ Heartbeats every 50 ms"],
      aside: { kind: "tip", text: "What follows is close to the algorithm called Raft. Paxos, which is older, rests on the same majority rule and arranges the messages differently." },
      metrics: { leaders: 1, term: 7, save: "–", spare: 2 },
      scene: reign,
    },
    {
      title: "The heartbeats stop",
      short: "Election",
      kind: "detail",
      body: [
        "Ash crashes. Each follower has been given a random amount of patience between 150 and 300 ms. Birch runs out first, so it raises the term to 8, votes for itself and asks the rest. With Cedar and Elm it has three. This is a [[leader election]].",
        "The randomness matters. If two servers stood at the same instant, the votes could split and nobody would reach three. They would wait, again for a random time, and try in term 9.",
      ],
      metrics: { leaders: "none", term: 8, save: "–", spare: 1 },
      scene: election,
    },
    {
      title: "Write it down in three places first",
      short: "Shared log",
      kind: "build",
      body: [
        "Choosing a leader is half of it. Its decisions must outlive it too. When bid 44 arrives, Birch adds it to its log and sends it to the others. Once **three of the five** have it on disk, Birch tells the bidder “accepted”. The bid is now [[committed]].",
        "This is [[log replication]]. Birch waits for the two quickest followers and no longer, so a slow server doesn’t hold up the sale.",
      ],
      changed: ["+ An ordered log of bids on every server", "~ “Accepted” now means saved on three"],
      metrics: { leaders: 1, term: 8, save: 4, spare: 2 },
      scene: written,
    },
    {
      title: "Not everyone may lead",
      short: "Who may lead",
      kind: "detail",
      body: [
        "Birch crashes, and Ash stands for election. It was away for a while, and its log ends at bid 42. If it won, bids 43 and 44 would vanish, although two bidders have been told they were accepted.",
        "So servers refuse any candidate whose log is **behind their own**. Bid 44 is on three servers and winning takes three votes, so at least one voter always has it. Ash loses. Cedar, which has everything, stands next and wins term 10.",
      ],
      metrics: { leaders: "none", term: 9, save: "–", spare: 1 },
      scene: refuse,
    },
    {
      title: "The network splits down the middle",
      short: "Partition",
      kind: "problem",
      body: [
        "A switch fails. Cedar, the leader, can reach only Birch. On the other side three servers stop hearing it and elect Elm for term 11. This is a [[network partition]], and for now two servers call themselves leader.",
        "No painting is sold twice, though. Cedar still takes bids, but it gets **two copies** at most, so it can never say “accepted”. When the switch is replaced it hears term 11, steps down and drops what it couldn’t save.",
      ],
      aside: { kind: "careful", text: "The smaller side stops working on purpose. Bidders who can reach only Cedar see errors until the split is over. That is the price of never being wrong." },
      metrics: { leaders: 1, term: 11, save: 4, spare: 0 },
      scene: cut,
    },
    {
      title: "An old leader who hasn’t heard",
      short: "Leases, tokens",
      kind: "detail",
      body: [
        "Cedar freezes for twelve seconds, wakes, and acts before it learns that it lost its place. It could quote an old top bid, or send an invoice.",
        "For reads, give the leader a [[lease]]: it may answer alone only for a short time after a majority last confirmed it, and nobody else is elected until that time has passed. For the world outside, attach the term as a [[fencing token]]. The invoice store has seen 11, so it **refuses 10**.",
      ],
      aside: { kind: "careful", text: "A lease trusts every machine’s clock to run at about the same speed. Leave a margin, and don’t stake money on it. The token needs no clock." },
      metrics: { leaders: 1, term: 11, save: 4, spare: 2 },
      scene: token,
    },
    {
      title: "Three, five or seven?",
      short: "How many",
      kind: "tradeoff",
      body: [
        "Three servers survive one failure, five survive two. **Four are no better than three**, because the majority grows to three as well and you still can only lose one. That is why the numbers are odd.",
        "More servers make writes slower, since the leader sends more copies and waits for more answers. Most teams run three, or five if they want to repair one while another fails. Spread them 2, 2, 1 over three zones and any zone can go dark.",
      ],
      metrics: { leaders: 1, term: 11, save: 4, spare: 2 },
      scene: spread,
    },
    {
      title: "Borrow one instead of building it",
      short: "Coordinator",
      kind: "tradeoff",
      body: [
        "The rules fit on a page. Getting them right through crashes, full disks and restarts takes years. Run an existing [[coordination service]] such as etcd, ZooKeeper or Consul, and ask it one small question: **who holds lot 312?**",
        "Auction 1 holds a lease and renews it. If it stops, the lease runs out and another server takes the lot. Keep bids and photographs elsewhere; a coordinator is built for small facts that rarely change.",
      ],
      changed: ["- Our own election code", "+ A coordinator that hands out one lease per lot"],
      aside: { kind: "tip", text: "Often you need even less. One database row, updated only if the old lease has expired, elects a leader well enough for a nightly job." },
      metrics: { leaders: 1, term: "–", save: 4, spare: 2 },
      scene: borrowed,
    },
    {
      title: "Consensus, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "A decision counts when more than half have it. Two majorities always overlap, so there is one leader per term, and what it committed is known to whoever comes next.",
        "The side that can’t gather a majority stops, by design. Number the terms, let outsiders refuse old numbers, and use a coordinator that others have already debugged.",
      ],
      aside: { kind: "key", text: "Agreement costs a round trip to a majority on every write. Spend it on the few decisions that must have one answer." },
      metrics: { leaders: 1, term: 12, save: 4, spare: 2 },
      scene: settled,
    },
  ],
};
