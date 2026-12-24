import { scene, vary } from "../../scene";
import type { Lesson } from "../../types";

const changedId = scene({
  nodes: {
    ben: { kind: "users", at: [0, 0], count: 1, label: "Ben, a plumber", sub: "logged in" },
    app: { kind: "server", at: [1, 0], label: "Invoice app" },
    mine: { kind: "db", at: [1, -1], label: "Fernhill Plumbing", sub: "Ben’s company", tone: "green" },
    theirs: { kind: "db", at: [2, 0], label: "Harbor Electric", sub: "a stranger’s", tag: { text: "#1043 shown to Ben", tone: "bad" } },
  },
  links: ["ben <> app", "app <> mine", "app <> theirs"],
  flows: ["req+res 0.7: ben > app > mine", "req+bad 0.7: ben > app > theirs"],
  note: { title: "One digit apart", rows: [["/invoices/1042", "his own"], ["/invoices/1043", "a stranger’s"]] },
});

const checked = vary(changedId, {
  nodes: { theirs: { tag: { text: "404 for Ben", tone: "good" } } },
  links: ["app x> theirs"],
  flows: ["req+res 0.9: ben > app > mine", "bad 0.5: app > theirs !"],
  note: { title: "Every query, both halves", rows: ["SELECT * FROM invoices", "WHERE id = 1043", "\u00a0\u00a0AND company = 'fernhill'", "→ no rows → 404"] },
});

const roles = scene({
  nodes: {
    olga: { kind: "users", at: [0, -1], count: 1, label: "Olga", sub: "owner" },
    ben: { kind: "users", at: [0, 0], count: 1, label: "Ben", sub: "plumber" },
    priya: { kind: "users", at: [0, 1], count: 1, label: "Priya", sub: "bookkeeper" },
    app: { kind: "server", at: [1, 0], label: "Invoice app", sub: "Ben may not send it" },
    mine: { kind: "db", at: [2, 0], label: "Fernhill Plumbing", tone: "green" },
  },
  links: ["olga > app @z", "ben > app", "priya > app @z", "app <> mine"],
  flows: ["req 0.5: olga > app > mine", "req 0.5: priya > app > mine", "bad 0.5: ben > app !"],
  note: { title: "Who may do what", rows: [["owner", "everything"], ["bookkeeper", "read, send"], ["plumber", "read, draft"]] },
});

const tooMany = scene({
  nodes: {
    lena: { kind: "users", at: [0, 0], count: 1, label: "Lena", sub: "outside accountant" },
    app: { kind: "server", at: [1, 0], label: "Invoice app", tag: { text: "214 roles so far", tone: "bad" } },
    theirs: { kind: "db", at: [2, -1], label: "Harbor Electric" },
    mine: { kind: "db", at: [2, 0], label: "Fernhill Plumbing", tone: "green" },
    third: { kind: "db", at: [2, 1], label: "38 more", tone: "ochre" },
  },
  links: ["lena > app", "app <> theirs", "app <> mine", "app <> third"],
  flows: ["req 0.9: lena > app", "req 0.9: app > theirs|mine|third"],
  note: { title: "Roles, spring to autumn", rows: ["accountant", "accountant-fernhill", "accountant-harbor-read", "accountant-harbor-may", "accountant-harbor-may-2"] },
});

const relations = scene({
  nodes: {
    lena: { kind: "users", at: [0, 0], count: 1, label: "Lena" },
    firm: { kind: "service", at: [1, 0], label: "Ledger & Co", icon: "users", tone: "violet" },
    mine: { kind: "service", at: [1, -1], label: "Fernhill Plumbing", icon: "flag", tone: "green" },
    invoice: { kind: "service", at: [2, -1], label: "Invoice 1042", icon: "page", tone: "ochre", tag: { text: "Lena may read it", tone: "good" } },
    theirs: { kind: "service", at: [2, 0], label: "Oak Dental", icon: "flag", tone: "plum", sub: "not a client" },
  },
  links: ["lena > firm | works at", "firm > mine | accountant of", "mine > invoice | owns", "firm .. theirs"],
  flows: ["ping 1: lena > firm > mine > invoice"],
  note: { title: "May read an invoice if…", rows: ["you work at the company", "or at its accountant", "or it was sent to you"] },
});

