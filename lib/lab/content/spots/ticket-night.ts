import { scene, vary } from "../../scene";
import type { Spot } from "../../types";

const start = scene({
  nodes: {
    fans: { kind: "users", at: [0, 0], count: 12, label: "Fans", sub: "240 tickets a minute" },
    cdn: { kind: "cdn", at: [0, -1.3], label: "CDN", sub: "posters, 300 cities" },
    pay: { kind: "external", at: [0, 1.3], label: "Card payments", sub: "two companies", icon: "coin" },
    lb: { kind: "balancer", at: [1.2, 0] },
    shop1: { kind: "server", at: [2.4, -0.9], label: "Shop 1", load: 40 },
    shop2: { kind: "server", at: [2.4, 0.9], label: "Shop 2", load: 40 },
    holds: { kind: "cache", at: [3.7, -0.9], label: "Seat holds", sub: "yours for 10 minutes" },
    db: { kind: "db", at: [3.7, 0.9], label: "Seats and orders", load: 45 },
    mail: { kind: "worker", at: [3.7, 2.1], label: "Ticket mailer", icon: "mail" },
    backup: { kind: "store", at: [4.9, 0.9], label: "Backups", sub: "every night at 3" },
  },
  links: ["fans <> cdn", "fans <> pay", "fans <> lb", "lb <> shop1,shop2", "shop1 <> holds", "shop2 <> holds", "shop1 <> db", "shop2 <> db", "db ~> mail", "db ~> backup"],
  flows: ["req+res 1.6: fans > lb > shop1|shop2", "req+res 0.4: fans > cdn", "req+res 0.4: fans > pay", "req+res 0.8: shop1|shop2 > holds", "write+res 0.8: shop2|shop1 > db", "event 0.3: db > mail"],
});

const noDoor = vary(start, {
  nodes: {
    fans: { sub: "cannot get in", tag: { text: "“is it only me?”", tone: "bad" } },
    lb: { state: "down", tag: { text: "nobody gets past here", tone: "bad" } },
    shop1: { load: 0, state: "off" },
    shop2: { load: 0, state: "off" },
    db: { load: 1 },
  },
  links: ["fans x> lb", "lb .. shop1", "lb .. shop2"],
  flows: ["bad 2.4: fans > lb !", "req+res 0.4: fans > cdn"],
});

const shop1Down = vary(start, {
  nodes: {
    shop1: { state: "down", load: undefined },
    shop2: { load: 80, tag: { text: "takes them all", tone: "good" } },
  },
  links: ["lb x> shop1", "shop1 .. holds", "shop1 .. db"],
  flows: ["req+res 1.6: fans > lb > shop2", "req+res 0.4: fans > cdn", "req+res 0.4: fans > pay", "req+res 0.8: shop2 > holds", "write+res 0.8: shop2 > db", "event 0.3: db > mail"],
});

const shop2Down = vary(start, {
  nodes: {
    shop2: { state: "down", load: undefined },
    shop1: { load: 80, tag: { text: "takes them all", tone: "good" } },
  },
  links: ["lb x> shop2", "shop2 .. holds", "shop2 .. db"],
  flows: ["req+res 1.6: fans > lb > shop1", "req+res 0.4: fans > cdn", "req+res 0.4: fans > pay", "req+res 0.8: shop1 > holds", "write+res 0.8: shop1 > db", "event 0.3: db > mail"],
});

const noHolds = vary(start, {
  nodes: {
    fans: { sub: "can look, cannot buy", tag: { text: "“my seats are gone”", tone: "bad" } },
    holds: { state: "down", tag: { text: "1,900 seats let go", tone: "bad" } },
    shop1: { load: 22 },
    shop2: { load: 22 },
    db: { load: 14 },
  },
  links: ["shop1 x> holds", "shop2 x> holds"],
  flows: ["req+bad 1.8: fans > lb > shop1|shop2", "bad 1: shop1|shop2 > holds !", "req+res 0.4: fans > cdn"],
});

