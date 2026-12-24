import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const brief = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana", tag: "“Pizza tonight?”" },
    middle: { kind: "server", at: [1.4, 0], state: "ghost", label: "Something" },
    ben: { kind: "phone", at: [2.8, 0], label: "Ben" },
    group: { kind: "users", at: [2.8, -1.4], count: 11, label: "Sunday football", sub: "30 people" },
  },
  links: ["ana <> middle", "middle <> ben", "middle <> group"],
  flows: ["write 0.6: ana > middle > ben", "write 0.6: ana > middle > group"],
  note: { title: "At the evening peak", rows: [["phones online", "5 million"], ["messages", "28,000 /s"], ["each about", "300 bytes"], ["a year of them", "88 TB"]] },
});

const open = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana" },
    s17: { kind: "server", at: [1.3, 0], label: "Chat server" },
    ben: { kind: "phone", at: [2.6, 0], label: "Ben", tag: { text: "says nothing, and waits", tone: "good" } },
  },
  links: ["ana <> s17 | stays open", "s17 <> ben"],
  flows: ["write 0.7: ana > s17 > ben"],
  note: {
    title: "Requests a second",
    rows: [
      { label: "asking", value: 100, text: "1.7 million", tone: "bad" },
      { label: "listening", value: 3, text: "28,000", tone: "good" },
    ],
  },
});

const apart = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana" },
    s17: { kind: "server", at: [1.2, 0], label: "Server 17", sub: "100,000 phones", tag: { text: "who is Ben?", tone: "bad" } },
    s42: { kind: "server", at: [2.6, 0], label: "Server 42", sub: "100,000 phones" },
    ben: { kind: "phone", at: [3.8, 0], label: "Ben" },
  },
  links: ["ana <> s17", "s17 x> s42", "s42 <> ben"],
  flows: ["write 0.8: ana > s17", "bad 0.8: s17 > s42 !"],
});

const directory = vary(apart, {
  nodes: {
    s17: { tag: undefined },
    registry: { kind: "cache", at: [1.2, -1.4], label: "Who is where", tag: { text: "Ben → server 42", tone: "good" } },
  },
  links: ["s17 <> registry", "s17 > s42", "s42 ~> registry | Ben is here @y"],
  flows: ["write 0.7: ana > s17 > s42 > ben", "req+res 0.7: s17 > registry", "ping 0.2: s42 > registry"],
});

const saved = vary(directory, {
  nodes: {
    registry: { tag: undefined },
    ana: { tag: { text: "✓ sent", tone: "good" } },
    db: { kind: "db", at: [1.2, 1.4], label: "Messages", sub: "grouped by chat" },
  },
  unlink: ["s42 > registry"],
  links: ["s17 <> db"],
  flows: ["write 0.7: ana > s17", "write+res 0.7: s17 > db", "write 0.7: s17 > s42 > ben"],
  note: { title: "What server 17 does", rows: ["1  save the message", "2  tell Ana: ✓", "3  look up Ben", "4  pass it to server 42"] },
});

const order = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana", tag: { text: "her clock says 19:04", tone: "warn" } },
    s17: { kind: "server", at: [1.3, 0], label: "Server 17" },
    db: { kind: "db", at: [1.3, 1.4], label: "Messages", tag: { text: "next in this chat: 121", tone: "good" } },
    s42: { kind: "server", at: [2.6, 0], label: "Server 42" },
    ben: { kind: "phone", at: [3.9, 0], label: "Ben", tag: { text: "his clock says 19:01", tone: "warn" } },
  },
  links: ["ana <> s17", "s17 <> s42", "s42 <> ben", "s17 <> db", "s42 <> db"],
  flows: ["write 0.6: ana > s17 > db", "write 0.6: ben > s42 > db"],
  note: { title: "chat 7731", rows: [["118  Ana", "Pizza tonight?"], ["119  Ben", "Yes!"], ["120  Ana", "Or sushi"]] },
});