const central = scene({
  nodes: {
    app: { kind: "server", at: [0, -1], label: "Website" },
    mobile: { kind: "service", at: [0, 0], label: "Mobile API" },
    pdf: { kind: "service", at: [0, 1], label: "PDF export" },
    policy: { kind: "auth", at: [1, 0], label: "Policy service", icon: "shield", sub: "the rules live here" },
    rules: { kind: "db", at: [2, 0], label: "Relationships" },
  },
  links: ["app <> policy @z", "mobile <> policy", "pdf <> policy @z", "policy <> rules"],
  flows: ["req+res 2.4: app|mobile|pdf > policy", "req+res 0.9: policy > rules"],
  note: { title: "One question, one answer", rows: [["who", "Lena"], ["wants to", "read"], ["what", "invoice 1042"], ["answer", "yes"], ["because", "accountant"]] },
});

const search = scene({
  nodes: {
    ben: { kind: "users", at: [0, 0], count: 1, label: "Ben", sub: "searches for “boiler”" },
    app: { kind: "server", at: [1, 0], label: "Invoice app", sub: "adds: company = fernhill" },
    index: { kind: "search", at: [2, 0], label: "Search index", sub: "all 1,500 companies", tag: { text: "340 hits, 6 of them his", tone: "warn" } },
    policy: { kind: "auth", at: [1, -1], label: "Policy service", icon: "shield" },
  },
  links: ["ben <> app", "app <> index", "app <> policy"],
  flows: ["req+res 0.8: ben > app", "req+res 0.8: app > index", "req+res 0.5: app > policy"],
  note: { title: "Easy to forget", rows: ["search and autocomplete", "“340 results” counters", "exports and reports", "old PDF links in emails"] },
});

const least = scene({
  nodes: {
    app: { kind: "server", at: [0, 0], label: "Invoice app" },
    pdf: { kind: "service", at: [1, 0], label: "PDF export", tag: { text: "acts for Ben, only Ben", tone: "good" } },
    mine: { kind: "db", at: [2, 0], label: "Invoices", tone: "green" },
    bank: { kind: "db", at: [1, -1], label: "Bank details" },
    files: { kind: "store", at: [1, 1], label: "Finished PDFs" },
  },
  links: ["app > pdf", "pdf <> mine | read", "pdf > files", "pdf x> bank"],
  flows: ["req 0.8: app > pdf", "req+res 0.8: pdf > mine", "bad 0.3: pdf > bank !", "write 0.6: pdf > files"],
  note: { title: "PDF export may", rows: [["read invoices", "yes"], ["write PDFs", "yes"], ["read bank details", "no"], ["delete anything", "no"]] },
});

const cached = vary(central, {
  nodes: {
    app: { tag: { text: "Lena? yes, for 4 min more", tone: "warn" } },
    policy: { sub: "says no since 10:00" },
  },
  flows: ["req+res 0.6: app|mobile|pdf > policy", "write 0.3: policy > rules"],
  note: { title: "How old may a “yes” be?", rows: [["reading an invoice", "5 min"], ["the staff list", "1 min"], ["paying money out", "always ask"], ["removing a user", "always ask"]] },
});

const audit = scene({
  nodes: {
    lena: { kind: "users", at: [0, 0], count: 1, label: "Account 7712", tag: { text: "400 refusals in a minute", tone: "bad" } },
    app: { kind: "server", at: [1, 0], label: "Invoice app" },
    policy: { kind: "auth", at: [1, -1], label: "Policy service", icon: "shield" },
    log: { kind: "log", at: [2, -1], label: "Audit log", sub: "can only be added to", fill: [11, 12] },
    monitor: { kind: "monitor", at: [2, 0], label: "Alerts" },
  },
  links: ["lena > app", "app <> policy", "policy > log", "log > monitor"],
  flows: ["bad 1.6: lena > app !", "req+bad 1: app > policy", "event 1.4: policy > log", "event 0.5: log > monitor"],
  note: { title: "One line of it", rows: [["when", "10:42:07"], ["who", "account 7712"], ["what", "read invoice 1043"], ["answer", "no, not a member"], ["from", "203.0.113.9"]] },
});

