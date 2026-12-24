import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const brief = scene({
  nodes: {
    buyer: { kind: "client", at: [0, 0], label: "Buyer", tag: "teapot, €48" },
    shop: { kind: "service", at: [1.3, 0], label: "Shop", icon: "cart" },
    pay: { kind: "service", at: [2.6, 0], label: "Something", state: "ghost" },
    potter: { kind: "users", at: [2.6, 1.4], count: 1, label: "Nils, potter" },
  },
  links: ["buyer <> shop", "shop <> pay", "pay ~> potter"],
  flows: ["req+res 0.8: buyer > shop"],
  note: { title: "On a napkin", rows: [["payments", "50,000 a day"], ["on average", "0.6 /s"], ["busiest hour", "10 /s"], ["1 in 1,000 wrong", "50 people"]] },
});

const token = scene({
  nodes: {
    vault: { kind: "zone", at: [1.5, 1.1], size: [1.4, 1.5], label: "Card rules", tone: "violet" },
    buyer: { kind: "client", at: [0, 0], label: "Buyer", sub: "4242 4242 …" },
    shop: { kind: "service", at: [1.5, -0.8], label: "Shop", icon: "cart", tag: { text: "only sees tok_8f2", tone: "good" } },
    provider: { kind: "external", at: [1.5, 1.1], label: "Payment provider", icon: "coin" },
  },
  links: ["buyer <> provider | card number", "buyer > shop | tok_8f2", "shop > provider @y"],
  flows: ["req+res 0.7: buyer > provider", "write 0.7: buyer > shop", "write 0.5: shop > provider"],
});

const record = scene({
  nodes: {
    buyer: { kind: "client", at: [0, 0], label: "Buyer" },
    shop: { kind: "service", at: [1.2, 0], label: "Shop", icon: "cart" },
    pay: { kind: "service", at: [2.4, 0], label: "Payment service", icon: "coin", tone: "green" },
    payDb: { kind: "db", at: [2.4, 1.3], label: "Payments", tag: { text: "pay_7731: asked", tone: "good" } },
    provider: { kind: "external", at: [3.8, 0], label: "Payment provider" },
  },
  links: ["buyer <> shop", "shop <> pay", "pay <> payDb", "pay <> provider"],
  flows: ["req+res 0.7: buyer > shop > pay", "write 0.7: pay > payDb", "req+res 0.7: pay > provider"],
  note: { title: "A payment’s life", rows: ["created", "asked", "paid  or  refused", "(later)  refunded"] },
});

const silence = vary(record, {
  nodes: {
    buyer: { tag: { text: "presses “pay” again", tone: "bad" } },
    pay: { tag: { text: "no answer in 10 s", tone: "bad" } },
    payDb: { tag: { text: "pay_7731: asked?", tone: "warn" } },
    provider: { tag: { text: "€48 taken", tone: "warn" } },
  },
  links: ["pay > provider"],
  flows: ["req+slow 0.9: buyer > shop", "req 0.5: shop > pay > provider"],
  note: { title: "What may have happened", rows: ["the question got lost", "the answer got lost", "it is still working on it"] },
});

const sameKey = vary(record, {
  nodes: {
    pay: { tag: { text: "asks again: pay_7731", tone: "good" } },
    payDb: { tag: undefined },
    provider: { tag: { text: "same key, same answer", tone: "good" } },
  },
  flows: ["req+res 0.4: buyer > shop > pay", "req+res 1: pay > provider"],
  note: { title: "At the provider", rows: [["pay_7731", "€48, paid"], ["pay_7731 again", "€48, paid"], ["taken in all", "€48"]] },
});