const ticks = vary(directory, {
  nodes: {
    registry: null,
    ana: { tag: { text: "✓✓ read", tone: "good" } },
    db: { kind: "db", at: [1.2, 1.4], label: "Messages", sub: "Ben has read up to 120" },
    ben: { tag: "opened the chat" },
  },
  links: ["s17 <> s42", "s17 <> db"],
  flows: ["event 0.8: ben > s42 > s17 > ana", "write 0.5: s17 > db"],
  note: { title: "Three promises", rows: [["✓", "safe on our disks"], ["✓✓", "on Ben’s phone"], ["✓✓ blue", "Ben has seen it"]] },
});

const offline = vary(saved, {
  nodes: {
    ana: { tag: "✓ 121, 122, 123" },
    registry: { at: [2.6, -1.4], tag: { text: "Ben → nowhere", tone: "warn" } },
    s42: null,
    pusher: { kind: "service", at: [2.6, 0], label: "Push sender", icon: "bell" },
    push: { kind: "external", at: [3.8, -0.9], label: "Phone maker’s push" },
    ben: { at: [3.8, 0.9], state: "off", tag: { text: "has everything up to 120", tone: "warn" } },
  },
  links: ["s17 > pusher", "pusher > push", "push ~> ben", "s17 <> registry", "ben ~> db | after 120?"],
  flows: ["write 0.6: ana > s17 > db", "event 0.4: s17 > pusher > push > ben", "req+res 0.3: ben > db"],
});

const group = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana", tag: "to Sunday football" },
    s17: { kind: "server", at: [1.2, 0], label: "Server 17" },
    db: { kind: "db", at: [1.2, 1.4], label: "Messages", tag: { text: "saved once", tone: "good" } },
    s42: { kind: "server", at: [2.5, 0], label: "Server 42" },
    s08: { kind: "server", at: [2.5, -1.4], label: "Server 8" },
    s31: { kind: "server", at: [2.5, 1.4], label: "Server 31" },
    g1: { kind: "users", at: [3.7, -1.4], count: 7, label: "7 members" },
    g2: { kind: "users", at: [3.7, 0], count: 9, label: "9 members" },
    g3: { kind: "users", at: [3.7, 1.4], count: 5, label: "5 members", sub: "8 more are offline" },
  },
  links: ["ana <> s17", "s17 > db", "s17 > s08", "s17 > s42", "s17 > s31 @z", "s08 > g1", "s42 > g2", "s31 > g3"],
  flows: ["write 0.6: ana > s17 > db", "write 2: s17 > s08|s42|s31 > g1|g2|g3"],
});

const presence = vary(directory, {
  nodes: {
    ana: { tag: "sees “Ben: online”" },
    registry: { label: "Who is where", tag: { text: "Ben: 12 s ago", tone: "good" }, sub: "forgets after 60 s" },
    s17: { sub: undefined },
    s42: { sub: undefined },
    ben: { tag: "a beat every 30 s" },
  },
  links: ["s42 > registry @y", "s17 <> s42"],
  flows: ["ping 1: ben > s42 > registry", "event 0.5: registry > s17 > ana"],
  note: { title: "Told that Ben came online", rows: [{ label: "all 400 contacts", value: 100, text: "400", tone: "bad" }, { label: "chat open now", value: 2, text: "2", tone: "good" }] },
});

const storm = scene({
  nodes: {
    phones: { kind: "users", at: [0, 0], count: 12, label: "100,000 phones", tag: { text: "all calling back", tone: "bad" } },
    lb: { kind: "balancer", at: [1.3, 0], label: "Load balancer", tag: { text: "spread over 30 seconds", tone: "good" } },
    s42: { kind: "server", at: [2.6, 0], label: "Server 42", state: "down" },
    s17: { kind: "server", at: [2.6, -1.3], label: "Server 17", load: 61 },
    s31: { kind: "server", at: [2.6, 1.3], label: "Server 31", load: 63 },
    registry: { kind: "cache", at: [3.8, 0], label: "Who is where", sub: "42 forgotten" },
  },
  links: ["phones > lb", "lb x> s42", "lb > s17", "lb > s31", "s17 > registry", "s31 > registry"],
  flows: ["req 3: phones > lb", "req 2: lb > s17|s31", "write 0.8: s17|s31 > registry"],
});

