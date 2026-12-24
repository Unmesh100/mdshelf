import { scene, vary } from "../../scene";
import type { Spot } from "../../types";

const start = scene({
  nodes: {
    patients: { kind: "users", at: [0, 0], count: 9, label: "Patients" },
    login: { kind: "auth", at: [1.3, -1.3], label: "Login", sub: "password and a code" },
    site: { kind: "server", at: [1.3, 0], label: "Patient website", sub: "asks: logged in?" },
    letters: { kind: "store", at: [1.3, 1.4], label: "Letters and scans", sub: "links never expire" },
    records: { kind: "db", at: [2.7, 0], label: "Patient records", sub: "on a private network" },
    report: { kind: "worker", at: [2.7, 1.4], label: "Monthly report", sub: "signs in as admin", icon: "page" },
    search: { kind: "search", at: [2.7, -1.3], label: "Staff search", sub: "adds: this branch only" },
    staff: { kind: "users", at: [2.7, -2.7], count: 3, label: "Reception", sub: "bookings, no notes" },
    log: { kind: "log", at: [4.1, 0], label: "Access log", sub: "can only be added to", fill: [6, 8] },
    backup: { kind: "store", at: [4.1, -1.3], label: "Backups", sub: "encrypted, key apart" },
  },
  links: ["patients <> site", "site <> login", "site <> records", "patients <> letters @y", "staff <> search", "search <> records", "report <> records", "records ~> backup @z", "records > log"],
  flows: ["req+res 1.2: patients > site", "req+res 0.8: site > records", "req+res 0.6: patients > letters", "req+res 0.5: staff > search > records", "req+res 0.4: report > records", "event 0.5: records > log", "write 0.2: records > backup"],
});

const checked = vary(start, {
  nodes: { site: { sub: "asks: is it yours?", tag: { text: "anybody else’s: not found", tone: "good" } } },
  note: { title: "Two questions, every time", rows: [["who are you?", "asked before"], ["is it yours?", "asked now too"]] },
});

const signed = vary(start, {
  nodes: { letters: { sub: "links last 5 minutes", tag: { text: "closed to the public", tone: "good" } } },
  links: ["patients <> letters @y", "site ~> letters"],
  flows: ["req+res 1.2: patients > site", "ping 0.5: site > letters", "req+res 0.6: patients > letters", "req+res 0.8: site > records", "req+res 0.5: staff > search > records", "req+res 0.4: report > records", "event 0.5: records > log"],
  note: { title: "Opening a letter", rows: ["1  is this letter yours?", "2  a signed link, 5 min", "3  after that, a dead link"] },
});

const limited = vary(start, {
  nodes: { report: { sub: "its own account", tag: { text: "reads 2 tables, no more", tone: "good" } } },
  note: { title: "Monthly report may", rows: [["read bookings", "yes"], ["read branches", "yes"], ["read test results", "no"], ["change anything", "no"]] },
});

const loginFine = vary(start, {
  nodes: { login: { tag: { text: "two proofs, short sessions", tone: "good" } } },
  note: { title: "What login answers", rows: [["who are you?", "yes"], ["is it yours?", "not its job"]] },
});

const recordsFine = vary(start, {
  nodes: { records: { tag: { text: "4 programs may connect", tone: "good" } } },
  note: { title: "Who may connect", rows: ["the website", "staff search", "the monthly report", "the nightly backup"] },
});

const searchFine = vary(start, {
  nodes: { search: { tag: { text: "limit inside the query", tone: "good" } } },
  note: { title: "A search for “Jansen”", rows: [["this branch", "3 hits"], ["other branches", "not a word"]] },
});

const staffFine = vary(start, {
  nodes: { staff: { tag: { text: "a role with a short list", tone: "good" } } },
  note: { title: "Reception may", rows: [["see names and times", "yes"], ["move a booking", "yes"], ["read test results", "no"], ["read notes", "no"]] },
});

const logFine = vary(start, {
  nodes: { log: { tag: { text: "numbers, no diagnoses", tone: "good" } } },
  note: { title: "One line of it", rows: [["when", "09:41:16"], ["who", "staff 27"], ["what", "opened record 5180"]] },
});

const backupFine = vary(start, {
  nodes: { backup: { tag: { text: "unreadable without the key", tone: "good" } } },
  note: { title: "To read one, you need", rows: [["the copy", "one account"], ["the key", "another account"]] },
});