const webhook = vary(record, {
  nodes: {
    buyer: { tag: { text: "closed the tab at the bank", tone: "warn" } },
    payDb: { tag: { text: "pay_7731: paid", tone: "good" } },
    inbox: { kind: "queue", at: [3.8, 1.3], label: "Provider’s messages", fill: [3, 7] },
    asker: { kind: "scheduler", at: [1.2, 1.3], label: "Asks after 10 min", sub: "if nothing came" },
  },
  links: ["pay > provider", "provider > inbox", "inbox > payDb", "asker > payDb"],
  flows: ["event 1: provider > inbox > payDb", "req 0.3: pay > provider", "ping 0.2: asker > payDb"],
  note: { title: "On each message", rows: ["1  check the signature", "2  save it", "3  answer “got it”", "4  only then act on it"] },
});

const tell = scene({
  nodes: {
    pay: { kind: "service", at: [0.6, -0.6], label: "Payment service", icon: "coin", tone: "green" },
    payDb: { kind: "db", at: [0.6, 0.8], label: "Payments", tag: { text: "paid + message, together", tone: "good" } },
    log: { kind: "log", at: [1.8, 0.8], label: "Payment events", fill: [4, 7] },
    shop: { kind: "service", at: [3.1, -0.4], label: "Shop", icon: "cart", sub: "ship the teapot" },
    mail: { kind: "worker", at: [3.1, 0.8], label: "Receipts", icon: "mail" },
    books: { kind: "service", at: [3.1, 2], label: "Bookkeeping", icon: "page", tone: "ochre" },
  },
  links: ["pay > payDb", "payDb > log", "log > shop", "log > mail", "log > books"],
  flows: ["write 0.7: pay > payDb", "event 0.7: payDb > log", "event 1.5: log > shop|mail|books"],
});

const ledger = scene({
  nodes: {
    books: { kind: "service", at: [0, 0], label: "Bookkeeping", icon: "page", tone: "ochre", tag: "pay_7731, paid" },
    ledger: { kind: "db", at: [1.3, 0], label: "Ledger", sub: "rows are only added" },
    a1: { kind: "client", at: [2.7, -1.2], label: "Provider owes us", icon: "coin", tag: { text: "+ €48.00", tone: "good" } },
    a2: { kind: "client", at: [2.7, 0], label: "We owe Nils", icon: "coin", tag: { text: "− €43.20", tone: "warn" } },
    a3: { kind: "client", at: [2.7, 1.2], label: "Our commission", icon: "coin", tag: { text: "− €4.80", tone: "warn" } },
  },
  links: ["books > ledger", "ledger > a1", "ledger > a2", "ledger > a3"],
  flows: ["write 0.6: books > ledger", "write 1.2: ledger > a1|a2|a3"],
  note: { title: "pay_7731", rows: [["+ 48.00", "provider"], ["− 43.20", "Nils"], ["−  4.80", "commission"], ["=  0.00", "always"]] },
});

const reconcile = scene({
  nodes: {
    provider: { kind: "external", at: [0, -0.9], label: "Payment provider" },
    file: { kind: "store", at: [1.2, -0.9], label: "Their daily file", sub: "50,007 rows" },
    ledger: { kind: "db", at: [1.2, 0.9], label: "Our ledger", sub: "50,000 rows" },
    compare: { kind: "scheduler", at: [2.5, 0], label: "Nightly compare" },
    people: { kind: "users", at: [3.8, 0], count: 2, label: "Finance", tag: { text: "4 left to look at", tone: "warn" } },
  },
  links: ["provider > file", "file > compare @x", "ledger > compare @x", "compare > people"],
  flows: ["event 0.6: provider > file", "event 0.8: file > compare", "event 0.8: ledger > compare", "slow 0.2: compare > people"],
  note: { title: "Last night", rows: [["the same in both", "49,997"], ["only in theirs", "9"], ["only in ours", "2"], ["amount differs", "1"]] },
});