const sealed = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana", icon: "key", tag: { text: "“Pizza tonight?”", tone: "good" } },
    s17: { kind: "server", at: [1.3, 0], label: "Chat servers", tag: { text: "9f3c a071 e2…", tone: "plain" } },
    db: { kind: "db", at: [1.3, 1.4], label: "Messages", sub: "unreadable to us" },
    ben: { kind: "phone", at: [2.7, 0], label: "Ben", icon: "key", tag: { text: "“Pizza tonight?”", tone: "good" } },
    tablet: { kind: "client", at: [2.7, 1.4], label: "Ben’s new laptop", tag: { text: "no key, no history", tone: "warn" } },
  },
  links: ["ana <> s17", "s17 <> ben", "s17 > db", "s17 ~> tablet"],
  flows: ["write 0.8: ana > s17 > ben", "write 0.6: s17 > db"],
  note: { title: "What we give up", rows: ["search on the server", "spam filters on content", "easy history on new devices", "seeing it to fix a bug"] },
});

const finished = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana" },
    s17: { kind: "server", at: [1.2, 0], label: "Server 17" },
    registry: { kind: "cache", at: [1.2, -1.3], label: "Who is where" },
    db: { kind: "db", at: [1.2, 1.3], label: "Messages", sub: "numbered per chat" },
    s42: { kind: "server", at: [2.5, 0], label: "Server 42" },
    push: { kind: "external", at: [2.5, 1.3], label: "Push", sub: "for sleeping phones" },
    ben: { kind: "phone", at: [3.7, 0], label: "Ben" },
    group: { kind: "users", at: [3.7, -1.3], count: 11, label: "Sunday football" },
  },
  links: ["ana <> s17", "s17 <> registry", "s17 <> db", "s17 > s42", "s42 <> ben", "s42 <> group", "s17 ~> push"],
  flows: ["write 0.7: ana > s17 > s42 > ben", "write 0.7: ana > s17 > s42 > group", "write 0.7: s17 > db", "req+res 0.5: s17 > registry", "event 0.2: s17 > push"],
});

