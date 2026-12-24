import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const open = scene({
  nodes: {
    phone: { kind: "phone", at: [0, 0], label: "Noor’s phone" },
    wifi: { kind: "gateway", at: [1, 0], label: "Café wifi", sub: "no password", icon: "globe" },
    neighbor: { kind: "client", at: [1, -1], label: "The next table", tag: { text: "“Told my sister…”", tone: "bad" } },
    server: { kind: "server", at: [2, 0], label: "Diary server" },
    db: { kind: "db", at: [2, -1], label: "Diaries" },
  },
  links: ["phone <> wifi", "wifi ~> neighbor", "wifi <> server", "server <> db"],
  flows: ["write 1: phone > wifi > server > db", "bad 1: wifi > neighbor"],
  note: { title: "On the air, over HTTP", rows: ["POST /entries", "Cookie: sid=77ab…", "“Told my sister about…”"] },
});

const sharedKey = vary(open, {
  nodes: {
    phone: { sub: "has key K" },
    server: { sub: "needs key K" },
    neighbor: { tag: { text: "8f 1c e0 44 … ?", tone: "good" } },
  },
  flows: ["write 1: phone > wifi > server", "event 0.8: wifi > neighbor"],
  note: { title: "With one shared key", rows: [["lock", "text + K → 8f 1c e0"], ["open", "8f 1c e0 + K → text"], ["speed", "gigabytes a second"], ["the catch", "how does K travel"]] },
});

const agree = vary(open, {
  nodes: {
    phone: { sub: "keeps a, sends A" },
    server: { sub: "keeps b, sends B" },
    neighbor: { tag: { text: "saw A and B, no use", tone: "good" } },
  },
  flows: ["ping 0.8: phone > wifi > server", "ping 0.8: server > wifi > phone", "event 0.6: wifi > neighbor"],
  note: { title: "Agreeing on a key", rows: ["phone: secret a, public A", "server: secret b, public B", "phone:  a with B → K", "server: b with A → K", "K itself is never sent"] },
});

const fake = vary(open, {
  nodes: {
    wifi: { label: "“Café wifi”", sub: "someone’s laptop", tone: "red", tag: { text: "“I am diary.example”", tone: "bad" } },
    neighbor: null,
    phone: { sub: "encrypted, to a stranger" },
  },
  links: ["phone <> wifi | key 1", "wifi <> server | key 2"],
  flows: ["write 1: phone > wifi", "bad 1: wifi > server"],
});

const certified = vary(open, {
  nodes: {
    wifi: { label: "“Café wifi”", sub: "sees only noise", tone: "red" },
    ca: { kind: "external", at: [0, -1], label: "Certificate issuer", icon: "shield", sub: "phone knows it already" },
    neighbor: null,
    server: { tag: undefined, sub: "holds the certificate" },
  },
  links: ["ca ~> phone"],
  flows: ["ping 0.4: ca > phone", "write 1: phone > wifi > server > db"],
  note: { title: "The phone checks", rows: ["name is diary.example", "signed by a known issuer", "not expired", "server holds its secret key"] },
});

const atRest = scene({
  nodes: {
    server: { kind: "server", at: [2, 0], label: "Diary server" },
    db: { kind: "db", at: [2, -1], label: "Diaries" },
    backup: { kind: "store", at: [3, -1], label: "Nightly backup", sub: "200,000 diaries" },
    finder: { kind: "client", at: [3, 0], label: "Whoever finds it", tag: { text: "opens it, reads it", tone: "bad" } },
  },
  links: ["server <> db", "db ~> backup", "backup ~> finder"],
  flows: ["write 0.8: server > db", "write 0.5: db > backup", "bad 0.8: backup > finder"],
  note: { title: "Where it is still readable", rows: [["on the wifi", "no"], ["in the server", "yes"], ["in the database", "yes"], ["in the backup", "yes"]] },
});

const envelope = scene({
  nodes: {
    server: { kind: "server", at: [2, 0], label: "Diary server" },
    db: { kind: "db", at: [2, -1], label: "Diaries", sub: "pages + locked keys" },
    backup: { kind: "store", at: [3, -1], label: "Nightly backup", tag: { text: "noise without the keys", tone: "good" } },
    kms: { kind: "auth", at: [3, 0], label: "Key service", sub: "master key stays inside" },
  },
  links: ["server <> db", "db ~> backup", "server <> kms"],
  flows: ["write 0.9: server > db", "write 0.4: db > backup", "req+res 0.8: server > kms"],
  note: { title: "One diary, in the database", rows: ["pages:  locked with key 88", "key 88: locked with master", "master: only in the service"] },
});

const rotate = vary(envelope, {
  nodes: {
    kms: { sub: "master key, version 2", tag: undefined },
    db: { label: "Locked data keys", sub: "200,000, or 12 MB" },
    backup: null,
    pages: { kind: "store", at: [1, 0], label: "Diary pages", sub: "3 TB, not touched" },
  },
  links: ["server <> pages"],
  flows: ["req+res 1.6: server > kms", "write 1.6: server > db"],
  note: {
    title: "Changing the master key",
    rows: [
      { label: "all pages", value: 100, text: "8 hours", tone: "bad" },
      { label: "only the keys", value: 3, text: "4 minutes", tone: "good" },
    ],
  },
});

