import { scene, vary } from "../../scene";
import type { Incident } from "../../types";

const start = scene({
  nodes: {
    phone: { kind: "phone", at: [0, 0], label: "Phone in a field", sub: "one bar of signal", tag: { text: "no answer: sends again", tone: "warn" } },
    topup: { kind: "server", at: [1.3, 0], label: "Top-up service" },
    bank: { kind: "external", at: [2.6, 0], label: "Card company", icon: "coin", tag: { text: "€20, twice", tone: "bad" } },
    records: { kind: "db", at: [1.3, 1.3], label: "Top-ups" },
    tent: { kind: "users", at: [0, 1.3], count: 9, label: "Help tent", sub: "130 an hour" },
  },
  links: ["phone <> topup", "topup <> bank", "topup <> records", "phone ~> tent"],
  flows: ["write 1: phone > topup", "bad 0.6: topup > phone !", "write+res 1: topup > bank", "write 0.8: topup > records"],
  note: { title: "One person’s card", rows: [["14:02:10", "€20"], ["14:02:21", "€20"]] },
});

const greyed = vary(start, {
  nodes: {
    phone: { sub: "button greyed out", tag: { text: "the app sends again", tone: "warn" } },
    tent: { sub: "125 an hour" },
  },
  note: { title: "Who sends the second one?", rows: [{ label: "the app", value: 95, text: "114 an hour", tone: "bad" }, { label: "a finger", value: 5, text: "6 an hour", tone: "good" }] },
});

const stamped = vary(start, {
  nodes: {
    topup: { tag: { text: "never seen 9002 before", tone: "bad" } },
  },
  flows: ["write 1: phone > topup", "bad 0.6: topup > phone !", "write+res 1: topup > bank", "req+res 0.8: topup > records"],
  note: { title: "IDs given on arrival", rows: [["9001  first try", "€20"], ["9002  second try", "€20"]] },
});

const guessed = vary(start, {
  nodes: {
    topup: { tag: { text: "looks for a twin first", tone: "warn" } },
    bank: { tag: { text: "€20, nearly always once", tone: "warn" } },
    tent: { count: 6, sub: "70 an hour" },
  },
  flows: ["write 1: phone > topup", "bad 0.6: topup > phone !", "write+res 0.6: topup > bank", "req+res 1: topup > records"],
  note: { title: "Charged a second time?", rows: [["the app, trying again", "no"], ["a second round", "no"], ["both tries at once", "yes"]] },
});

const manual = vary(start, {
  nodes: {
    phone: { sub: "in a hurry", tag: { text: "“Something went wrong”", tone: "bad" } },
    bank: { tag: { text: "€20, still often twice", tone: "bad" } },
    tent: { count: 12, sub: "160 an hour" },
  },
  flows: ["write 0.9: phone > topup", "bad 0.6: topup > phone !", "write+res 0.8: topup > bank", "write 0.8: topup > records"],
  note: { title: "After the error message", rows: [{ label: "tap again", value: 72, text: "7 in 10", tone: "bad" }, { label: "give up", value: 28, text: "3 in 10", tone: "warn" }] },
});

const named = vary(start, {
  nodes: {
    phone: { sub: "ID k2p9 on both tries", tag: { text: "“€20 added”", tone: "good" } },
    topup: { tag: { text: "k2p9 again: same answer", tone: "good" } },
    bank: { tag: { text: "€20, once", tone: "good" } },
    records: { sub: "each ID once" },
    tent: { count: 1, sub: "3 an hour" },
  },
  flows: ["write+res 1: phone > topup", "write+res 1: topup > records", "write+res 0.5: topup > bank"],
  note: { title: "IDs made by the app", rows: [["k2p9  first try", "€20"], ["k2p9  second try", "–"], ["c81e  a second round", "€20"]] },
});