const noDb = vary(start, {
  nodes: {
    fans: { sub: "nobody can buy", tag: { text: "“do I have a ticket?”", tone: "bad" } },
    db: { state: "down", load: undefined, tag: { text: "9,600 tickets sold", tone: "bad" } },
    backup: { tag: { text: "0 tickets sold", tone: "bad" } },
    shop1: { load: 12 },
    shop2: { load: 12 },
    mail: { state: "off" },
  },
  links: ["shop1 x> db", "shop2 x> db", "db .. mail", "db .. backup"],
  flows: ["req+bad 1.8: fans > lb > shop1|shop2", "bad 1: shop1|shop2 > db !", "req+res 0.4: fans > cdn"],
});

const noCdn = vary(start, {
  nodes: {
    fans: { tag: { text: "no poster, still buying", tone: "good" } },
    cdn: { state: "down" },
  },
  links: ["fans x> cdn"],
  flows: ["req+res 1.6: fans > lb > shop1|shop2", "bad 0.4: fans > cdn !", "req+res 0.4: fans > pay", "req+res 0.8: shop1|shop2 > holds", "write+res 0.8: shop2|shop1 > db", "event 0.3: db > mail"],
});

const onePay = vary(start, {
  nodes: { pay: { sub: "one of two answering", tag: { text: "switched to the second", tone: "good" } } },
});

const noMail = vary(start, {
  nodes: {
    fans: { tag: { text: "“tickets on their way”", tone: "good" } },
    mail: { state: "down", sub: "carries on later" },
  },
  links: ["db .. mail"],
  flows: ["req+res 1.6: fans > lb > shop1|shop2", "req+res 0.4: fans > cdn", "req+res 0.4: fans > pay", "req+res 0.8: shop1|shop2 > holds", "write+res 0.8: shop2|shop1 > db"],
});

const noBackup = vary(start, {
  nodes: { backup: { state: "down", tag: { text: "missed only on a bad day", tone: "warn" } } },
  links: ["db .. backup"],
});

