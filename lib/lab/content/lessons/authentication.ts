import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const plainText = scene({
  nodes: {
    ana: { kind: "users", at: [0, 0], count: 6, label: "Members", sub: "4,000 sailors" },
    site: { kind: "server", at: [1, 0], label: "Club website" },
    db: { kind: "db", at: [1, -1], label: "Members table" },
    backup: { kind: "store", at: [2, -1], label: "Old backup", tag: { text: "found on a public server", tone: "bad" } },
  },
  links: ["ana <> site", "site <> db", "db ~> backup"],
  flows: ["req+res 1: ana > site > db", "write 0.3: db > backup"],
  note: { title: "What the backup says", rows: [["ana", "sailaway1"], ["ben", "Marina2019"], ["cleo", "sailaway1"]] },
});

const fastHash = vary(plainText, {
  nodes: {
    backup: { tag: { text: "scrambled, but guessable", tone: "warn" } },
    rig: { kind: "worker", at: [2, 0], label: "One graphics card", tone: "red", sub: "20 billion guesses /s" },
  },
  links: ["backup ~> rig"],
  flows: ["req+res 1: ana > site > db", "bad 1.6: backup > rig"],
  note: { title: "SHA-256 of the password", rows: [["ana", "9f2c 77e0 …"], ["ben", "41d8 03ba …"], ["cleo", "9f2c 77e0 …"], "ana and cleo: the same"] },
});

const slowHash = vary(fastHash, {
  nodes: {
    site: { sub: "0.2 s per login" },
    backup: { tag: { text: "not worth the trouble", tone: "good" } },
    rig: { sub: "1,000 guesses /s", state: "off" },
  },
  flows: ["req+res 0.8: ana > site > db", "bad 0.2: backup > rig"],
  note: {
    title: "Every 8-letter password",
    rows: [["with SHA-256", "10 seconds"], ["with Argon2id", "over 6 years"], ["ana, salt 7be1", "c41e 90f2 …"], ["cleo, salt e07a", "08aa 5d13 …"]],
  },
});

const session = scene({
  nodes: {
    ana: { kind: "client", at: [0, 0], label: "Ana’s browser", tag: "cookie: sid=k3v9…" },
    site: { kind: "server", at: [1, 0], label: "Club website" },
    sessions: { kind: "cache", at: [1, -1], label: "Sessions", tag: { text: "k3v9… is Ana", tone: "good" } },
    db: { kind: "db", at: [2, 0], label: "Members table" },
  },
  links: ["ana <> site", "site <> sessions", "site <> db"],
  flows: ["req+res 1.2: ana > site", "req+res 1.2: site > sessions", "req+res 0.2: site > db"],
  note: { title: "The cookie’s small print", rows: [["HttpOnly", "not for scripts"], ["Secure", "HTTPS only"], ["SameSite", "no foreign POSTs"], ["Max-Age", "14 days"]] },
});

const token = scene({
  nodes: {
    ana: { kind: "phone", at: [0, 0], label: "Ana’s app", tag: "carries a signed token" },
    auth: { kind: "auth", at: [1, 0], label: "Login service", sub: "holds the private key" },
    booking: { kind: "service", at: [1, -1], label: "Boat bookings", tag: { text: "checks it alone", tone: "good" } },
    crew: { kind: "service", at: [1, 1], label: "Crew lists" },
  },
  links: ["ana <> auth", "ana <> booking", "ana <> crew", "auth ~> booking | public key", "auth ~> crew"],
  flows: ["req+res 0.2: ana > auth", "req+res 1: ana > booking", "req+res 1: ana > crew", "ping 0.2: auth > booking"],
  note: { title: "Inside the token", rows: [["who", "ana"], ["role", "skipper"], ["issued by", "login.club"], ["expires", "in 30 days"], ["signature", "3fA9…"]] },
});

const stolen = vary(token, {
  nodes: {
    ana: { tag: "signs out, changes password" },
    auth: { sub: "can’t take it back" },
    booking: { tag: { text: "signature fine, come in", tone: "bad" } },
    laptop: { kind: "client", at: [0, 1], label: "Her stolen laptop", sub: "token good for 28 days" },
  },
  unlink: ["ana > booking"],
  links: ["laptop > crew", "laptop > booking @z", "auth ~> booking"],
  flows: ["req+res 0.4: ana > auth", "bad 0.8: laptop > booking", "bad 0.8: laptop > crew"],
});