export const chargedTwice: Incident = {
  kind: "incident",
  id: "charged-twice",
  title: "Charged twice",
  blurb: "One bar of signal, one tap, two payments. A festival crowd wants its €20 back.",
  level: "intermediate",
  minutes: 4,
  lesson: "idempotency",
  brief: [
    "A festival’s app lets people add money to their wristband, often from a field with one bar of signal. Since the gates opened there has been a queue at the help tent. They topped up €20 once and see **two charges** on their card.",
    "The servers look healthy, with errors at 0.1%, and so does the card company. But 4% of top-ups have a twin: same card, same amount, seconds apart. For nearly every pair the app’s log says the same thing: no answer for 10 seconds, sent again.",
  ],
  ask: "How do you stop the second charge?",
  gauges: [
    { key: "twice", label: "Charged twice", unit: "%", warn: 0.05, bad: 0.5 },
    { key: "done", label: "Top-ups that work", unit: "%", warn: 96, bad: 93 },
    { key: "help", label: "Help tent visits", unit: "/h", warn: 20, bad: 100 },
  ],
  start: { scene: start, values: { twice: 4, done: 97, help: 130 } },
  options: [
    {
      text: "Grey out the Top up button after the first tap, and show a spinner until an answer arrives",
      verdict: "bad",
      title: "The finger wasn’t the one repeating",
      why: [
        "The second request comes from the app itself, after 10 seconds without an answer, and a grey button doesn’t stop that. Closing the app and opening it again brings back a fresh button, too.",
        "It does catch impatient double taps, so keep it for those. They account for about six of the 120 pairs an hour.",
      ],
      scene: greyed,
      values: { twice: 3.8, done: 97, help: 125 },
    },
    {
      text: "Stamp every request with an ID when it reaches the server, and never charge an ID twice",
      verdict: "bad",
      title: "Two arrivals, two IDs",
      why: [
        "The server can’t tell that two requests are the same top-up. Each one arrives on its own and is given a new ID, so neither has been seen before, and both are charged.",
        "The idea is close. What matters is **who makes the ID, and when**. It has to exist before the first try leaves the phone.",
      ],
      scene: stamped,
      values: { twice: 4, done: 97, help: 130 },
    },
    {
      text: "Before charging, look for the same card and amount in the last five minutes, and refuse a match",
      verdict: "ok",
      title: "Most twins caught, some friends refused",
      why: [
        "Nine twins in ten are stopped. The rest slip through when the second try arrives while the first is still being charged. Both look, and both find nothing.",
        "It also guesses wrong. Somebody who buys a round and adds another €20 is refused, about **60 times an hour**. The server has to judge by looks, because nothing in the request says which top-up it belongs to.",
      ],
      scene: guessed,
      values: { twice: 0.3, done: 95, help: 70 },
    },
    {
      text: "Stop the app from sending again. After 10 seconds, show an error and let the person decide",
      verdict: "bad",
      title: "Now people send it again themselves",
      why: [
        "The app doesn’t know whether the money was taken, so it can’t tell the person either. Seven in ten tap again, and many of them pay twice.",
        "Requests that really were lost on the way are no longer repeated, so fewer top-ups work than before. When an answer goes missing, somebody has to ask again. The way out is to make asking again safe.",
      ],
      scene: manual,
      values: { twice: 2.8, done: 92, help: 160 },
    },
    {
      text: "Let the app give each top-up an ID, send it with every try, and answer a repeat as the first time",
      verdict: "best",
      title: "The second try finds the first",
      why: [
        "The ID belongs to the top-up, so both tries carry the same one. The server saves it **before** charging, in a column that takes each value once. The second try finds it there and is given the first answer again.",
        "Two real top-ups have two IDs, and both go through. Now that asking again does no harm, the app can do it sooner and more often, and more top-ups work. Pass the same ID to the card company as well, for the day your own server stops halfway.",
      ],
      scene: named,
      values: { twice: 0, done: 98.5, help: 3 },
    },
  ],
  takeaway: "A missing answer can’t be told from a failure, so there will be second tries. Name the operation where it starts, and let whoever receives it recognise the name.",
  see: "idempotency/3",
};
