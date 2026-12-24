import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const tunnel = scene({
  nodes: {
    mara: { kind: "phone", at: [0, 0], label: "Mara’s phone", sub: "in a tunnel", tag: { text: "“Something went wrong”", tone: "bad" } },
    shop: { kind: "server", at: [1.2, 0], label: "Shop", sub: "one knitted sweater" },
    bank: { kind: "external", at: [2.4, 0], label: "Card company", icon: "coin", tag: { text: "$60, twice", tone: "bad" } },
  },
  links: ["mara > shop | pay", "shop <> bank | charge $60"],
  flows: ["write 0.8: mara > shop", "write+res 0.8: shop > bank", "bad 0.6: shop > mara !"],
});

const places = vary(tunnel, {
  nodes: {
    mara: { sub: "hears nothing", tag: undefined },
    shop: { tag: { text: "2  stopped halfway?", tone: "warn" }, sub: undefined },
    bank: { tag: undefined },
  },
  links: ["mara <> shop | 1 and 3"],
  flows: ["write 0.5: mara > shop !", "bad 0.5: shop > mara !"],
  note: { title: "What Mara’s phone can’t tell", rows: [["1  request lost", "$0"], ["2  shop crashed", "$0 or $60"], ["3  reply lost", "$60"]] },
});

const keyed = vary(tunnel, {
  nodes: {
    mara: { sub: "key 7f3a, both times", tag: undefined },
    shop: { sub: "looks the key up first" },
    keys: { kind: "db", at: [1.2, 1.2], label: "Shop database", sub: "keys already seen", tag: { text: "7f3a: seen", tone: "good" } },
    bank: { tag: { text: "$60, once", tone: "good" } },
  },
  links: ["mara <> shop | pay + key 7f3a", "shop <> keys"],
  flows: ["write+res 0.7: mara > shop", "req+res 0.7: shop > keys", "write+res 0.35: shop > bank"],
});

const stored = vary(keyed, {
  nodes: {
    mara: { sub: "signal is back", tag: { text: "“Paid. Order 5120”", tone: "good" } },
    shop: { sub: "repeats the first answer" },
    keys: { sub: "keys and their answers", tag: undefined },
  },
  links: ["shop .. bank | not called"],
  flows: ["write+res 0.8: mara > shop", "req+res 0.8: shop > keys"],
  note: { title: "The row for 7f3a", rows: [["key", "7f3a"], ["request", "sweater, $60"], ["state", "done"], ["answer", "paid, order 5120"]] },
});

const race = scene({
  nodes: {
    mara: { kind: "phone", at: [0, 0], label: "Mara’s phone", sub: "key 7f3a, tapped twice" },
    shop: { kind: "server", at: [1.2, -0.7], label: "Shop 1", tag: { text: "“never seen 7f3a”", tone: "bad" } },
    shop2: { kind: "server", at: [1.2, 0.7], label: "Shop 2", tag: { text: "“never seen 7f3a”", tone: "bad" } },
    keys: { kind: "db", at: [2.5, 0.7], label: "Shop database", sub: "still empty" },
    bank: { kind: "external", at: [2.5, -0.7], label: "Card company", icon: "coin", tag: { text: "$60 + $60", tone: "bad" } },
  },
  links: ["mara > shop,shop2", "shop > bank", "shop2 > bank", "shop > keys @s", "shop2 > keys"],
  flows: ["write 1.2: mara > shop|shop2", "req+res 1: shop|shop2 > keys", "write 1: shop|shop2 > bank"],
});

const claimed = vary(race, {
  nodes: {
    shop: { tag: { text: "got the row: goes ahead", tone: "good" } },
    shop2: { tag: { text: "row exists: waits", tone: "warn" } },
    keys: { sub: "one row per key", tag: undefined },
    bank: { tag: { text: "$60", tone: "good" } },
  },
  unlink: ["shop2 > bank"],
  links: ["shop2 x> keys", "shop <> bank"],
  flows: ["write 1.2: mara > shop|shop2", "write+res 0.6: shop > keys", "bad 0.6: shop2 > keys !", "write+res 0.6: shop > bank"],
  note: { title: "Order of work", rows: ["1  insert the key: “working”", "2  charge the card", "3  save the answer: “done”"] },
});