const recap = scene({
  nodes: {
    ben: { kind: "users", at: [0, 0], count: 5, label: "People" },
    app: { kind: "server", at: [1, 0], label: "Invoice app" },
    pdf: { kind: "service", at: [1, 1], label: "PDF export" },
    policy: { kind: "auth", at: [2, 0], label: "Policy service", icon: "shield" },
    rules: { kind: "db", at: [2, -1], label: "Relationships" },
    mine: { kind: "db", at: [1, -1], label: "Invoices", tone: "green" },
    log: { kind: "log", at: [2, 1], label: "Audit log", fill: [9, 12] },
  },
  links: ["ben <> app", "app <> policy", "app <> mine", "app > pdf", "policy <> rules", "policy > log"],
  flows: ["req+res 0.8: ben > app", "req+res 0.8: app > policy", "req+res 0.6: app > mine", "req+res 0.4: policy > rules", "event 0.6: policy > log", "req 0.3: app > pdf"],
});

export const authorization: Lesson = {
  id: "authorization",
  title: "What may they do?",
  summary: "Knowing who someone is doesn’t mean they may see it. Checks on every object, and one place for the rules.",
  minutes: 11,
  level: "intermediate",
  metrics: [
    { key: "reach", label: "Invoices Ben sees", warn: 1000, bad: 10000 },
    { key: "places", label: "Places with rules", warn: 5, bad: 20 },
    { key: "ms", label: "Cost of a check", unit: "ms" },
  ],
  goals: [
    { text: "Check the object, not only the login", step: 2 },
    { text: "Know when roles are enough, and when they aren’t", step: 5 },
    { text: "Keep the rules in one place", step: 6 },
    { text: "Give services as little access as they need", step: 8 },
    { text: "Leave a trail that can be read later", step: 10 },
  ],
  steps: [
    {
      title: "Change one digit in the address",
      short: "One digit",
      kind: "problem",
      body: [
        "Ben runs his plumbing invoices through an online app. He opens `/invoices/1042`, wonders what 1043 looks like, and changes the number. It is a stranger’s invoice, with names, amounts and bank details.",
        "The app checked that Ben is logged in. It never checked that the invoice is his. The first is authentication. The second is [[authorization]], and forgetting it is among the most common serious holes in web applications.",
      ],
      metrics: { reach: 480000, places: 1, ms: 0 },
      scene: changedId,
    },
    {
      title: "Ask for the thing and the owner together",
      short: "Check the object",
      kind: "build",
      body: [
        "Every time the app loads something by id, it also states whose it must be. The company comes from Ben’s session, never from the request, since anything in a request can be edited.",
        "This is an [[object-level check]], and every route needs one: reading, changing, deleting, downloading. For a stranger’s invoice, answer 404 instead of 403, which would confirm that it exists.",
      ],
      changed: ["+ A company condition in every query", "~ Invoices Ben can see: 480,000 → 320"],
      aside: { kind: "careful", text: "Long random ids make guessing harder and are worth having. They are no replacement for the check, because links get forwarded." },
      metrics: { reach: 320, places: 12, ms: 0.2 },
      scene: checked,
    },
    {
      title: "Not everyone at Fernhill is the boss",
      short: "Roles",
      kind: "idea",
      body: [
        "Inside one company people do different jobs. Olga owns it, Priya keeps the books, Ben writes drafts on site. Give each person a [[role]], and give each role a short list of things it may do.",
        "This is [[role-based access control]]. It is easy to explain and easy to audit, and a great many products never need more. Start from nothing and add what each role needs: whatever isn’t listed is refused.",
      ],
      metrics: { reach: 320, places: 15, ms: 0.2 },
      scene: roles,
    },
    {
      title: "Two hundred and fourteen roles",
      short: "Role explosion",
      kind: "problem",
      body: [
        "Lena is an outside accountant for forty companies. She may read all of Fernhill, only May at Harbor, and send reminders for a third. Somebody makes a role for each case, then one for her assistant.",
        "The names now carry information that belongs in the data: which company, which month, on whose behalf. Nobody dares to delete one, because nobody knows who still depends on it.",
      ],
      metrics: { reach: 320, places: 23, ms: 0.2 },
      scene: tooMany,
    },
    {
      title: "Follow the relationships",
      short: "Relationships",
      kind: "idea",
      body: [
        "The reason Lena may read invoice 1042 can be said in one breath: she works at Ledger & Co, which is accountant of Fernhill, which owns the invoice. Store those three facts, and write one rule that follows them.",
        "That is [[relationship-based access control]]. When Fernhill changes accountants, you remove one fact and the whole firm loses access. Conditions such as “under $5,000” or “office hours only” can sit on top; rules built on such details are called attribute-based.",
      ],
      aside: { kind: "key", text: "Ask why a person may do something. If the answer names a connection between things, store the connection." },
      metrics: { reach: 320, places: 23, ms: 3 },
      scene: relations,
    },
    {
      title: "One place for the rules",
      short: "Central policy",
      kind: "build",
      body: [
        "The same rule is written in twenty-three places: website, mobile API, exports. Each copy is slightly different, and the differences are the holes.",
        "Move the rules into one library or service that answers a single question: may this person do this to that? The callers still **enforce** the answer. They no longer **decide** it. The rules can now be tested on their own and changed in one go.",
      ],
      changed: ["+ A policy service with every rule", "~ Places with rules: 23 → 1"],
      aside: { kind: "tip", text: "A shared library is enough while you have one application. A separate service pays off when several teams or languages need the same rules." },
      metrics: { reach: 320, places: 1, ms: 5 },
      scene: central,
    },
    {
      title: "The search box forgot",
      short: "Lists and search",
      kind: "detail",
      body: [
        "Opening an invoice is safe now. But the search index holds every company’s invoices, and a search for “boiler” finds 340 of them. Checking each hit afterwards is slow, leaves pages half empty, and the count at the top still gives something away.",
        "Put the limit **into the query**: only documents from companies Ben belongs to. Then look for the other side doors, such as exports, counters, notifications and shared links.",
      ],
      metrics: { reach: 320, places: 1, ms: 5 },
      scene: search,
    },
    {
      title: "Services need limits too",
      short: "Least privilege",
      kind: "build",
      body: [
        "PDF export used to log in to the database as administrator, because that was quickest. One flaw in a PDF library, and everything is open. Under [[least privilege]] it gets its own identity, reads invoices, writes PDFs, and can do nothing else.",
        "It also passes on for whom it is working. Otherwise a person could ask the trusted service for something they may not see themselves, a trap known as the [[confused deputy]].",
      ],
      changed: ["- A shared administrator password", "+ An identity and a short list of rights per service"],
      metrics: { reach: 320, places: 1, ms: 5 },
      scene: least,
    },
    {
      title: "How old may a “yes” be?",
      short: "Cached answers",
      kind: "tradeoff",
      body: [
        "A check costs 5 ms, and a page may need thirty of them. So callers keep answers for a while. At 10:00 Olga removes Lena. Until 10:05 the website still remembers a “yes”.",
        "Shorter memory means more traffic to the policy service, and its outages hurt sooner. Decide by what is at stake: five minutes for reading, no memory at all for moving money. And settle now what happens when the service is down. Refusing is the safe default.",
      ],
      metrics: { reach: 320, places: 1, ms: 0.3 },
      scene: cached,
    },
    {
      title: "Who opened what, and when",
      short: "Audit trail",
      kind: "build",
      body: [
        "Every decision goes into an [[audit log]] that nobody can edit, including administrators. After an incident it answers the first question a customer will ask: who saw my data?",
        "It also warns you early. One account collecting 400 refusals in a minute is somebody counting through ids. Your own support staff belong in the log too, with access that has a stated reason and ends by itself.",
      ],
      changed: ["+ A record of every decision", "+ An alert on bursts of refusals"],
      metrics: { reach: 320, places: 1, ms: 5 },
      scene: audit,
    },
    {
      title: "Authorization, in short",
      short: "Recap",
      kind: "recap",
      body: [
        "Check every object, on every route, against the person in the session. Use roles while they stay few, and store relationships when the reasons are about who belongs to whom.",
        "Keep the rules in one place, refuse by default, give services as little as they need, and write down what was decided.",
      ],
      aside: { kind: "key", text: "Test it from the outside: log in as one customer, ask for another customer’s things, and expect nothing. Run that test on every release." },
      metrics: { reach: 320, places: 1, ms: 5 },
      scene: recap,
    },
  ],
};