const shred = vary(envelope, {
  nodes: {
    db: { sub: undefined, tag: { text: "Noor’s key: deleted", tone: "warn" } },
    backup: { tag: undefined, sub: "her pages: only noise" },
    kms: { sub: "30 days before deleting" },
  },
  flows: ["write 0.4: server > db", "ping 0.6: server > kms"],
  note: { title: "A key goes missing", rows: [["one diary’s key", "1 lost"], ["on purpose", "a clean delete"], ["the master key", "all lost"], ["an hour’s outage", "no reads"]] },
});

const notThis = scene({
  nodes: {
    phone: { kind: "phone", at: [0, 0], label: "Noor’s phone" },
    thief: { kind: "client", at: [1, 1], label: "Someone else", tag: { text: "has Noor’s password", tone: "bad" } },
    server: { kind: "server", at: [1, 0], label: "Diary server", tag: { text: "unlocks for any login", tone: "warn" } },
    db: { kind: "db", at: [1, -1], label: "Diaries", sub: "locked" },
    kms: { kind: "auth", at: [2, 0], label: "Key service", sub: "trusts the server" },
  },
  links: ["phone <> server", "thief <> server", "server <> db", "server <> kms"],
  flows: ["req+res 0.8: phone > server", "req+bad 0.8: thief > server", "req+res 0.8: server > db", "req+res 0.6: server > kms"],
  note: { title: "Does encryption help?", rows: [["listening on the wifi", "yes"], ["a lost disk or backup", "yes"], ["a stolen password", "no"], ["a broken-into server", "no"], ["a missing check", "no"]] },
});

const recap = scene({
  nodes: {
    phone: { kind: "phone", at: [0, 0], label: "Noor’s phone" },
    wifi: { kind: "gateway", at: [1, 0], label: "Any network", sub: "sees noise", icon: "globe" },
    server: { kind: "server", at: [2, 0], label: "Diary server" },
    db: { kind: "db", at: [2, -1], label: "Diaries", sub: "locked" },
    backup: { kind: "store", at: [3, -1], label: "Backup", sub: "locked" },
    kms: { kind: "auth", at: [3, 0], label: "Key service" },
  },
  links: ["phone <> wifi | TLS 1.3", "wifi <> server", "server <> db", "db ~> backup", "server <> kms"],
  flows: ["write 0.9: phone > wifi > server > db", "write 0.3: db > backup", "req+res 0.5: server > kms"],
});