export const openDoors: Spot = {
  kind: "spot",
  id: "open-doors",
  title: "Open doors",
  blurb: "A clinic’s records went online two years ago and nothing looks wrong. Check who can see whose file.",
  level: "intermediate",
  minutes: 5,
  lesson: "authorization",
  brief: [
    "A clinic with three branches keeps the records of **18,000 patients** online. Patients read their test results on a website. Letters and scans open from a link. Head office gets a report every month. In two years nobody has complained.",
    "A new colleague goes through the diagram with one question: what stops a person from seeing somebody else’s file? In three places the answer is “nothing much”.",
  ],
  ask: "Where could somebody reach data that isn’t theirs?",
  gauges: [
    { key: "reach", label: "Files per login", warn: 2, bad: 100 },
    { key: "links", label: "Links open to all", warn: 100, bad: 1000 },
    { key: "report", label: "Report can read", unit: "tables", warn: 5, bad: 20 },
  ],
  start: { scene: start, values: { reach: 18000, links: 42000, report: 31 } },
  targets: {
    site: {
      name: "Patient website",
      right: true,
      title: "It checks the login and stops there",
      why: [
        "The website makes sure you are logged in, then shows the test result that was asked for. It never checks **whose result that is**, so any patient’s login is good for all 18,000 files.",
        "Put the patient into every query, taken from the session: this result, and belonging to this person. If nothing matches, the answer is “not found”. Every route needs it, including downloads and changes.",
      ],
      see: "authorization/2",
      scene: checked,
      values: { reach: 1, links: 42000, report: 31 },
    },
    letters: {
      name: "Letters and scans",
      right: true,
      title: "Whoever has the link is in",
      why: [
        "Each letter has a long, secret-looking address that works for anyone, for ever. Addresses get around: a forwarded mail, a shared family computer, a browser’s history. After two years there are **42,000** of them.",
        "Close the store to the public. When a patient opens a letter, the website checks that it is theirs and signs a link that lasts five minutes. A link that turns up later opens nothing.",
      ],
      see: "object-storage/10",
      scene: signed,
      values: { reach: 18000, links: 12, report: 31 },
    },
    report: {
      name: "Monthly report",
      right: true,
      title: "A small job with every key",
      why: [
        "It counts bookings once a month. It signs in as administrator, because that was quickest on the day, so it can read all 31 tables and change them too. One fault in this script, or its password in the wrong hands, and **everything** is open.",
        "Give it an account of its own that may read two tables and do nothing else. The same goes for every program: start with no rights, and add what the job needs.",
      ],
      see: "authorization/8",
      scene: limited,
      values: { reach: 18000, links: 42000, report: 2 },
    },
    login: {
      name: "Login",
      right: false,
      title: "This lock is a good one",
      why: [
        "A password, a code from the phone, and a session that ends by itself. A leaked password alone gets nobody in.",
        "Login answers **who you are**. It has no idea which files are yours, so somebody after it has to ask. Take that question to the rest of the diagram.",
      ],
      see: "authentication/9",
      scene: loginFine,
      values: { reach: 18000, links: 42000, report: 31 },
    },
    records: {
      name: "Patient records",
      right: false,
      title: "Out of reach from outside",
      why: [
        "The database has no address on the internet, and only four programs may connect to it.",
        "It does believe those four, though. When one of them asks for the wrong patient, the database answers. So look at the programs that do the asking.",
      ],
      see: "service-discovery/10",
      scene: recordsFine,
      values: { reach: 18000, links: 42000, report: 31 },
    },
    search: {
      name: "Staff search",
      right: false,
      title: "The limit is part of the question",
      why: [
        "The branch is added to every query, and it comes from the session of whoever is searching. Hits from the other two branches never leave the database, and the counter at the top doesn’t give them away either.",
        "Search is one of the first places where people forget this. Here somebody remembered.",
      ],
      see: "authorization/7",
      scene: searchFine,
      values: { reach: 18000, links: 42000, report: 31 },
    },
    staff: {
      name: "Reception",
      right: false,
      title: "Enough for the job, and no more",
      why: [
        "Reception sees names, times and phone numbers, and can move a booking. Notes and test results are refused, because nobody put them on the list.",
        "That is a **role** with a short list of rights, and for a clinic of this size it is enough. Go over the list when somebody changes jobs or leaves.",
      ],
      see: "authorization/3",
      scene: staffFine,
      values: { reach: 18000, links: 42000, report: 31 },
    },
    log: {
      name: "Access log",
      right: false,
      title: "It keeps numbers, and no secrets",
      why: [
        "Every opened file leaves a line with who, when and which record number. There are no medical details in it, and nobody can edit it, administrators included.",
        "It won’t stop anyone. But when a patient asks who has seen their file, this is how the clinic can answer.",
      ],
      see: "authorization/10",
      scene: logFine,
      values: { reach: 18000, links: 42000, report: 31 },
    },
    backup: {
      name: "Backups",
      right: false,
      title: "Useless without the key",
      why: [
        "A copy of everything is a bad thing to lose. These copies are encrypted, and the key sits in a different service under a different account, so a stray backup is a nuisance and nothing worse.",
        "The clinic also tries a restore every three months, to be sure that the key still fits.",
      ],
      see: "encryption/6",
      scene: backupFine,
      values: { reach: 18000, links: 42000, report: 31 },
    },
  },
  takeaway: "“Are you logged in?” is only the first question. For every page, link, search and nightly job there is a second one: may this one see this thing?",
  see: "authorization/2",
};