const midway = vary(keyed, {
  nodes: {
    mara: { sub: "asks again a minute on" },
    shop: { sub: "restarted", tag: { text: "did I charge her or not?", tone: "warn" } },
    keys: { sub: "“working” for 60 s", tag: undefined },
    bank: { sub: "knows 7f3a too", tag: { text: "“that one is paid”", tone: "good" } },
  },
  links: ["mara <> shop", "shop <> bank | charge, 7f3a"],
  flows: ["write+res 0.5: mara > shop", "req+res 0.5: shop > keys", "write+res 0.7: shop > bank"],
});

const twice = scene({
  nodes: {
    shop: { kind: "server", at: [0, 0], label: "Shop" },
    parcels: { kind: "queue", at: [1.15, 0], label: "Parcels to pack", fill: [3, 7], tag: { text: "no “done” heard: resend", tone: "warn" } },
    packer: { kind: "worker", at: [2.3, 0], label: "Warehouse", tag: { text: "order 5120, again", tone: "bad" } },
    stock: { kind: "db", at: [3.4, 0], label: "Stock", sub: "two sweaters gone" },
  },
  links: ["shop > parcels", "parcels > packer", "packer > stock"],
  flows: ["event 0.5: shop > parcels", "event+bad 1: parcels > packer", "write 1: packer > stock"],
});

const inbox = vary(twice, {
  nodes: {
    parcels: { tag: undefined },
    packer: { sub: "seen it: says “done”", tag: undefined },
    stock: { sub: "one sweater gone", tag: { text: "one transaction", tone: "good" } },
  },
  links: ["parcels <> packer"],
  flows: ["event 0.5: shop > parcels", "event+res 1: parcels > packer", "write 0.5: packer > stock"],
  note: { title: "All of it, or none", rows: [["message 88", "handled"], ["stock", "41 → 40"], ["parcel", "for order 5120"]] },
});

const natural = vary(inbox, {
  nodes: {
    shop: { sub: "writes the message" },
    parcels: { tag: { text: "“stock is 40, version 9”", tone: "plain" }, fill: [2, 7] },
    packer: { sub: "sets, never subtracts" },
    stock: { sub: "40, however often", tag: undefined },
  },
  flows: ["event 0.5: shop > parcels", "event+res 1: parcels > packer", "write 1: packer > stock"],
  note: { title: "Run it three times from 41", rows: [["stock = 40", "40 40 40"], ["stock − 1", "40 39 38"], ["add to a set", "same set"], ["append a row", "3 rows"]] },
});

const expiry = vary(keyed, {
  nodes: {
    mara: { sub: "new cart, old key?", tag: { text: "7f3a, but for $85", tone: "bad" } },
    shop: { sub: "same key, other request", tag: { text: "refuse: 422", tone: "good" } },
    keys: { sub: "keys kept 24 hours", tag: undefined },
  },
  links: ["mara <> shop", "shop .. bank"],
  flows: ["bad+res 0.8: mara > shop", "req+res 0.8: shop > keys"],
  note: {
    title: "Keeping keys, at 1M a day",
    rows: [
      { label: "1 hour", value: 3, text: "20 MB", tone: "warn" },
      { label: "24 hours", value: 14, text: "0.5 GB", tone: "good" },
      { label: "7 days", value: 95, text: "3.5 GB" },
    ],
  },
});

const whole = scene({
  nodes: {
    mara: { kind: "phone", at: [0, 0], label: "Mara’s phone", sub: "one key per purchase" },
    shop: { kind: "server", at: [1.1, 0], label: "Shop" },
    bank: { kind: "external", at: [2.3, -1], label: "Card company", icon: "coin", tag: { text: "$60, once", tone: "good" } },
    keys: { kind: "db", at: [1.1, 1.2], label: "Shop database", sub: "keys and answers" },
    parcels: { kind: "queue", at: [2.3, 0], label: "Parcels to pack", fill: [2, 7] },
    packer: { kind: "worker", at: [3.4, 0], label: "Warehouse", sub: "one sweater", tag: { text: "skips what it has seen", tone: "good" } },
  },
  links: ["mara <> shop | key 7f3a", "shop <> bank | key 7f3a", "shop <> keys", "shop > parcels", "parcels <> packer"],
  flows: ["write+res 0.8: mara > shop", "write+res 0.6: shop > keys", "write+res 0.6: shop > bank", "event 0.6: shop > parcels > packer"],
});

