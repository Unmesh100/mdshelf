import { scene, vary } from "../../scene";
import type { Blueprint } from "../../types";

const hundred = scene({
  nodes: {
    people: { kind: "users", at: [1, 1], count: 2, label: "People", sub: "20 online" },
    app: { kind: "server", at: [3, 0], label: "Chat server", sub: "holds every line" },
    db: { kind: "db", at: [4, 0], sub: "managed", load: 1 },
  },
  links: ["people <> app @z", "app <> db"],
  flows: ["write+res 0.6: people > app > db", "event 0.6: app > people"],
});

const thousand = vary(hundred, {
  nodes: {
    people: { count: 4, sub: "200 online" },
    files: { kind: "store", at: [1, 0], label: "Pictures and files" },
    push: { kind: "external", at: [3, 1], icon: "bell", label: "Phone makers’ push" },
    db: { load: 2 },
  },
  links: ["people <> files", "app > push"],
  flows: ["write+res 0.8: people > app > db", "event 0.8: app > people", "event 0.5: app > push", "write+res 0.5: people > files"],
});

const tenThousand = vary(thousand, {
  nodes: {
    people: { count: 6, sub: "2,000 online" },
    lb: { kind: "balancer", at: [2, 1] },
    app: { label: "Chat servers", sub: undefined, tag: "×2" },
    bus: { kind: "service", at: [3, -1], label: "Pub/sub", icon: "fork", tone: "violet" },
    db: { sub: "with a standby", load: 8 },
  },
  links: ["people <> lb", "lb <> app @y", "app <> bus"],
  unlink: ["people > app"],
  flows: [
    "write+res 0.9: people > lb > app > db",
    "event+event 0.9: app > bus",
    "event 0.9: app > lb > people",
    "event 0.4: app > push",
    "write+res 0.4: people > files",
  ],
});

const hundredThousand = vary(tenThousand, {
  nodes: {
    people: { count: 8, sub: "20,000 online" },
    gate: { kind: "gateway", at: [2, 0], label: "Connections", icon: "link", tag: "×3" },
    app: { label: "App servers", tag: "×2" },
    cache: { kind: "cache", at: [4, -1], label: "Who is where" },
    db: { load: 52 },
  },
  links: ["lb <> gate", "gate <> app", "app > bus", "bus > gate @x", "app <> cache @z"],
  unlink: ["lb > app"],
  flows: [
    "write+res 1.1: people > lb > gate > app > db",
    "event 1.1: app > bus > gate > lb > people",
    "req+res 0.6: app > cache",
    "event 0.3: app > push",
    "write+res 0.4: people > files",
  ],
});

const million = vary(hundredThousand, {
  nodes: {
    people: { count: 10, sub: "200,000 online" },
    gate: { tag: "×6" },
    app: { tag: "×6" },
    history: { kind: "db", at: [4, -2], label: "Messages", tone: "blue", sub: "6 machines, by chat" },
    db: { label: "People, groups", load: 19 },
  },
  links: ["app <> history @z"],
  flows: [
    "write+res 1.1: people > lb > gate > app > history",
    "event 1.3: app > bus > gate > lb > people",
    "req+res 0.6: app > cache",
    "req+res 0.2: app > db",
    "event 0.3: app > push",
    "write+res 0.4: people > files",
  ],
});

const tenMillion = vary(million, {
  nodes: {
    zone: { kind: "zone", at: [2.47, -2.02], size: [1.94, 1.04], label: "Sydney" },
    people: { count: 12, sub: "1.4 million online" },
    people2: { kind: "users", at: [2, -2], count: 8, label: "People far away", sub: "600,000 online" },
    away: { kind: "server", at: [3, -2], label: "All of it again" },
    gate: { tag: "×35" },
    app: { tag: "×30" },
    history: { sub: "a home for each chat" },
    db: { load: 27 },
  },
  links: ["people2 <> away", "bus <~> away", "history <~> away"],
  flows: [
    "write+res 1.1: people > lb > gate > app > history",
    "event 1.3: app > bus > gate > lb > people",
    "req+res 0.5: app > cache",
    "req+res 0.2: app > db",
    "event 0.2: app > push",
    "write+res 0.3: people > files",
    "write+event 0.8: people2 > away",
    "event+event 0.3: bus > away",
    "write+write 0.3: history > away",
  ],
});