const refresh = vary(token, {
  nodes: {
    ana: { tag: "a fresh token every 10 min" },
    auth: { sub: undefined },
    booking: { tag: undefined },
    db: { kind: "db", at: [2, 0], label: "Refresh tokens", tag: { text: "laptop’s: cancelled", tone: "good" } },
    crew: null,
    laptop: { kind: "client", at: [0, 1], label: "Her stolen laptop", sub: "10 minutes at most" },
  },
  links: ["auth <> db", "laptop x> auth @z", "auth ~> booking"],
  flows: ["req+res 0.5: ana > auth > db", "req+res 1.4: ana > booking", "bad 0.4: laptop > auth !"],
  note: { title: "Two tokens", rows: [["access", "10 min, any service"], ["refresh", "30 days, login only"], "each refresh used once", "used twice? cancel them all"] },
});

const stuffing = scene({
  nodes: {
    ana: { kind: "users", at: [0, 0], count: 5, label: "Members" },
    script: { kind: "external", at: [0, 1], label: "Somebody’s script", sub: "2 million old passwords", tone: "red" },
    limit: { kind: "gateway", at: [1, 0], label: "Rate limit", sub: "per account, per source" },
    auth: { kind: "auth", at: [2, 0], label: "Login service" },
    db: { kind: "db", at: [2, -1], label: "Members table" },
  },
  links: ["ana <> limit", "script > limit @z", "limit <> auth", "auth <> db"],
  flows: ["req+res 0.8: ana > limit > auth > db", "bad 2.6: script > limit !"],
  note: { title: "At the door", rows: ["5 misses: wait, then longer", "known leaked password? no", "same answer for every miss", "reset link: once, 30 min"] },
});

const passkey = scene({
  nodes: {
    ana: { kind: "client", at: [0, 0], label: "Ana’s browser" },
    phone: { kind: "phone", at: [0, 1], label: "Her phone", sub: "a passkey for login.club" },
    auth: { kind: "auth", at: [1, 0], label: "Login service", sub: "login.club" },
    fake: { kind: "external", at: [1, -1], label: "A copy of the site", tone: "red", tag: { text: "login-club.example", tone: "bad" } },
  },
  links: ["ana <> auth", "phone > ana", "ana x> fake @z"],
  flows: ["req+res 0.8: ana > auth", "event 0.8: phone > ana", "bad 0.4: ana > fake !"],
  note: { title: "Second factors, by strength", rows: [
    { label: "text message", value: 35, text: "phishable", tone: "bad" },
    { label: "app code", value: 55, text: "phishable", tone: "warn" },
    { label: "passkey", value: 95, text: "resists it", tone: "good" },
  ] },
});

const sso = scene({
  nodes: {
    ana: { kind: "client", at: [0, 0], label: "Ana’s browser" },
    auth: { kind: "auth", at: [1, 0], label: "Login service", sub: "never sees a password" },
    idp: { kind: "external", at: [1, -1], label: "Sailing federation", tone: "violet", icon: "shield", tag: { text: "Ana logs in here", tone: "good" } },
    booking: { kind: "service", at: [2, 0], label: "Boat bookings" },
  },
  links: ["ana <> auth", "ana <> idp @z", "auth <> idp | code for token", "auth > booking"],
  flows: ["req 0.5: ana > auth", "req+res 0.6: ana > idp", "req+res 0.5: auth > idp", "req 0.4: auth > booking"],
  note: { title: "OpenID Connect", rows: ["1  club sends Ana over", "2  she logs in there", "3  back with a one-time code", "4  club swaps it for “Ana”"] },
});

const either = scene({
  nodes: {
    ana: { kind: "client", at: [0, 0], label: "Club website" },
    site: { kind: "server", at: [1, 0], label: "One app server" },
    sessions: { kind: "cache", at: [2, 0], label: "Sessions" },
    app: { kind: "phone", at: [0, 1], label: "Mobile app" },
    booking: { kind: "service", at: [1, 1], label: "Boat bookings" },
    crew: { kind: "service", at: [1, 2], label: "Crew lists" },
  },
  links: ["ana <> site | cookie", "site <> sessions", "app <> booking | token", "app <> crew"],
  flows: ["req+res 1: ana > site", "req+res 1: site > sessions", "req+res 1: app > booking", "req+res 0.8: app > crew"],
  note: { title: "Session · token", rows: [["sign out", "at once · minutes"], ["each request", "lookup · none"], ["many services", "hard · easy"]] },
});