export const ticketNight: Spot = {
  kind: "spot",
  id: "ticket-night",
  title: "Ticket night",
  blurb: "At ten, 14,000 seats go on sale. Find the parts that would each stop the sale on their own.",
  level: "beginner",
  minutes: 4,
  lesson: "availability",
  brief: [
    "On Friday at ten an arena starts selling 14,000 tickets for a single concert. The team expects to sell 240 a minute and be done within the hour.",
    "Every box in the diagram is **one machine**, unless it says otherwise. Picture each of them failing at 10:40, in the middle of the sale.",
  ],
  ask: "Which parts would stop the sale all by themselves?",
  gauges: [
    { key: "can", label: "Fans who can buy", unit: "%", warn: 95, bad: 50 },
    { key: "sold", label: "Tickets sold", unit: "/min", warn: 200, bad: 60 },
    { key: "back", label: "Sale stopped for", unit: "min", warn: 1, bad: 10 },
  ],
  start: { scene: start, values: { can: 100, sold: 240, back: 0 } },
  targets: {
    lb: {
      name: "Load balancer",
      right: true,
      title: "Two shops, one door",
      why: [
        "Both shops are fine, and nobody can reach them. The balancer is what makes two servers useful, but every fan goes through it, so when it stops **everything behind it stops too**. Setting up a new one by hand takes about 25 minutes.",
        "Give it a twin that keeps an eye on it and takes over its address within seconds. A balancer rented from a cloud provider usually comes as a pair already.",
      ],
      see: "load-balancing/10",
      scene: noDoor,
      values: { can: 0, sold: 0, back: 25 },
    },
    shop1: {
      name: "Shop 1",
      right: false,
      title: "Shop 2 carries on",
      why: [
        "The balancer notices that shop 1 has gone quiet and sends everyone to shop 2. A few fans have to press the button again.",
        "Two things make this work. Neither shop keeps anything of its own, and both had room to spare: shop 2 goes from 40% busy to 80%. At 60% each, **losing one would have sunk the other**.",
      ],
      see: "availability/5",
      scene: shop1Down,
      values: { can: 99, sold: 232, back: 0 },
    },
    shop2: {
      name: "Shop 2",
      right: false,
      title: "Shop 1 carries on",
      why: [
        "The two are interchangeable, so it doesn’t matter which one you lose. Shop 1 answers everybody, at 80% instead of 40%.",
        "It would matter if the same thing could take both. Two servers on one shelf, with one plug between them, are **closer to one server**. Worth asking before Friday.",
      ],
      see: "availability/6",
      scene: shop2Down,
      values: { can: 99, sold: 232, back: 0 },
    },
    holds: {
      name: "Seat holds",
      right: true,
      title: "Small, quick, and only one of it",
      why: [
        "While you type your card number, this store keeps your seats from being sold to somebody else. Without it the shops can show seats, but can’t promise one to anyone, so selling stops. The holds were in memory, so **1,900 seats** that people were busy paying for are let go.",
        "It’s easy to overlook, because nothing in it is older than ten minutes. The sale still can’t do without it. Run it as a pair, or let the database keep the holds.",
      ],
      see: "stateless/10",
      scene: noHolds,
      values: { can: 0, sold: 0, back: 12 },
    },
    db: {
      name: "Seats and orders",
      right: true,
      title: "A backup can’t take over",
      why: [
        "Nobody can buy, and nobody can tell who already has. The backup is from three in the morning, seven hours before the first ticket was sold. Restoring it takes three hours and brings back **none of the 9,600 tickets** sold since ten.",
        "What’s missing is a standby: a second database, in another building, that receives every order as it is written and can take over within a minute or two.",
      ],
      see: "availability/7",
      scene: noDb,
      values: { can: 0, sold: 0, back: 180 },
    },
    cdn: {
      name: "CDN",
      right: false,
      title: "The poster is missing, the sale isn’t",
      why: [
        "The CDN only serves pictures. Fans get a plainer page, and the shops sell tickets as before. It’s also spread over 300 cities: when one location fails, its visitors are sent to the next.",
        "Try it before Friday all the same. Block the pictures and see whether the page can still be used without them.",
      ],
      see: "availability/4",
      scene: noCdn,
      values: { can: 100, sold: 226, back: 0 },
    },
    pay: {
      name: "Card payments",
      right: false,
      title: "Somebody thought of this one",
      why: [
        "There are two payment companies. When the first stops answering, the shop sends fans to the second one’s page, and checking out takes a few seconds longer.",
        "With one company this would have been **a weak point you can’t repair yourself**. The other way out is to give people their tickets and collect the money a little later.",
      ],
      see: "availability/9",
      scene: onePay,
      values: { can: 100, sold: 231, back: 0 },
    },
    mail: {
      name: "Ticket mailer",
      right: false,
      title: "The tickets come a little later",
      why: [
        "The mailer works from the list of finished orders, after the fan has seen “you’re going”. If it stops, the list gets longer. When it’s back it carries on where it left off.",
        "Nothing in the sale waits for it. That is what makes it harmless: **a failure turns into a delay**.",
      ],
      see: "queues/3",
      scene: noMail,
      values: { can: 100, sold: 240, back: 0 },
    },
    backup: {
      name: "Backups",
      right: false,
      title: "Nobody notices, today",
      why: [
        "The sale never touches the backups, so losing them at 10:40 doesn’t cost a single ticket. Make a new one the same evening, though. Until then one mistaken `DELETE` can’t be undone.",
        "If you clicked here because these are the only other copy of the orders, you’re on to something. Look at **what they are a copy of**.",
      ],
      see: "replication/10",
      scene: noBackup,
      values: { can: 100, sold: 240, back: 0 },
    },
  },
  takeaway: "Put your finger on each box and imagine it gone. Where everything stops, you need a second one that can take over by itself, and that doesn’t fail for the same reason as the first.",
  see: "failover/2",
};