export const idempotency: Lesson = {
  id: "idempotency",
  title: "Doing it once",
  summary: "When an answer goes missing, the only safe move is to ask again. Make sure asking twice does it once.",
  minutes: 11,
  level: "intermediate",
  reads: ["systems-at-scale/05-work-that-can-wait", "systems-at-scale/07-when-things-fail"],
  metrics: [
    { key: "paid", label: "Mara has paid", unit: "$", warn: 61, bad: 120 },
    { key: "sent", label: "Sweaters sent", warn: 1.5, bad: 2 },
    { key: "time", label: "Time to pay", unit: "ms" },
  ],
  goals: [
    { text: "Explain why a missing reply can’t be told from a failure", step: 2 },
    { text: "Make a payment safe to repeat with a key", step: 4 },
    { text: "Handle two copies arriving at the same moment", step: 6 },
    { text: "Make a queue worker safe when messages come twice", step: 9 },
  ],
  steps: [
    {
      title: "The reply got lost in a tunnel",
      short: "Paid twice",
      kind: "problem",
      body: [
        "Mara is on a train, buying a sweater for $60. She taps Pay. The request reaches the shop, the card is charged, and then the train enters a tunnel. **The reply never arrives.**",
        "Her phone says “Something went wrong”. So she does what anyone would do and taps again. The shop sees a new request, charges the card again, and packs a second sweater.",
      ],
      metrics: { paid: 120, sent: 2, time: 640 },
      scene: tunnel,
    },
    {
      title: "Three failures that look the same",
      short: "Three ways",
      kind: "idea",
      body: [
        "The request may never have arrived. The shop may have crashed halfway. Or all went well and the answer was lost. From Mara’s seat these are identical: a wait, then nothing.",
        "If the phone never tries again, some payments are lost: that is [[at-most-once]]. If it tries until it gets an answer, some happen twice: [[at-least-once]]. No network offers exactly once. You get it by trying again **and** making the repeat harmless.",
      ],
      aside: { kind: "key", text: "Hiding the button after the first tap helps with impatient fingers. It does nothing for lost replies, automatic retries, or a page that reloads." },
      metrics: { paid: "0 or 60", sent: "0 or 1", time: "–" },
      scene: places,
    },
    {
      title: "Give the purchase a name",
      short: "The key",
      kind: "build",
      body: [
        "When the payment page opens, the phone makes up a long random string, here `7f3a` for short. Every attempt to pay for this cart carries the same one. This is an [[idempotency key]].",
        "The shop looks the key up before doing anything. New key: charge the card. Known key: this is the same purchase asking again. An operation you can repeat without changing the result is called [[idempotent]].",
      ],
      changed: ["+ A random key, made once per purchase", "+ The shop looks for the key before charging"],
      aside: { kind: "careful", text: "The phone has to make the key, and keep it across retries. A key made fresh for each request, or by the server on arrival, protects nothing." },
      metrics: { paid: 60, sent: 1, time: 646 },
      scene: keyed,
    },
    {
      title: "Say the same thing you said before",
      short: "Stored answer",
      kind: "build",
      body: [
        "Refusing the second request with “already paid” is safe, but Mara’s phone would then have to work out what that means. It is kinder to store the **first answer** beside the key and send it again.",
        "Her phone gets “Paid, order 5120” as if nothing had happened. The card company isn’t involved at all, so the repeat takes a few milliseconds.",
      ],
      changed: ["+ The answer is stored with its key"],
      aside: { kind: "tip", text: "Store final answers only: paid, or card declined. If the shop was merely overloaded, leave the key free so that the next try can do the work. Payment companies differ on this, so read the page of the one you use." },
      metrics: { paid: 60, sent: 1, time: 12 },
      scene: stored,
    },
    {
      title: "Two copies at the same moment",
      short: "The race",
      kind: "problem",
      body: [
        "Mara double-taps, and two requests with key `7f3a` land on two shop servers a few milliseconds apart. Both look the key up. **Both find nothing**, because neither has finished. Both charge the card.",
        "This is a [[race condition]]: between looking and acting, the world changed. A check followed by an action is never safe when somebody else can run the same check in between.",
      ],
      metrics: { paid: 120, sent: 2, time: 640 },
      scene: race,
    },
    {
      title: "Claim the key before you do the work",
      short: "Claim first",
      kind: "build",
      body: [
        "Don’t look first. **Insert** the key straight away, marked “working”, into a column with a [[unique constraint]]. The database lets exactly one insert through, whatever the timing. Whoever gets the row does the work.",
        "The other server is told that the row exists. It can wait a moment and return the stored answer, or reply “in progress, ask again shortly”. Either is fine, as long as it doesn’t charge.",
      ],
      changed: ["~ Look, then charge → insert, then charge", "+ A unique constraint on the key"],
      metrics: { paid: 60, sent: 1, time: 648 },
      scene: claimed,
    },
    {
      title: "Crashed between charging and saving",
      short: "Halfway",
      kind: "detail",
      body: [
        "The shop inserts the key, asks for the charge, and loses power. The row says “working” and always will. Was the card charged? The shop’s own records can’t say.",
        "So the key **travels with the charge**. After a minute the shop treats “working” as abandoned and sends the charge again with `7f3a`. The card company has seen it, and answers with the original result. Most payment companies accept a key for exactly this reason.",
      ],
      changed: ["+ The same key goes to the card company", "+ “Working” rows expire after 60 s"],
      aside: { kind: "tip", text: "If the other side has no such key, look for a way to ask “did order 5120 go through?” before you repeat anything." },
      metrics: { paid: 60, sent: 1, time: 700 },
      scene: midway,
    },
    {
      title: "Queues repeat themselves too",
      short: "Delivered twice",
      kind: "problem",
      body: [
        "One payment, one order, and still two sweaters on their way. The warehouse packed order 5120, then lost its connection before it could tell the queue “done”. The queue did its job and handed the message out **again**.",
        "Nearly every queue works like this. Delivering twice now and then is the price of never losing a message, so whatever reads from the queue has to expect it.",
      ],
      metrics: { paid: 60, sent: 2, time: 648 },
      scene: twice,
    },
    {
      title: "Remember what you have handled",
      short: "Inbox",
      kind: "build",
      body: [
        "Each message has an id. The warehouse writes that id to a table in the **same transaction** as its real work: reduce the stock, create the parcel, note message 88. All of it is saved, or none.",
        "When message 88 comes back, the insert fails because the id is there, so the worker skips the work and says “done”. The table of ids is often called an [[inbox table]].",
      ],
      changed: ["+ Handled message ids, saved with the work itself"],
      aside: { kind: "careful", text: "Two separate saves leave a gap for a crash. Id first and the parcel may never be packed; parcel first and it may be packed twice." },
      metrics: { paid: 60, sent: 1, time: 648 },
      scene: inbox,
    },
    {
      title: "Some work is safe to repeat as it is",
      short: "Naturally safe",
      kind: "idea",
      body: [
        "“Set the stock to 40” gives 40 however often it runs. “Take one off” doesn’t. Where you can, write the operation as a **state to reach** instead of a change to make, and there is nothing to remember.",
        "Deleting a row, putting a file under a fixed name and adding to a set are safe as well. Watch for old messages arriving late, though: carry a version number, and ignore anything older than what you have.",
      ],
      metrics: { paid: 60, sent: 1, time: 648 },
      scene: natural,
    },
    {
      title: "How long to remember a key",
      short: "Expiry",
      kind: "tradeoff",
      body: [
        "Keys can’t be kept for ever, and don’t need to be. They must outlive the longest retry: seconds for a phone, days for a job that somebody restarts on Monday. **Twenty-four hours** is common for payments. At half a kilobyte each, a million keys a day is half a gigabyte.",
        "Also compare the request itself. The same key with a different amount is a bug in the caller. Refuse it loudly, or somebody gets the wrong answer.",
      ],
      metrics: { paid: 60, sent: 1, time: 648 },
      scene: expiry,
    },
    {
      title: "Doing it once, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Repeats can’t be prevented, so make them harmless. The caller names the operation, the receiver claims that name before working, and stores the answer to give again.",
        "Pass the name along to everyone you call. In a worker, save the message id together with the work. And where setting a value will do, set it.",
      ],
      aside: { kind: "key", text: "Exactly once is at least once on the way in, plus something that recognises a repeat." },
      metrics: { paid: 60, sent: 1, time: 648 },
      scene: whole,
    },
  ],
};