const recap = scene({
  nodes: {
    ana: { kind: "client", at: [0, 0], label: "Ana’s browser" },
    phone: { kind: "phone", at: [0, 1], label: "Her phone", sub: "passkey" },
    limit: { kind: "gateway", at: [1, 0], label: "Rate limit" },
    auth: { kind: "auth", at: [2, 0], label: "Login service", sub: "Argon2id, short tokens" },
    booking: { kind: "service", at: [1, -1], label: "Boat bookings" },
    idp: { kind: "external", at: [2, 1], label: "Sailing federation", tone: "violet", icon: "shield" },
    db: { kind: "db", at: [2, -1], label: "Members, sessions" },
  },
  links: ["phone > ana", "ana <> limit", "limit <> auth", "auth <> db", "auth <> idp", "ana <> booking @z"],
  flows: ["event 0.4: phone > ana", "req+res 0.5: ana > limit > auth > db", "req+res 0.2: auth > idp", "req+res 1.4: ana > booking"],
});

export const authentication: Lesson = {
  id: "authentication",
  title: "Who is asking?",
  summary: "Passwords, sessions, tokens and passkeys: proving who someone is, and undoing it when things go wrong.",
  minutes: 12,
  level: "beginner",
  metrics: [
    { key: "guess", label: "Guesses a second" },
    { key: "life", label: "Stolen login lasts" },
    { key: "look", label: "Lookups a request" },
  ],
  goals: [
    { text: "Store passwords so that a leak isn’t a disaster", step: 3 },
    { text: "Explain sessions and signed tokens", step: 5 },
    { text: "Limit the damage of a stolen login", step: 7 },
    { text: "Know which second factors stop phishing", step: 9 },
    { text: "Let someone else handle the password", step: 10 },
  ],
  steps: [
    {
      title: "The list nobody should have",
      short: "Plain text",
      kind: "problem",
      body: [
        "A sailing club’s website lets 4,000 members book boats. It keeps their passwords exactly as they were typed. One day an old backup turns up on a public server, and with it everybody’s password.",
        "The boats are the least of it. People reuse passwords, so whoever has the list now tries it on their email. Proving who you are is called [[authentication]], and its first rule is that **the site itself shouldn’t know your password**.",
      ],
      metrics: { guess: "none needed", life: "–", look: "–" },
      scene: plainText,
    },
    {
      title: "Scrambled, but too quickly",
      short: "Fast hash",
      kind: "problem",
      body: [
        "Store a [[hash]] instead: a one-way scramble. At login, scramble what was typed and compare. Nobody can run it backwards.",
        "They can guess, though. SHA-256 was made to be fast, and one graphics card tries about 20 billion passwords a second. Ana and Cleo also have the same hash, which tells you they chose the same password. Crack one and you have both.",
      ],
      metrics: { guess: "20 billion", life: "–", look: "–" },
      scene: fastHash,
    },
    {
      title: "Slow on purpose",
      short: "Slow hash",
      kind: "build",
      body: [
        "Use a function made for passwords: [[Argon2id]], or bcrypt where that isn’t available. It is deliberately slow, and Argon2id also needs a good deal of memory, which graphics cards hate. A login takes a fifth of a second; guessing takes years.",
        "Each password also gets its own random [[salt]], stored beside the hash. Equal passwords no longer look equal, and every account has to be attacked separately.",
      ],
      changed: ["~ SHA-256 → Argon2id with a salt per member", "~ Guesses: 20 billion → about 1,000 a second"],
      aside: { kind: "tip", text: "Don’t write this yourself. Use your framework’s password library, and raise its cost setting every few years as hardware gets faster." },
      metrics: { guess: "about 1,000", life: "–", look: "–" },
      scene: slowHash,
    },
    {
      title: "Remember who logged in",
      short: "Sessions",
      kind: "build",
      body: [
        "HTTP forgets you between requests, and nobody wants to log in for every click. After checking the password, the site makes a long random number, notes that it means Ana, and hands it to her browser as a cookie. That note is a [[session]].",
        "The number says nothing in itself. Signing out deletes the note, and the cookie becomes worthless at once.",
      ],
      changed: ["+ A session store", "+ A cookie that scripts can’t read"],
      aside: { kind: "careful", text: "Make a new session number at login, never reuse one from before. And treat it like a password: no logs, no URLs." },
      metrics: { guess: "about 1,000", life: "until sign-out", look: 1 },
      scene: session,
    },
    {
      title: "A pass that proves itself",
      short: "Signed tokens",
      kind: "idea",
      body: [
        "The club now has several services, and asking the session store on every call has become a chore. Instead the login service issues a [[signed token]], often a JWT: a small note saying who Ana is and when it expires, with a signature.",
        "Any service can check the signature with the public key, on its own, without a lookup. Change one letter and the check fails. The note is **signed, not secret**: anybody holding it can read it.",
      ],
      metrics: { guess: "about 1,000", life: "30 days", look: 0 },
      scene: token,
    },
    {
      title: "The laptop left on the ferry",
      short: "Can’t take back",
      kind: "problem",
      body: [
        "Ana’s laptop is stolen with a token on it that is good for another 28 days. She signs out everywhere and changes her password. The thief books boats all the same.",
        "Nobody asks the login service any more, and that was the whole point of the token. A pass that proves itself **can’t be taken back** before it expires.",
      ],
      metrics: { guess: "about 1,000", life: "28 days", look: 0 },
      scene: stolen,
    },
    {
      title: "Short passes, renewed often",
      short: "Refresh",
      kind: "build",
      body: [
        "Split it in two. An [[access token]] lives ten minutes and works everywhere. A [[refresh token]] lives longer, works only at the login service, and is written down there, so it can be cancelled. The app swaps one for the other in the background.",
        "Each refresh token works once and is replaced when used. If an old one turns up again, two people have it, and the login service cancels the lot.",
      ],
      changed: ["~ Access tokens: 30 days → 10 minutes", "+ Refresh tokens that can be cancelled"],
      metrics: { guess: "about 1,000", life: "10 min", look: 0 },
      scene: refresh,
    },
    {
      title: "Trying other people’s leaks",
      short: "Old passwords",
      kind: "problem",
      body: [
        "Another site leaks two million emails and passwords, and a script tries them all here. This is [[credential stuffing]], and it works because people reuse passwords. Your own storage can be perfect and it makes no difference.",
        "Slow repeated attempts, counted per account and per source. Refuse passwords that appear in known leaks. Give one answer to every failure, so the form doesn’t reveal who is a member. The “forgot password” link needs the same care: it is a second front door.",
      ],
      metrics: { guess: "a few", life: "10 min", look: 0 },
      scene: stuffing,
    },
    {
      title: "Something you have",
      short: "Second factor",
      kind: "build",
      body: [
        "Ask for a second proof, such as a code from an app, and a leaked password is no longer enough. That is [[multi-factor authentication]]. Codes have one weakness: a convincing copy of the site can ask for them too, and pass them on.",
        "A [[passkey]] closes that gap. The phone holds a private key tied to `login.club` and signs a challenge from that address only. On a copy with another address there is nothing to sign, however good the copy looks.",
      ],
      changed: ["+ Passkeys, with app codes as a fallback"],
      aside: { kind: "careful", text: "Plan for lost phones: a second passkey, or printed recovery codes. A recovery by plain email undoes much of the protection." },
      metrics: { guess: "no use", life: "10 min", look: 0 },
      scene: passkey,
    },
    {
      title: "Let the federation check",
      short: "Single sign-on",
      kind: "build",
      body: [
        "Most members already have an account with the sailing federation. With [[single sign-on]] the club sends Ana there, she logs in on the federation’s own page, and comes back with a one-time code that the club swaps for a signed statement: this is Ana.",
        "The usual protocol is [[OpenID Connect]]. The club never sees a password, and when the federation closes an account the next login here fails too. In return, when the federation is down, so is your login.",
      ],
      changed: ["+ Login through the federation"],
      metrics: { guess: "no use", life: "10 min", look: 0 },
      scene: sso,
    },
    {
      title: "Session or token?",
      short: "Choosing",
      kind: "tradeoff",
      body: [
        "For a website with one server-side app, **use sessions**. They are simple, they can be ended at once, and a lookup in memory costs a millisecond. Tokens earn their place when several services or a mobile app need to know who is calling.",
        "Many systems do both: a session cookie for the browser, short tokens behind the front door. And consider buying the whole thing. A hosted login service is cheaper than the mistakes most teams make in their first one.",
      ],
      metrics: { guess: "no use", life: "0 or 10 min", look: "1 or 0" },
      scene: either,
    },
    {
      title: "Authentication, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Hash passwords slowly, each with its own salt. Remember the login with a session, or with a token that expires in minutes. Always have a way to end it from your side.",
        "Slow down guessing, offer passkeys, and let an established identity provider do the work where you can. Knowing who someone is comes first. What they may do is the next question.",
      ],
      aside: { kind: "key", text: "Assume that one day the table leaks and a laptop goes missing. Good authentication is what makes those days dull." },
      metrics: { guess: "no use", life: "10 min", look: 0 },
      scene: recap,
    },
  ],
};