export const chat: Lesson = {
  id: "chat",
  title: "A chat app",
  summary: "One message from Ana to Ben: finding him, keeping it safe, in order, and delivered even in a tunnel.",
  minutes: 12,
  level: "advanced",
  metrics: [
    { key: "deliver", label: "Delivered in, p95", unit: "ms", warn: 500, bad: 2000 },
    { key: "missed", label: "Never arrive", unit: "%", warn: 1, bad: 5 },
    { key: "connects", label: "Phones connecting", unit: "/s", warn: 10000, bad: 40000 },
  ],
  goals: [
    { text: "Route a message between people on different servers", step: 4 },
    { text: "Say exactly what one tick and two ticks promise", step: 7 },
    { text: "Catch a phone up after it has been away", step: 8 },
    { text: "Fan out to groups, and survive losing a server", step: 11 },
  ],
  steps: [
    {
      title: "What are we building?",
      short: "The brief",
      kind: "problem",
      body: [
        "Ana writes “Pizza tonight?” and expects Ben to see it at once. There are groups too, such as thirty people who play football on Sundays. Twenty million people use the app each day and send about forty messages each.",
        "That is 9,300 messages a second, three times as many in the evening, with five million phones online. The rule above all others: once Ana sees a tick, **the message must never be lost**.",
      ],
      aside: { kind: "key", text: "The messages are small and not even that many. The hard part is the five million phones, all waiting for something that might come." },
      metrics: { deliver: "–", missed: "–", connects: "–" },
      scene: brief,
    },
    {
      title: "A line that stays open",
      short: "Open line",
      kind: "build",
      body: [
        "Ben’s phone could ask every three seconds whether there is anything new. Five million phones doing that is 1.7 million requests a second, nearly all answered “no”, and a message still waits up to three seconds.",
        "Instead each phone opens one [[WebSocket]] when the app starts and leaves it open. Either side can speak at any time. An idle line costs a little memory and a tiny signal now and then.",
      ],
      changed: ["+ One open connection for every phone online"],
      metrics: { deliver: 90, missed: 5, connects: 1500 },
      scene: open,
    },
    {
      title: "Ana is here, Ben is somewhere else",
      short: "Two servers",
      kind: "problem",
      body: [
        "One server can hold around 100,000 open lines in this design, so five million phones need fifty servers. Ana’s line ends at server 17. Ben’s ends at number 42.",
        "Server 17 has a message for Ben and no idea where he is. In an ordinary web app any server could help him. Here only one can: **the one holding his line**. With fifty servers, 98 messages in 100 have nowhere to go.",
      ],
      metrics: { deliver: 90, missed: 98, connects: 1500 },
      scene: apart,
    },
    {
      title: "Write down who is where",
      short: "Who is where",
      kind: "build",
      body: [
        "When a phone connects, its server writes a line in a shared [[connection registry]]: “Ben, server 42”. Server 17 looks him up, passes the message to 42, and 42 pushes it down Ben’s open line.",
        "Entries expire after a minute unless they are renewed, so a crashed server doesn’t leave wrong directions behind for long. People with a phone and a laptop have two entries, and both get the message.",
      ],
      changed: ["+ A shared, in-memory list of who is connected where", "+ Servers pass messages to each other"],
      metrics: { deliver: 110, missed: 5, connects: 1500 },
      scene: directory,
    },
    {
      title: "Save first, then deliver",
      short: "Save first",
      kind: "build",
      body: [
        "So far a message lives only in the memory of two servers. If one falls over at the wrong moment it is gone, and Ana thinks it arrived. So server 17 stores it on several disks **before** it tells her phone “sent”.",
        "If Ana’s phone hears nothing, it sends again, with the same ID it made up the first time. The store sees the ID and doesn’t add a second copy. Messages are grouped by chat, because that is how they are always read.",
      ],
      changed: ["+ A database of messages, grouped by chat", "+ The tick appears only after saving"],
      metrics: { deliver: 120, missed: 3, connects: 1500 },
      scene: saved,
    },
    {
      title: "Which came first?",
      short: "Order",
      kind: "detail",
      body: [
        "Sorting by the time on the phone fails quickly. Ana’s clock is three minutes ahead of Ben’s, so his answer would show up above her question. Server clocks are closer, but still not equal.",
        "Give each chat its own counter: 118, 119, 120. This [[sequence number]] is set in one place as the message is saved. Everybody sees the same order. It also shows gaps: a phone holding 118 and 120 knows that something is missing.",
      ],
      changed: ["+ A counter per chat, set when a message is saved"],
      aside: { kind: "tip", text: "One counter for the whole app would be a bottleneck, and nobody needs it. Order only matters inside a chat." },
      metrics: { deliver: 120, missed: 3, connects: 1500 },
      scene: order,
    },
    {
      title: "One tick, two ticks",
      short: "Receipts",
      kind: "detail",
      body: [
        "Each tick is a promise, and it can only be made by whoever knows. “Sent” comes from the server once the message is on disk. “Delivered” comes from Ben’s phone. “Read” comes from Ben’s phone too, when the chat is open on screen.",
        "These [[delivery receipt]]s travel back the way messages came. To keep them cheap, Ben’s phone doesn’t confirm every message. It reports one number: **read up to 120**.",
      ],
      changed: ["+ Receipts, kept as one number per person and chat"],
      metrics: { deliver: 120, missed: 3, connects: 1500 },
      scene: ticks,
    },
    {
      title: "Ben is in a tunnel",
      short: "Offline",
      kind: "build",
      body: [
        "Ben has no line open, so there is nowhere to push to. Nothing special has to happen: messages 121 to 123 are already saved. When his phone comes back it says “I have everything up to 120”, and gets the rest.",
        "If the app is closed, we ask the phone maker to show a [[push notification]]. Those can arrive late, or never. So they only say “come and look”; **catching up always happens by number**.",
      ],
      changed: ["+ Catching up from the last number seen", "+ Push notifications for sleeping phones"],
      metrics: { deliver: 120, missed: 0, connects: 1500 },
      scene: offline,
    },
    {
      title: "Thirty people at once",
      short: "Groups",
      kind: "build",
      body: [
        "Ana writes to the football group. The message is saved once, then server 17 finds the members’ servers and sends each server **one copy** with a list of names. Twenty-two people are online; the others catch up later.",
        "That works for hundreds of members. For a channel with 200,000 it turns around: nobody is sent the full text. Phones get a hint that there is something new, and fetch it if the channel is open.",
      ],
      changed: ["+ One copy per server, not per member", "+ Very large channels are fetched, not pushed"],
      metrics: { deliver: 140, missed: 0, connects: 1500 },
      scene: group,
    },
    {
      title: "Is Ben online?",
      short: "Presence",
      kind: "detail",
      body: [
        "[[Presence]] looks like a small extra, and can cost more than the messages. Phones send a beat every 30 seconds, and a person counts as offline after a minute of silence. That minute hides short drops, so Ben doesn’t blink on and off in a lift.",
        "The expensive part is telling people. Ben has 400 contacts, and they don’t all care. Only phones that have **a chat with Ben open** are told right away. The rest ask when they look.",
      ],
      metrics: { deliver: 140, missed: 0, connects: 1500 },
      scene: presence,
    },
    {
      title: "Server 42 dies",
      short: "Losing a server",
      kind: "detail",
      body: [
        "No message is lost, since they were all saved. But 100,000 phones lose their line in the same instant, and all call back. Each call needs a login check, a registry entry and a catch-up. This is a [[reconnect storm]], and it can take down the servers that were still fine.",
        "So phones wait a **random moment, up to 30 seconds**, before the first try, and longer after each failure. Planned restarts are gentler: the server asks its phones to move a few at a time.",
      ],
      changed: ["+ Random waiting before phones reconnect"],
      metrics: { deliver: 160, missed: 0, connects: 4800 },
      scene: storm,
    },
    {
      title: "Should we be able to read it?",
      short: "Sealed messages",
      kind: "tradeoff",
      body: [
        "With [[end-to-end encryption]], the keys live only on Ana’s and Ben’s phones, and our servers pass along sealed envelopes. A break-in at our side reveals who talked and when, but not what was said.",
        "It costs real features. We can’t search old messages, filter spam by content, or show the history on a new laptop without some way to move keys. For family chat it is worth it. A company that must keep records may decide otherwise.",
      ],
      metrics: { deliver: 140, missed: 0, connects: 1500 },
      scene: sealed,
    },
    {
      title: "The whole conversation",
      short: "Recap",
      kind: "recap",
      body: [
        "Open lines to reach people, a registry to find the right one. Save, number, and only then say “sent”. Whoever was away asks for everything after the last number they have.",
        "The live path may drop things: a server, a push, a line in a tunnel. It is allowed to, because **the saved, numbered list is the truth**, and everything else only makes it arrive sooner.",
      ],
      aside: { kind: "key", text: "Pushing makes chat feel instant. Pulling by number makes it reliable. A good chat app does both." },
      metrics: { deliver: 140, missed: 0, connects: 1500 },
      scene: finished,
    },
  ],
};