export const chatApp: Blueprint = {
  id: "chat-app",
  title: "A group messenger",
  blurb: "Millions of tiny messages over connections that stay open all day. None may be lost, and all must arrive in order.",
  example: "for friends, teams and football clubs",
  icon: "chat",
  tone: "violet",
  traits: ["Lines that stay open", "Tiny, constant writes", "Order within a chat", "Nothing may be lost"],
  unit: "users",
  gauges: [
    { key: "lines", label: "Open lines" },
    { key: "msgs", label: "Peak messages", unit: "/s" },
    { key: "p95", label: "Delivery p95", unit: "ms", warn: 300, bad: 1000 },
    { key: "cost", label: "Monthly cost", unit: "$" },
  ],
  parts: {
    people: {
      name: "People",
      what: "They send about forty messages a day and leave the app open far longer than they use it. In the busiest hour one in five has a line open. The others have to be woken.",
      see: "chat/1",
    },
    app: {
      name: "Chat servers",
      what: "They decide what a message means: who may write, what its number is, who should get it. At first they also hold the lines. From 100,000 users on they keep nothing between two messages, so any of them will do.",
      see: "chat/5",
    },
    db: {
      name: "Database",
      what: "People, groups, settings and, until they move out, the messages. A chat is a numbered list, and a phone catches up by asking for everything after the last number it has.",
      see: "chat/6",
    },
    files: {
      name: "Pictures and files",
      what: "An object store. The phone uploads straight into it with a signed link, and the message carries only the address and a tiny preview.",
      see: "object-storage/5",
    },
    push: {
      name: "Push notifications",
      what: "Services run by the makers of the phones, and the only way to reach an app that is closed. They may be late or drop something, so a notification is an invitation to look and never the message itself.",
      see: "chat/8",
    },
    lb: {
      name: "Load balancer",
      what: "Gives each new connection to the server with the fewest. After that it only passes bytes along, often for hours, so a new server fills up slowly.",
      see: "load-balancing/6",
    },
    bus: {
      name: "Pub/sub service",
      what: "How servers tell each other about messages. Each one subscribes to the chats of the people it holds. The service stores nothing: whatever slips through is picked up later by number.",
      see: "realtime/7",
    },
    gate: {
      name: "Connection servers",
      what: "Small programs that hold open lines and pass messages through without understanding them. They are the only part that is hard to restart, so they contain as little as possible.",
      see: "chat/3",
    },
    cache: {
      name: "Who is where",
      what: "A list in memory: this person, that connection server, seen half a minute ago. It answers “is Ben online?” and tells the app when a push is needed.",
      see: "chat/4",
    },
    history: {
      name: "Message store",
      what: "A wide-column database spread over several machines. All messages of one chat lie side by side in order, so the latest fifty are a single read.",
      see: "choosing-a-database/6",
    },
    people2: {
      name: "People far away",
      what: "They connect to the region near them. When they write to each other, no message has to cross an ocean.",
      see: "cdn/2",
    },
    away: {
      name: "Second region",
      what: "Connection servers, app servers, databases: the same parts once more, on another continent. The two regions exchange only messages of chats with members on both sides, and copies for safety.",
      see: "url-shortener/12",
    },
  },
  stages: [
    {
      mark: "100",
      title: "One server that knows everyone",
      story: [
        "In the busiest hour twenty phones are connected. One server holds all their lines, so it finds out where a message should go by looking into its own memory.",
        "It saves each message, gives it a number, and **only then** says “sent” and passes it on. You will never add anything more important than that order of steps.",
      ],
      adds: [
        { part: "app", name: "One chat server", why: "Keeps a WebSocket open to every phone that has the app in front of it, and handles sign-in and groups on the side.", see: "chat/2" },
        { part: "db", name: "A managed database", why: "Messages, people and groups in ordinary tables. Whoever was away asks for what came after number 118, and gets it.", see: "chat/8" },
      ],
      notYet: [
        { name: "A second server", why: "Half the messages would then start on the wrong one. A single server is simpler for as long as it may restart." },
        { name: "“Typing …” and “last seen”", why: "They cause more traffic than the messages do, and a hundred people can live without them." },
      ],
      grow: ["People miss messages because the app was closed", "Pictures take up more than half of the database"],
      also: [
        { text: "Let the phone invent an ID for each message, so that one sent twice is stored once.", see: "chat/5" },
        { text: "Number the messages on the server. The clocks of phones are wrong.", see: "chat/6" },
      ],
      values: { lines: 20, msgs: 0.1, p95: 80, cost: 30 },
      scene: hundred,
    },
    {
      mark: "1K",
      title: "Reach the phones in the pockets",
      story: [
        "Even in the busiest hour **four people out of five have the app closed**. Their phones have no line to your server, so there is nowhere to send anything. Only the makers of the phones can wake them.",
        "People have also begun to share pictures. Each is a few thousand times the size of a message, and needs a different place.",
      ],
      adds: [
        { part: "push", why: "If nobody is connected at the other end, ask the phone maker to show “Ana wrote something”. The app then fetches the message from you.", see: "chat/8" },
        { part: "files", why: "The phone uploads the picture straight to an object store. The chat server only passes on where it is.", see: "object-storage/5" },
      ],
      notYet: [
        { name: "A message queue", why: "At one message a second, sending the push in the background is enough. If one gets lost, the message is still there." },
        { name: "Search", why: "The database’s own text index finds words in half a million messages a month." },
      ],
      grow: ["An update or a crash disconnects more than 200 people at once", "The one server is above 60% in the evening", "Ten minutes of silence gets you calls from customers"],
      also: [{ text: "Decide now whether you want to be able to read the messages. End-to-end encryption is hard to add later.", see: "chat/12" }],
      values: { lines: 200, msgs: 1, p95: 80, cost: 100 },
      scene: thousand,
    },
    {
      mark: "10K",
      title: "Two servers that have to talk",
      story: [
        "One server could hold two thousand lines with ease. You want a second so that one may fail. But now Ana’s line ends at the first and Ben’s at the other, and **half of all messages are on the wrong server**.",
        "So the servers tell each other. Each message is published once, and whichever server has a line to a reader passes it on.",
      ],
      adds: [
        { part: "bus", why: "Each server listens to the chats of the people it holds. The service may drop something now and then, because the numbered list in the database fills every gap.", see: "realtime/7" },
        { part: "lb", why: "Gives new lines to the server with the fewest, and stops using one that fails its health check.", see: "load-balancing/6" },
        { part: "db", name: "A standby for the database", why: "“Sent” is a promise. From now on it is kept on two machines in two buildings.", see: "replication/9" },
      ],
      notYet: [
        { name: "A list of who is where", why: "With two servers, telling both is cheaper than looking up the right one." },
        { name: "Splitting servers by task", why: "Nine messages a second don’t need specialists." },
      ],
      grow: ["Every update makes thousands of phones reconnect, and you update several times a week", "Most messages are handed to servers that have nobody to give them to", "The database passes 60%"],
      also: [
        { text: "Have phones wait a random moment before they reconnect, and longer after each failure.", see: "chat/11" },
        { text: "Take servers out one at a time, and ask their phones to move first.", see: "deploys/2" },
      ],
      values: { lines: 2000, msgs: 9, p95: 110, cost: 700 },
      scene: tenThousand,
    },
    {
      mark: "100K",
      title: "Someone to hold the lines",
      story: [
        "You improve the app several times a day, and each release cuts **thousands of lines** that all come back within seconds. Holding a line and deciding what a message means are two jobs, and only one of them keeps changing.",
        "So split them. Small connection servers hold the lines and hardly ever restart. The app servers behind them can be replaced at any time.",
      ],
      adds: [
        { part: "gate", why: "Three of them, with about 7,000 lines each. Their code changes a few times a year, so the lines stay up while you ship the rest.", see: "chat/3" },
        { part: "cache", why: "Which connection server holds which person, renewed every half minute. It shows who is online and spares those people the push.", see: "chat/4" },
      ],
      notYet: [
        { name: "A special store for messages", why: "Ninety messages a second are little work, and a year of them is 300 GB. Tables are fine." },
        { name: "Telling everyone who is online", why: "Show it when somebody opens a chat. Announcing every change to every contact costs more than the chat itself." },
      ],
      grow: ["Messages and read receipts bring the database past 70%", "The table of messages grows by more than 100 GB a month", "Groups of over a thousand people show up as spikes in every graph"],
      also: [
        { text: "Send pushes from a queue, so that a slow phone maker can’t hold up the chat.", see: "queues/3" },
        { text: "Report “read up to 120” in place of a receipt for each message.", see: "chat/7" },
      ],
      values: { lines: 20000, msgs: 90, p95: 120, cost: 4200 },
      scene: hundredThousand,
    },
    {
      mark: "1M",
      title: "Messages move to their own store",
      story: [
        "Sixteen million messages a day, three terabytes a year, and nearly every question about them is the same: **the latest fifty in this chat**. People and groups are the opposite. There is little of that data, and it’s asked about in every possible way.",
        "Two kinds of data deserve two kinds of database. The messages leave.",
      ],
      adds: [
        { part: "history", why: "Sorted by chat and number, spread over six machines, with each message on three of them. It takes the writes without strain and grows by adding machines.", see: "choosing-a-database/6" },
        { part: "bus", name: "Hints for large groups", why: "In a group of 5,000, phones get a note that something is new, and fetch it if the group is open. Small groups still get the full text.", see: "chat/9" },
      ],
      notYet: [
        { name: "A second region", why: "From Lisbon to Frankfurt and back takes 40 ms. Nobody feels that in a chat." },
        { name: "One order for everything", why: "Order matters inside a chat. Across all chats it would cost a lot, and no one could tell." },
      ],
      grow: ["People on another continent wait more than 300 ms for the first tick", "A customer’s contract, or a law, says where messages must be kept", "One bad hour in one region silences everybody"],
      also: [
        { text: "Start a new page for a chat every month, so that no single chat outgrows its machine.", see: "choosing-a-database/6" },
        { text: "Let two test phones write to each other every minute, and raise an alarm when it takes over a second.", see: "observability/7" },
      ],
      values: { lines: 200000, msgs: 930, p95: 130, cost: 31000 },
      scene: million,
    },
    {
      mark: "10M",
      title: "A home for every chat",
      story: [
        "Three people in ten now live on another continent. From Sydney to Frankfurt and back takes 280 ms, and each message would make that trip before the first tick shows.",
        "So there are two regions, and **every chat has one home**, where its messages are numbered and saved. Neighbours in Sydney chat in Sydney. A chat across the ocean lives where it was started, and is a little slower for the others.",
      ],
      adds: [
        { part: "away", why: "The same parts once more, close to the people there. A phone connects to the nearer region, and its line never crosses an ocean.", see: "cdn/2" },
        { part: "history", name: "Numbered at home, copied away", why: "Only the home region writes to a chat, so two messages can’t both become number 120. A copy goes to the other region, about a second behind.", see: "replication/2" },
        { part: "bus", name: "Only what has to cross", why: "A message goes to the other region if someone there is in the chat. That is about one in twenty.", see: "realtime/7" },
      ],
      notYet: [
        { name: "Both regions writing one chat", why: "It would save some people a quarter of a second, and somebody would have to put the two halves in order afterwards." },
        { name: "A region per country", why: "Each one is a full set of machines to run and to watch. Open the third when a law or the distance leaves no choice." },
      ],
      grow: ["A third region: where a chat lives becomes a question for a small service of its own", "Voice and video calls, which need other servers: a late sound is worth less than a lost one", "Groups the size of a town, which behave more like a news feed"],
      also: [
        { text: "Practise sending the phones of one region to the other, on a quiet morning.", see: "failover/11" },
        { text: "Move phones off a server a few at a time. Forty thousand at once is a storm.", see: "realtime/8" },
      ],
      values: { lines: 2000000, msgs: 9300, p95: 150, cost: 270000 },
      scene: tenMillion,
    },
  ],
  assumes:
    "four users in ten come by each day and write 40 messages of half a kilobyte, receipts included. In the busiest hour, at five times the average, one user in five has a line open. Costs are rough.",
  reads: ["pocket-apps/07-notifications-worth-reading", "systems-at-scale/11-a-shared-shopping-list"],
};