export const encryption: Lesson = {
  id: "encryption",
  title: "Encryption",
  summary: "Follow one diary page from a café to a backup disk, and see who can read it at every stop.",
  minutes: 11,
  level: "intermediate",
  metrics: [
    { key: "open", label: "Readable in", unit: "places", warn: 2, bad: 4 },
    { key: "setup", label: "Connection setup", unit: "ms" },
    { key: "read", label: "Open a page", unit: "ms", warn: 50, bad: 100 },
  ],
  goals: [
    { text: "Say how two strangers agree on a secret in public", step: 3 },
    { text: "Know what a certificate proves", step: 5 },
    { text: "Encrypt stored data with envelope keys", step: 7 },
    { text: "Change keys without rewriting everything", step: 8 },
    { text: "Know what encryption does not protect against", step: 10 },
  ],
  steps: [
    {
      title: "The next table can read along",
      short: "Open wifi",
      kind: "problem",
      body: [
        "Noor writes in her diary app at a café. The wifi has no password and the app uses plain HTTP, so each page travels through the air as readable text. Anybody nearby with free software can follow along.",
        "They also see the cookie that keeps her logged in, which lets them open the rest of the diary. And the café is only the first of many machines the page passes through.",
      ],
      metrics: { open: 4, setup: 50, read: 8 },
      scene: open,
    },
    {
      title: "One key that locks and unlocks",
      short: "Shared key",
      kind: "idea",
      body: [
        "With [[symmetric encryption]] the same key works at both ends. The phone scrambles the page with key K, the server unscrambles it with K. Modern ciphers such as [[AES-GCM]] do this at gigabytes a second, and they also reveal whether anybody changed a byte on the way.",
        "That leaves one question. Phone and server have never met, and everything they say can be overheard. Send K across the room and the next table has it too.",
      ],
      metrics: { open: 4, setup: 50, read: 8 },
      scene: sharedKey,
    },
    {
      title: "Agreeing on a secret out loud",
      short: "Key exchange",
      kind: "build",
      body: [
        "Each side makes a pair: a secret number it keeps, and a public number computed from it. They swap the public halves. Mathematics gives both the same K from their own secret and the other’s public half; a listener with both public halves can’t work it out. This is a [[key exchange]].",
        "[[TLS]] 1.3, the S in HTTPS, does it in one extra round trip, with fresh numbers for each connection. A key stolen next year won’t open what was recorded today.",
      ],
      changed: ["~ HTTP → HTTPS", "~ Connection setup: 50 ms → 100 ms"],
      metrics: { open: 3, setup: 100, read: 8 },
      scene: agree,
    },
    {
      title: "Perfectly private, with a stranger",
      short: "In the middle",
      kind: "problem",
      body: [
        "Somebody opens a hotspot with the café’s name. Noor’s phone connects and agrees on a key, but with the laptop in the middle, which claims to be `diary.example`. The laptop agrees on another key with the real server and passes everything along.",
        "Every message is encrypted, and the laptop reads them all. This is a [[man-in-the-middle attack]]. A key exchange protects you from listeners. It doesn’t tell you **who** you agreed with.",
      ],
      metrics: { open: 4, setup: 100, read: 8 },
      scene: fake,
    },
    {
      title: "Somebody vouches for the name",
      short: "Certificates",
      kind: "build",
      body: [
        "The server now shows a [[certificate]]: a statement that this public key belongs to `diary.example`, signed by an issuer the phone already trusts. The server then signs the handshake to prove it holds the matching secret key. The laptop can copy the certificate, but it can’t sign.",
        "Certificates are free today and last a few months at most, so let a program renew them. The usual outage is one that quietly expired on a Sunday.",
      ],
      changed: ["+ A certificate, renewed automatically"],
      aside: { kind: "careful", text: "Never switch certificate checks off to make an error go away, not even between your own services. It turns this step back into the previous one." },
      metrics: { open: 3, setup: 100, read: 8 },
      scene: certified,
    },
    {
      title: "The backup on a second-hand disk",
      short: "At rest",
      kind: "problem",
      body: [
        "TLS ends at the server. From there the page is plain text again: in memory, in the database, in every nightly backup. An old backup disk is sold without being wiped, and the buyer has 200,000 diaries.",
        "Encrypting the whole disk, which most clouds do by default, covers exactly this case, and you should have it. It does nothing about a copy made while the system is running, because the running system reads its disks in the clear.",
      ],
      metrics: { open: 3, setup: 100, read: 8 },
      scene: atRest,
    },
    {
      title: "A key for each diary, and a key for the keys",
      short: "Envelope keys",
      kind: "build",
      body: [
        "The server encrypts each diary with its own data key before saving it. The data key is then locked with a master key and stored right next to the pages. This is [[envelope encryption]].",
        "The master key lives in a [[key management service]] and never leaves it. The server sends a locked data key, proves who it is, and gets the open one back. A copy of the database is now noise, and so is every backup.",
      ],
      changed: ["+ One data key per diary", "+ A key service holding the master key", "~ Readable in: 3 places → 1, the server at work"],
      aside: { kind: "tip", text: "Keep opened keys in memory for a few minutes. Otherwise each page costs a call to the key service, and it becomes the slowest part of your app." },
      metrics: { open: 1, setup: 100, read: 13 },
      scene: envelope,
    },
    {
      title: "Changing the locks",
      short: "Rotation",
      kind: "detail",
      body: [
        "Keys should be replaced on a schedule, and at once when someone who had access leaves on bad terms. With one key for everything, that means decrypting and rewriting 3 TB.",
        "With envelopes you lock the 200,000 small data keys again under the new master key, 12 MB in all, and leave the pages alone. This is [[key rotation]]. Store a version number beside each key so that old and new can live side by side while you work through them.",
      ],
      metrics: { open: 1, setup: 100, read: 13 },
      scene: rotate,
    },
    {
      title: "Lose the key, lose the diary",
      short: "Lost keys",
      kind: "detail",
      body: [
        "Without its key a diary is gone, which can be useful. When Noor closes her account, deleting one small key makes her pages unreadable in every backup at once. This is known as [[crypto-shredding]].",
        "The same thing by accident is a disaster. So a master key can only be deleted after a waiting period, two people must agree, and the key service has its own copies in another region. Every use of a key is logged.",
      ],
      metrics: { open: 1, setup: 100, read: 13 },
      scene: shred,
    },
    {
      title: "Who can still read it?",
      short: "Limits",
      kind: "tradeoff",
      body: [
        "The server opens diaries for whoever is logged in as Noor. If someone has her password, or breaks into the running server, **the encryption politely does its job for them**. Access checks and patched machines matter as much as ciphers.",
        "A stricter form, [[end-to-end encryption]], goes further: only the phones hold keys, and the server stores noise it can’t open. In exchange the server can’t search, can’t show a preview, and can’t help when she forgets her passphrase.",
      ],
      metrics: { open: 1, setup: 100, read: 13 },
      scene: notThis,
    },
    {
      title: "Encryption, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "On the way: TLS everywhere, inside your own network too, with certificates that renew themselves. In storage: disk encryption as the floor, and envelope keys for anything that would hurt to lose.",
        "Use the well-known libraries and services, never a cipher of your own. The hard part is looking after the keys: who may use them, how they change, and what happens when one is lost.",
      ],
      aside: { kind: "key", text: "Encryption turns a big secret into a small one. You still have to keep the small one." },
      metrics: { open: 1, setup: 100, read: 13 },
      scene: recap,
    },
  ],
};