const capture = scene({
  nodes: {
    bank: { kind: "external", at: [3.7, 0], label: "Buyer’s bank", tag: { text: "€48 set aside", tone: "warn" } },
    pay: { kind: "service", at: [1.2, 0], label: "Payment service", icon: "coin", tone: "green" },
    provider: { kind: "external", at: [2.4, 0], label: "Payment provider" },
    shop: { kind: "service", at: [0, 0], label: "Shop", icon: "cart" },
    warehouse: { kind: "users", at: [0, 1.4], count: 3, label: "Packing table", tag: { text: "parcel sent, take it", tone: "good" } },
  },
  links: ["shop > pay | reserve", "warehouse > pay | take", "pay > provider", "provider <> bank"],
  flows: ["req 0.6: shop > pay > provider > bank", "write 0.6: warehouse > pay > provider > bank"],
  note: { title: "One teapot", rows: [["Mon", "€48 reserved"], ["Wed", "sent, €48 taken"], ["Fri", "sent back"], ["Fri", "€48 refunded"]] },
});

const second = scene({
  nodes: {
    shop: { kind: "service", at: [0, 0], label: "Shop", icon: "cart" },
    pay: { kind: "service", at: [1.2, 0], label: "Payment service", icon: "coin", tone: "green", sub: "remembers who has what" },
    provider: { kind: "external", at: [2.7, -1], label: "Provider A", state: "down", tag: { text: "7 payments unknown", tone: "bad" } },
    providerB: { kind: "external", at: [2.7, 1], label: "Provider B", tag: { text: "new payments only", tone: "good" } },
    payDb: { kind: "db", at: [1.2, 1.5], label: "Payments", sub: "7 wait for A" },
  },
  links: ["shop > pay", "pay x> provider", "pay <> providerB", "pay <> payDb"],
  flows: ["req+res 0.8: shop > pay", "req+res 0.8: pay > providerB", "bad 0.3: pay > provider !"],
});

const finished = scene({
  nodes: {
    buyer: { kind: "client", at: [0, 0], label: "Buyer" },
    shop: { kind: "service", at: [1.1, 0], label: "Shop", icon: "cart" },
    pay: { kind: "service", at: [2.2, 0], label: "Payment service", icon: "coin", tone: "green" },
    provider: { kind: "external", at: [3.5, 0], label: "Payment provider", tag: { text: "one key per payment", tone: "good" } },
    payDb: { kind: "db", at: [2.2, 1.3], label: "Payments", sub: "state + outbox" },
    log: { kind: "log", at: [1.1, 1.3], label: "Payment events", fill: [3, 7] },
    ledger: { kind: "db", at: [1.1, 2.5], label: "Ledger", tone: "ochre", sub: "always sums to zero" },
    compare: { kind: "scheduler", at: [2.2, 2.5], label: "Nightly compare" },
  },
  links: ["buyer <> shop", "shop <> pay", "pay <> provider", "pay <> payDb", "payDb > log", "log > shop", "log > ledger", "ledger > compare", "provider > compare | their daily file @y"],
  flows: ["req+res 0.6: buyer > shop > pay > provider", "write 0.6: pay > payDb", "event 0.6: payDb > log > shop|ledger", "slow 0.2: provider > compare", "slow 0.2: ledger > compare"],
});

export const payments: Lesson = {
  id: "payments",
  title: "Taking a payment",
  summary: "Ten payments a second is nothing. Being right about every one of them is the whole job.",
  minutes: 12,
  level: "advanced",
  reads: ["systems-at-scale/09-selling-the-last-seat"],
  metrics: [
    { key: "twice", label: "Charged twice", unit: "/day", warn: 1, bad: 5 },
    { key: "stuck", label: "Nobody knows", unit: "/day", warn: 10, bad: 50 },
    { key: "gap", label: "Unexplained money", unit: "€/day", warn: 10, bad: 100 },
  ],
  goals: [
    { text: "Keep card numbers out of your own systems", step: 2 },
    { text: "Handle an answer that never comes, without charging twice", step: 5 },
    { text: "Record money so that mistakes show themselves", step: 8 },
    { text: "Compare your books with the provider’s, every day", step: 9 },
  ],
  steps: [
    {
      title: "What are we building?",
      short: "The brief",
      kind: "problem",
      body: [
        "A marketplace sells pottery. Someone buys a teapot for €48: the buyer pays us, we keep ten percent and owe the rest to Nils, who made it. There are 50,000 payments a day.",
        "That is ten a second in the busiest hour, which any laptop could handle. The difficulty is elsewhere. If one payment in a thousand goes wrong, **fifty people a day** have lost money and want to know where it is.",
      ],
      aside: { kind: "key", text: "Most systems may be a little wrong for a moment. This one may be slow, and it may say “I don’t know yet”. It may not guess." },
      metrics: { twice: "–", stuck: "–", gap: "–" },
      scene: brief,
    },
    {
      title: "Never touch the card",
      short: "Tokens",
      kind: "build",
      body: [
        "We work with a [[payment provider]], a company that is connected to the banks. The box where the buyer types the card number belongs to them, although it sits on our page. The number travels to them directly, and what comes back to us is a [[token]] such as `tok_8f2`.",
        "Thieves who break into our database find tokens that are useless anywhere else. And most of the strict card industry rules, [[PCI DSS]], become the provider’s concern.",
      ],
      changed: ["+ A payment form that belongs to the provider", "+ Tokens instead of card numbers"],
      metrics: { twice: "–", stuck: "–", gap: "–" },
      scene: token,
    },
    {
      title: "Write it down before you ask",
      short: "A record",
      kind: "build",
      body: [
        "A payment is a row with an ID and a state. Create `pay_7731`, save it, mark it as **asked**, and only then call the provider. When the answer comes, move it to paid or refused.",
        "The order matters. If our server dies during the call, the row says there is something to find out. Without it, money could have been taken and we would have no trace that we ever tried.",
      ],
      changed: ["+ A payment service with its own database", "+ States that only move in allowed directions"],
      metrics: { twice: 25, stuck: 135, gap: "?" },
      scene: record,
    },
    {
      title: "The answer that never came",
      short: "Silence",
      kind: "problem",
      body: [
        "We ask the provider for €48 and hear nothing for ten seconds. Perhaps the question was lost. Perhaps the money was taken and the answer was lost. From here the two look **exactly the same**.",
        "Call it failed, and the buyer pays a second time. Call it paid, and we may ship a teapot for free. It happens about 25 times a day, and until now the buyer pressed the button again.",
      ],
      aside: { kind: "careful", text: "A timeout is not a “no”. It is a third outcome, and it needs its own state, its own code and its own words on the screen." },
      metrics: { twice: 25, stuck: 135, gap: "?" },
      scene: silence,
    },
    {
      title: "Ask again, with the same key",
      short: "Same key",
      kind: "build",
      body: [
        "Every request to the provider carries our payment’s ID as an [[idempotency key]]. If they have seen `pay_7731` before, they don’t charge again; they repeat their first answer. So when in doubt, ask again, as often as we like.",
        "The same goes for the buyer’s button. One basket has one payment, so a second click finds `pay_7731` and shows how it is doing.",
      ],
      changed: ["+ The payment’s ID sent as an idempotency key", "~ Charged twice: 25 a day → 0"],
      metrics: { twice: 0, stuck: 110, gap: "?" },
      scene: sameKey,
    },
    {
      title: "Let the provider call you",
      short: "Webhooks",
      kind: "build",
      body: [
        "Some answers take minutes. The bank wants the buyer to confirm on a phone, and the buyer closes our tab. So the provider reports results by calling an address of ours, a [[webhook]].",
        "Treat it with care. **Check the signature**, since anyone can call that address. Expect messages twice, or in the wrong order. And in case one never comes, a timer asks about every payment that has been waiting for ten minutes.",
      ],
      changed: ["+ Results arrive by webhook, saved before use", "+ A timer that asks about the silent ones"],
      metrics: { twice: 0, stuck: 0, gap: "?" },
      scene: webhook,
    },
    {
      title: "Tell the rest of the house",
      short: "Tell the others",
      kind: "build",
      body: [
        "Once a payment is paid, the shop should ship, the buyer should get a receipt, and it belongs in the books. If the payment service called all three itself, a broken mail server could hold up a teapot.",
        "So it saves the new state and a message **in one transaction**, the outbox pattern, and the message goes to a log that everybody reads at their own pace. Each reader ignores a message it has already handled.",
      ],
      changed: ["+ Payment events, sent through an outbox"],
      metrics: { twice: 0, stuck: 0, gap: "?" },
      scene: tell,
    },
    {
      title: "Every euro has two sides",
      short: "The ledger",
      kind: "idea",
      body: [
        "A column named `balance` tells you what you have, not why. Accountants solved this centuries ago with [[double-entry bookkeeping]]: money never appears, it moves. Each payment is written as several lines that **add up to zero**.",
        "Lines are never changed. A mistake is put right by adding the opposite lines, so the history stays readable. If the sum of everything isn’t zero, there is a bug, and you know today rather than in March.",
      ],
      changed: ["+ A ledger where lines are only ever added"],
      aside: { kind: "tip", text: "Store money as whole cents together with a currency, never as a floating-point number. In floating point, 0.1 + 0.2 is not quite 0.3." },
      metrics: { twice: 0, stuck: 0, gap: 620 },
      scene: ledger,
    },
    {
      title: "Compare the books every night",
      short: "Reconcile",
      kind: "build",
      body: [
        "Our ledger agrees with itself. Does it agree with the world? Each night the provider sends a file of everything it moved, and a job compares it with ours, line by line. This is [[reconciliation]].",
        "Of 50,000 lines, twelve don’t match. Most explain themselves: a payment just before midnight, a webhook that came late. Those are fixed automatically by rule. The last few go to a person, who finds the cause.",
      ],
      changed: ["+ A nightly comparison with the provider’s file", "~ Unexplained money: €620 → €0 by the next day"],
      aside: { kind: "key", text: "Everything before this step prevents known mistakes. Reconciliation is how you hear about the ones you didn’t think of." },
      metrics: { twice: 0, stuck: 0, gap: 0 },
      scene: reconcile,
    },
    {
      title: "Reserve first, take it later",
      short: "Reserve, take",
      kind: "detail",
      body: [
        "The teapot is packed on Wednesday, and sometimes it turns out to be cracked. So on Monday we only ask the bank to set €48 aside, and take it when the parcel leaves. This is [[authorisation and capture]]. A reservation is easy to cancel, and lapses by itself after some days.",
        "A refund is a different thing. The money has moved, so sending it back is **a new movement** with its own ID, its own state and its own lines in the ledger.",
      ],
      changed: ["~ Reserve when ordered, take when shipped", "+ Refunds as records of their own"],
      metrics: { twice: 0, stuck: 0, gap: 0 },
      scene: capture,
    },
    {
      title: "Would a second provider help?",
      short: "Two providers",
      kind: "tradeoff",
      body: [
        "When provider A is down for an hour, we sell nothing. With a second one, new payments can go to B. It also helps with fees, and with countries that A doesn’t cover.",
        "But the seven payments A never answered must **wait for A**. B has never heard of `pay_7731`, so asking B would mean a second charge. You also get two sets of tokens, two nightly files and two sorts of refund. Many shops are right to stay with one.",
      ],
      metrics: { twice: 0, stuck: 7, gap: 0 },
      scene: second,
    },
    {
      title: "Taking a payment, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Write down what you are about to do. Ask with a key, so that asking twice is safe. Believe the provider’s answer, whenever it comes, and go and get it if it doesn’t.",
        "Then keep books that add up to zero, and hold them against somebody else’s every night. None of this is fast or clever. It is careful, which is what people want from whoever has their money.",
      ],
      aside: { kind: "key", text: "Three states cover a payment: yes, no, and not known yet. Nearly every double charge comes from treating the third as the second." },
      metrics: { twice: 0, stuck: 0, gap: 0 },
      scene: finished,
    },
  ],
};
